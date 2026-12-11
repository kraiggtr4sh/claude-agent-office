// C:/Users/lamng/claude-agent-office/src/state.rs
// Rust / src/state.rs / rustc 1.98+ / 64-bit / cross-platform
// Office agent registry, hook & transcript event processor, demo director, and lifecycle sweeper.

use crate::agy_adapter::{is_agy_payload, normalize_agy_hook};
use crate::opencode_adapter::{is_opencode_payload, normalize_opencode_hook};
use crate::aquarium::AquariumState;
use crate::util::{hash_str_js, now_ms, path_basename, random_hex, summarize_tool_input, truncate_chars};
use rand::Rng;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{HashMap, HashSet, VecDeque};
use std::path::PathBuf;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::sync::broadcast;

pub const RESIDENT_KURISU_ID: &str = "resident-kurisu";
pub const RESIDENT_OKABE_ID: &str = "resident-okabe";
pub const RESIDENT_DARU_ID: &str = "resident-daru";

#[derive(Debug, Clone)]
pub struct SseMessage {
    pub event: String,
    pub data: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    pub ts: u64,
    pub status: String,
    pub tool: String,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Agent {
    pub id: String,
    pub session_id: String,
    pub parent_id: Option<String>,
    pub name: String,
    pub role: String,
    pub provider: String,
    pub project: String,
    pub model: String,
    pub status: String,
    pub tool: String,
    pub detail: String,
    pub avatar_index: usize,
    pub desk_slot: Option<usize>,
    pub started_at: u64,
    pub last_active_at: u64,
    pub history: Vec<HistoryEntry>,
    pub is_demo: bool,
    #[serde(default)]
    pub is_resident: bool,
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityLogEntry {
    pub id: String,
    pub ts: u64,
    pub provider: String,
    pub agent_id: String,
    pub agent_name: String,
    pub status: String,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CollabEvent {
    pub id: String,
    pub from_id: String,
    pub to_id: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub label: String,
    pub note: String,
    pub ts: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OfficeSnapshot {
    pub now: u64,
    pub demo_running: bool,
    pub real_count: usize,
    pub connected_clients: usize,
    pub total_tools_executed: u64,
    pub worldline: String,
    pub divergence: String,
    pub worldline_reason: String,
    pub agents: Vec<Agent>,
    pub activity_log: Vec<ActivityLogEntry>,
    pub recent_collabs: Vec<CollabEvent>,
}

pub fn is_quota_error_text(text: &str) -> bool {
    let low = text.to_ascii_lowercase();
    const PATTERNS: &[&str] = &[
        "out of quota",
        "quota exceeded",
        "quota exhausted",
        "insufficient_quota",
        "resource_exhausted",
        "resource exhausted",
        "rate limit",
        "rate_limit",
        "usage limit",
        "limit reached",
        "too many requests",
        "http 429",
        "status 429",
        "error 429",
        "overloaded_error",
        "credit balance",
        "no quota",
        "quota limit",
        "reached your limit",
        "exceeded your current quota",
    ];
    PATTERNS.iter().any(|p| low.contains(p))
}

#[derive(Debug, Clone)]
pub struct TranscriptEvent {
    pub provider: String,
    pub kind: String,
    pub session_id: String,
    pub agent_id: Option<String>,
    pub project: String,
    pub model: Option<String>,
    pub tool: Option<String>,
    pub detail: Option<String>,
    pub subagent_type: Option<String>,
    pub ts: u64,
    pub is_replay: bool,
}

pub fn map_tool_status(tool_name: &str) -> (&'static str, &'static str) {
    match tool_name {
        "Edit" => ("coding", "Coding"),
        "Write" => ("coding", "Writing file"),
        "NotebookEdit" => ("coding", "Editing notebook"),
        "Read" => ("reading", "Reading code"),
        "Glob" => ("reading", "Scanning files"),
        "Grep" => ("reading", "Searching code"),
        "Bash" => ("terminal", "Running shell"),
        "WebFetch" => ("browsing", "Fetching web"),
        "WebSearch" => ("browsing", "Web search"),
        "Agent" => ("meeting", "Spawning agent"),
        "Workflow" => ("meeting", "Orchestrating"),
        "SendMessage" => ("meeting", "Messaging team"),
        "AskUserQuestion" => ("permission", "Asking user"),
        "EnterPlanMode" => ("planning", "Planning"),
        "ExitPlanMode" => ("planning", "Reviewing plan"),
        "Skill" => ("reading", "Loading skill"),
        _ => ("coding", "Working"),
    }
}

fn role_name_pool(role: &str, provider: &str) -> &'static [&'static str] {
    match role {
        "lead" if provider == "agy" => &["Makise Kurisu", "Agy Lead", "Gemini Chief", "Gravity Lead"],
        "lead" if provider == "opencode" => &["Makise Kurisu", "OpenCode Lead", "Terminal Chief", "Repo Lead"],
        "lead" => &["Makise Kurisu", "Claude Chief", "Architect", "Main Dev"],
        "explore" => &["Scout", "Explorer", "Seeker", "Tracker"],
        "plan" => &["Planner", "Strategist", "Blueprint"],
        "reviewer" => &["Reviewer", "Auditor", "Inspector"],
        "coder" => &["Neon Dev", "Pixel Coder", "Builder", "Hacker"],
        "devops" => &["Bash Ops", "Runner", "Deployer"],
        _ => &["Helper", "Worker", "Spark", "Mochi", "Kitsune", "Byte"],
    }
}

fn infer_role(agent_type: Option<&str>, is_subagent: bool) -> &'static str {
    if !is_subagent {
        return "lead";
    }
    let t = agent_type.unwrap_or("").to_ascii_lowercase();
    if t.contains("explore") {
        "explore"
    } else if t.contains("plan") {
        "plan"
    } else if t.contains("review") || t.contains("security") {
        "reviewer"
    } else if t.contains("bash") || t.contains("ops") {
        "devops"
    } else if t.contains("general") || t.contains("code") || t.contains("claude") {
        "coder"
    } else {
        "subagent"
    }
}

fn is_kurisu_lead(agent: &Agent) -> bool {
    agent.avatar_index == 0 || agent.role == "lead" || agent.id == RESIDENT_KURISU_ID
}

#[derive(Default)]
struct UpsertAttrs {
    session_id: Option<String>,
    parent_id: Option<String>,
    role: Option<String>,
    agent_type: Option<String>,
    custom_name: Option<String>,
    provider: Option<String>,
    project: Option<String>,
    model: Option<String>,
    status: Option<String>,
    tool: Option<String>,
    detail: Option<String>,
    avatar_index: Option<usize>,
    is_demo: bool,
    source: Option<String>,
    ts: Option<u64>,
    record_action: bool,
}

struct DemoMember {
    id: &'static str,
    name: &'static str,
    role: &'static str,
    avatar_index: usize,
    project: &'static str,
}

const DEMO_CAST: &[DemoMember] = &[
    DemoMember { id: "demo-opus", name: "Makise Kurisu", role: "lead", avatar_index: 0, project: "agent-office" },
    DemoMember { id: "demo-neon", name: "Neon Coder", role: "coder", avatar_index: 1, project: "agent-office" },
    DemoMember { id: "demo-scout", name: "Scout", role: "explore", avatar_index: 2, project: "agent-office" },
    DemoMember { id: "demo-ops", name: "Bash Ops", role: "devops", avatar_index: 3, project: "agent-office" },
    DemoMember { id: "demo-qa", name: "Pixel QA", role: "reviewer", avatar_index: 4, project: "agent-office" },
];

#[derive(Clone, Copy)]
struct DemoAction {
    status: &'static str,
    tool: &'static str,
    detail: &'static str,
}

fn demo_actions_for_role(role: &str) -> &'static [DemoAction] {
    match role {
        "lead" => &[
            DemoAction { status: "planning", tool: "Plan", detail: "Drafting architecture" },
            DemoAction { status: "meeting", tool: "Agent", detail: "Syncing subagents" },
            DemoAction { status: "thinking", tool: "Plan", detail: "Reviewing roadmap" },
            DemoAction { status: "coding", tool: "Edit", detail: "Design system spec" },
            DemoAction { status: "idle", tool: "", detail: "Espresso break" },
        ],
        "explore" => &[
            DemoAction { status: "reading", tool: "Grep", detail: "Grep \"findPath\"" },
            DemoAction { status: "reading", tool: "Glob", detail: "Scan src/**/*.rs" },
            DemoAction { status: "reading", tool: "Read", detail: "Read server.rs" },
            DemoAction { status: "browsing", tool: "WebSearch", detail: "Search \"pixel art\"" },
            DemoAction { status: "idle", tool: "", detail: "Coffee break" },
        ],
        "devops" => &[
            DemoAction { status: "terminal", tool: "Bash", detail: "$ cargo test" },
            DemoAction { status: "terminal", tool: "Bash", detail: "$ git push origin" },
            DemoAction { status: "terminal", tool: "Bash", detail: "$ docker build ." },
            DemoAction { status: "done", tool: "", detail: "CI pipeline green ✓" },
            DemoAction { status: "idle", tool: "", detail: "Coffee break" },
        ],
        "reviewer" => &[
            DemoAction { status: "reading", tool: "Read", detail: "Audit diff & hooks" },
            DemoAction { status: "coding", tool: "Edit", detail: "Verify test suite" },
            DemoAction { status: "error", tool: "Test", detail: "Found edge case!" },
            DemoAction { status: "done", tool: "", detail: "PR approved ✓" },
            DemoAction { status: "idle", tool: "", detail: "Lounge break" },
        ],
        _ => &[
            DemoAction { status: "coding", tool: "Edit", detail: "Edit renderer.js" },
            DemoAction { status: "coding", tool: "Write", detail: "Write sprites.js" },
            DemoAction { status: "coding", tool: "Edit", detail: "Fix A* pathfinding" },
            DemoAction { status: "meeting", tool: "Agent", detail: "Whiteboard sync" },
            DemoAction { status: "done", tool: "", detail: "Feature shipped ✓" },
            DemoAction { status: "idle", tool: "", detail: "Arcade break" },
        ],
    }
}

struct DemoCollabBeat {
    from: &'static str,
    to: &'static str,
    kind: &'static str,
    label: &'static str,
    note: &'static str,
    log: &'static str,
}

const DEMO_COLLAB_BEATS: &[DemoCollabBeat] = &[
    DemoCollabBeat { from: "demo-opus", to: "demo-neon", kind: "handoff", label: "SPEC", note: "Spec ready!", log: "handed design spec to Neon Coder" },
    DemoCollabBeat { from: "demo-qa", to: "demo-neon", kind: "review", label: "DIFF", note: "Pair review?", log: "walked over to pair-review with Neon Coder" },
    DemoCollabBeat { from: "demo-scout", to: "demo-opus", kind: "handoff", label: "FIND", note: "Found the file!", log: "sent codebase findings to Lead" },
    DemoCollabBeat { from: "demo-ops", to: "demo-opus", kind: "done", label: "BUILD", note: "Build is green!", log: "pinged Lead: CI build green" },
    DemoCollabBeat { from: "demo-neon", to: "demo-qa", kind: "handoff", label: "PR", note: "Ready for QA!", log: "tossed PR over to Pixel QA" },
    DemoCollabBeat { from: "demo-opus", to: "demo-scout", kind: "huddle", label: "SYNC", note: "Quick huddle!", log: "started a Design Loft huddle with Scout" },
];

struct OfficeInner {
    agents: HashMap<String, Agent>,
    activity_log: VecDeque<ActivityLogEntry>,
    recent_collabs: VecDeque<CollabEvent>,
    total_tools_executed: u64,
    avatar_counter: usize,
    collab_seq: u64,
    demo_running: bool,
    demo_generation: u64,
    demo_counter: usize,
    worldline: String,
    worldline_manual: bool,
    worldline_reason: String,
    aquarium: AquariumState,
}

pub struct OfficeHub {
    inner: Mutex<OfficeInner>,
    data_dir: PathBuf,
    sse_tx: broadcast::Sender<SseMessage>,
    connected_clients: AtomicUsize,
    usage: Mutex<Option<Arc<crate::usage_tracker::UsageTracker>>>,
}

impl OfficeHub {
    pub fn new(data_dir: PathBuf) -> Arc<Self> {
        let aquarium = AquariumState::load_or_create(&data_dir);
        let (sse_tx, _) = broadcast::channel(256);
        let mut inner = OfficeInner {
            agents: HashMap::new(),
            activity_log: VecDeque::new(),
            recent_collabs: VecDeque::new(),
            total_tools_executed: 0,
            avatar_counter: 0,
            collab_seq: 1,
            demo_running: false,
            demo_generation: 0,
            demo_counter: 0,
            worldline: "sg".to_string(),
            worldline_manual: false,
            worldline_reason: String::new(),
            aquarium,
        };
        Self::ensure_resident_kurisu_locked(&mut inner);
        Arc::new(Self {
            inner: Mutex::new(inner),
            data_dir,
            sse_tx,
            connected_clients: AtomicUsize::new(0),
            usage: Mutex::new(None),
        })
    }

    pub fn attach_usage_tracker(&self, tracker: Arc<crate::usage_tracker::UsageTracker>) {
        *self.usage.lock().unwrap() = Some(tracker);
    }

    pub fn subscribe_sse(&self) -> broadcast::Receiver<SseMessage> {
        self.sse_tx.subscribe()
    }

    pub fn client_connected(&self) {
        self.connected_clients.fetch_add(1, Ordering::Relaxed);
    }

    pub fn client_disconnected(&self) {
        let _ = self.connected_clients.try_update(Ordering::Relaxed, Ordering::Relaxed, |v| {
            Some(v.saturating_sub(1))
        });
    }

    pub fn connected_client_count(&self) -> usize {
        self.connected_clients.load(Ordering::Relaxed)
    }

    pub fn broadcast_json<T: Serialize>(&self, event: &str, payload: &T) {
        if let Ok(data) = serde_json::to_string(payload) {
            let _ = self.sse_tx.send(SseMessage {
                event: event.to_string(),
                data,
            });
        }
    }

    fn ensure_resident_kurisu_locked(inner: &mut OfficeInner) {
        let now = now_ms();
        if !inner.agents.contains_key(RESIDENT_KURISU_ID) {
            inner.agents.insert(
                RESIDENT_KURISU_ID.to_string(),
                Agent {
                    id: RESIDENT_KURISU_ID.to_string(),
                    session_id: RESIDENT_KURISU_ID.to_string(),
                    parent_id: None,
                    name: "Makise Kurisu".to_string(),
                    role: "lead".to_string(),
                    provider: "all".to_string(),
                    project: "future-gadget-lab".to_string(),
                    model: String::new(),
                    status: "idle".to_string(),
                    tool: String::new(),
                    detail: "Ready in Future Gadget Lab".to_string(),
                    avatar_index: 0,
                    desk_slot: None,
                    started_at: 0,
                    last_active_at: now,
                    history: Vec::new(),
                    is_demo: false,
                    is_resident: true,
                    source: "resident".to_string(),
                },
            );
        }
        if !inner.agents.contains_key(RESIDENT_OKABE_ID) {
            inner.agents.insert(
                RESIDENT_OKABE_ID.to_string(),
                Agent {
                    id: RESIDENT_OKABE_ID.to_string(),
                    session_id: RESIDENT_OKABE_ID.to_string(),
                    parent_id: None,
                    name: "Okabe Rintaro".to_string(),
                    role: "lab_okabe".to_string(),
                    provider: "all".to_string(),
                    project: "future-gadget-lab".to_string(),
                    model: String::new(),
                    status: "reading".to_string(),
                    tool: "PhoneWave".to_string(),
                    detail: "El Psy Kongroo...".to_string(),
                    avatar_index: 6,
                    desk_slot: None,
                    started_at: 1,
                    last_active_at: now,
                    history: Vec::new(),
                    is_demo: false,
                    is_resident: true,
                    source: "resident".to_string(),
                },
            );
        }
        if !inner.agents.contains_key(RESIDENT_DARU_ID) {
            inner.agents.insert(
                RESIDENT_DARU_ID.to_string(),
                Agent {
                    id: RESIDENT_DARU_ID.to_string(),
                    session_id: RESIDENT_DARU_ID.to_string(),
                    parent_id: None,
                    name: "Itaru \"Daru\" Hashida".to_string(),
                    role: "lab_daru".to_string(),
                    provider: "all".to_string(),
                    project: "future-gadget-lab".to_string(),
                    model: String::new(),
                    status: "coding".to_string(),
                    tool: "X68000".to_string(),
                    detail: "Hacking SERN (X68000)".to_string(),
                    avatar_index: 7,
                    desk_slot: None,
                    started_at: 2,
                    last_active_at: now,
                    history: Vec::new(),
                    is_demo: false,
                    is_resident: true,
                    source: "resident".to_string(),
                },
            );
        }
    }

    fn pick_name_locked(inner: &OfficeInner, role: &str, seed: &str, custom: Option<&str>, provider: &str) -> String {
        if let Some(c) = custom.filter(|s| !s.is_empty()) {
            return truncate_chars(c, 18);
        }
        let pool = role_name_pool(role, provider);
        let used: HashSet<&str> = inner
            .agents
            .values()
            .filter(|a| !a.is_resident)
            .map(|a| a.name.as_str())
            .collect();
        if role == "lead" && !used.contains(pool[0]) {
            return pool[0].to_string();
        }
        let start = hash_str_js(seed) % pool.len();
        for i in 0..pool.len() {
            let candidate = pool[(start + i) % pool.len()];
            if !used.contains(candidate) {
                return candidate.to_string();
            }
        }
        pool[start].to_string()
    }

    fn upsert_agent_locked(inner: &mut OfficeInner, id: &str, attrs: UpsertAttrs) -> (String, String, String) {
        let now = attrs.ts.unwrap_or_else(now_ms);
        if !inner.agents.contains_key(id) {
            let provider = attrs
                .provider
                .clone()
                .unwrap_or_else(|| if attrs.is_demo { "demo".to_string() } else { "claude".to_string() });
            let mut role = attrs
                .role
                .clone()
                .unwrap_or_else(|| infer_role(attrs.agent_type.as_deref(), attrs.parent_id.is_some()).to_string());
            if role == "lead" && !attrs.is_demo {
                let has_lead = inner
                    .agents
                    .values()
                    .any(|a| !a.is_demo && !a.is_resident && a.provider == provider && a.role == "lead");
                if has_lead {
                    let wing_roles = ["coder", "explore", "devops", "reviewer", "subagent"];
                    let used_roles: HashSet<&str> = inner
                        .agents
                        .values()
                        .filter(|a| !a.is_demo && !a.is_resident && a.provider == provider)
                        .map(|a| a.role.as_str())
                        .collect();
                    let chosen = wing_roles
                        .iter()
                        .copied()
                        .find(|r| !used_roles.contains(r))
                        .unwrap_or(wing_roles[inner.agents.len() % wing_roles.len()]);
                    role = chosen.to_string();
                }
            }
            let name = Self::pick_name_locked(inner, &role, id, attrs.custom_name.as_deref(), &provider);
            let avatar_index = attrs.avatar_index.unwrap_or_else(|| {
                if role == "lead" {
                    0
                } else {
                    let idx = 1 + (inner.avatar_counter % 5);
                    inner.avatar_counter += 1;
                    idx
                }
            });
            inner.agents.insert(
                id.to_string(),
                Agent {
                    id: id.to_string(),
                    session_id: attrs.session_id.clone().unwrap_or_else(|| id.to_string()),
                    parent_id: attrs.parent_id.clone(),
                    name,
                    role,
                    provider,
                    project: attrs.project.clone().unwrap_or_else(|| "Workspace".to_string()),
                    model: attrs.model.clone().unwrap_or_default(),
                    status: attrs.status.clone().unwrap_or_else(|| "idle".to_string()),
                    tool: attrs.tool.clone().unwrap_or_default(),
                    detail: attrs.detail.clone().unwrap_or_else(|| "Ready in office".to_string()),
                    avatar_index,
                    desk_slot: None,
                    started_at: now,
                    last_active_at: now,
                    history: Vec::new(),
                    is_demo: attrs.is_demo,
                    is_resident: false,
                    source: attrs.source.clone().unwrap_or_else(|| "hook".to_string()),
                },
            );
        }

        let agent = inner.agents.get_mut(id).expect("agent exists");
        if let Some(proj) = attrs.project.filter(|s| !s.is_empty()) {
            agent.project = proj;
        }
        if let Some(m) = attrs.model.filter(|s| !s.is_empty()) {
            agent.model = m;
        }
        if let Some(st) = attrs.status.filter(|s| !s.is_empty()) {
            agent.status = st;
        }
        if let Some(t) = attrs.tool {
            agent.tool = t;
        }
        if let Some(d) = attrs.detail {
            agent.detail = d;
        }
        if let Some(src) = attrs.source.filter(|s| !s.is_empty()) {
            agent.source = src;
        }
        if let Some(prov) = attrs.provider.filter(|s| !s.is_empty()) {
            if !agent.is_demo {
                agent.provider = prov;
            }
        }
        agent.last_active_at = agent.last_active_at.max(now);

        if attrs.record_action {
            agent.history.insert(
                0,
                HistoryEntry {
                    ts: now,
                    status: agent.status.clone(),
                    tool: agent.tool.clone(),
                    detail: agent.detail.clone(),
                },
            );
            agent.history.truncate(15);
        }

        (agent.id.clone(), agent.name.clone(), agent.project.clone())
    }

    fn push_log_locked(
        inner: &mut OfficeInner,
        agent_id: &str,
        agent_name: &str,
        provider: Option<&str>,
        status: &str,
        text: String,
    ) {
        let resolved_provider = provider
            .map(|s| s.to_string())
            .or_else(|| inner.agents.get(agent_id).map(|a| a.provider.clone()))
            .unwrap_or_else(|| "claude".to_string());
        let ts = now_ms();
        inner.activity_log.push_front(ActivityLogEntry {
            id: format!("{ts}-{}", random_hex(2)),
            ts,
            provider: resolved_provider,
            agent_id: agent_id.to_string(),
            agent_name: agent_name.to_string(),
            status: status.to_string(),
            text,
        });
        while inner.activity_log.len() > 50 {
            inner.activity_log.pop_back();
        }
    }

    fn push_collab_locked(
        inner: &mut OfficeInner,
        from_id: &str,
        to_id: &str,
        kind: &str,
        label: &str,
        note: &str,
    ) {
        if from_id.is_empty() || to_id.is_empty() || from_id == to_id {
            return;
        }
        let now = now_ms();
        let seq = inner.collab_seq;
        inner.collab_seq += 1;
        inner.recent_collabs.push_back(CollabEvent {
            id: format!("c-{now:x}-{seq}"),
            from_id: from_id.to_string(),
            to_id: to_id.to_string(),
            kind: kind.to_string(),
            label: label.to_string(),
            note: note.to_string(),
            ts: now,
        });
        while inner.recent_collabs.len() > 10 {
            inner.recent_collabs.pop_front();
        }
    }

    fn snapshot_locked(&self, inner: &mut OfficeInner) -> OfficeSnapshot {
        Self::ensure_resident_kurisu_locked(inner);
        let now = now_ms();
        let real_count = inner
            .agents
            .values()
            .filter(|a| !a.is_demo && !a.is_resident)
            .count();

        let mut agents: Vec<Agent> = inner.agents.values().cloned().collect();
        agents.sort_by(|a, b| {
            let a_lead = if is_kurisu_lead(a) { 0u8 } else { 1u8 };
            let b_lead = if is_kurisu_lead(b) { 0u8 } else { 1u8 };
            a_lead
                .cmp(&b_lead)
                .then_with(|| (a.is_resident as u8).cmp(&(b.is_resident as u8)))
                .then_with(|| a.started_at.cmp(&b.started_at))
        });

        let activity_log: Vec<ActivityLogEntry> = inner.activity_log.iter().take(25).cloned().collect();
        let recent_collabs: Vec<CollabEvent> = inner
            .recent_collabs
            .iter()
            .filter(|c| now.saturating_sub(c.ts) < 10_000)
            .cloned()
            .collect();

        let divergence = if inner.worldline == "sg0" {
            "1.130205".to_string()
        } else {
            "1.048596".to_string()
        };

        OfficeSnapshot {
            now,
            demo_running: inner.demo_running,
            real_count,
            connected_clients: self.connected_client_count(),
            total_tools_executed: inner.total_tools_executed,
            worldline: inner.worldline.clone(),
            divergence,
            worldline_reason: inner.worldline_reason.clone(),
            agents,
            activity_log,
            recent_collabs,
        }
    }

    pub fn set_worldline(&self, target: &str, manual: bool, reason: &str) -> OfficeSnapshot {
        let snapshot = {
            let mut inner = self.inner.lock().unwrap();
            let next = match target {
                "sg0" | "beta" | "0" => "sg0",
                "sg" | "steinsgate" | "normal" => "sg",
                _ => {
                    if inner.worldline == "sg0" {
                        "sg"
                    } else {
                        "sg0"
                    }
                }
            };
            let changed = inner.worldline != next;
            inner.worldline = next.to_string();
            inner.worldline_manual = if next == "sg0" { manual } else { false };
            inner.worldline_reason = if !reason.is_empty() {
                truncate_chars(reason, 80)
            } else if next == "sg0" {
                "Beta Worldline 1.130205 · Steins;Gate 0".to_string()
            } else {
                String::new()
            };

            if let Some(okabe) = inner.agents.get_mut(RESIDENT_OKABE_ID) {
                if next == "sg0" {
                    okabe.detail = "Amadeus... quota is gone".to_string();
                    okabe.status = "reading".to_string();
                } else {
                    okabe.detail = "El Psy Kongroo...".to_string();
                    okabe.status = "reading".to_string();
                }
            }
            if let Some(daru) = inner.agents.get_mut(RESIDENT_DARU_ID) {
                if next == "sg0" {
                    daru.detail = "Patching Amadeus (X68000)".to_string();
                } else {
                    daru.detail = "Hacking SERN (X68000)".to_string();
                }
            }
            if changed {
                let msg = if next == "sg0" {
                    if reason.is_empty() {
                        "Reading Steiner -> Beta Worldline 1.130205 (Steins;Gate 0)".to_string()
                    } else {
                        format!("Reading Steiner -> 1.130205 β ({})", truncate_chars(reason, 48))
                    }
                } else {
                    "Reading Steiner -> Steins;Gate Worldline 1.048596".to_string()
                };
                Self::push_log_locked(
                    &mut inner,
                    RESIDENT_OKABE_ID,
                    "Okabe Rintaro",
                    Some("all"),
                    if next == "sg0" { "error" } else { "done" },
                    msg,
                );
            }
            self.snapshot_locked(&mut inner)
        };
        self.broadcast_json("state", &snapshot);
        snapshot
    }

    pub fn get_snapshot(&self) -> OfficeSnapshot {
        let mut inner = self.inner.lock().unwrap();
        self.snapshot_locked(&mut inner)
    }

    pub fn get_aquarium(&self) -> AquariumState {
        self.inner.lock().unwrap().aquarium.clone()
    }

    pub fn save_aquarium(&self, body: &Value) -> AquariumState {
        let (updated, state) = {
            let mut inner = self.inner.lock().unwrap();
            let updated = inner.aquarium.update_from_payload(body, &self.data_dir);
            (updated, inner.aquarium.clone())
        };
        if updated {
            self.broadcast_json("aquarium", &state);
        }
        state
    }

    pub fn handle_hook_payload(self: &Arc<Self>, raw_payload: Value) {
        let payload = if is_agy_payload(&raw_payload) {
            normalize_agy_hook(&raw_payload)
        } else if is_opencode_payload(&raw_payload) {
            normalize_opencode_hook(&raw_payload)
        } else {
            raw_payload
        };

        let obj = payload.as_object();
        let get_str = |k: &str| -> Option<String> {
            obj.and_then(|m| m.get(k))
                .and_then(|v| v.as_str())
                .filter(|s| !s.is_empty())
                .map(|s| s.to_string())
        };

        let event_name = get_str("hookEvent")
            .or_else(|| get_str("hook_event_name"))
            .unwrap_or_default();
        let session_id = get_str("session_id").unwrap_or_else(|| "local-session".to_string());
        let subagent_id = get_str("agent_id").or_else(|| get_str("subagent_id"));
        let agent_key = match &subagent_id {
            Some(sub) => format!("{session_id}:{sub}"),
            None => session_id.clone(),
        };
        let cwd = get_str("cwd").unwrap_or_default();
        let project = if cwd.is_empty() { None } else { Some(path_basename(&cwd)) };
        let is_agy = obj
            .and_then(|m| m.get("_agy"))
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let is_opencode = obj
            .and_then(|m| m.get("_opencode"))
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        let hook_provider = if is_agy {
            "agy"
        } else if is_opencode {
            "opencode"
        } else {
            "claude"
        };
        let now = now_ms();

        let usage_report = if is_opencode && event_name == "Usage" {
            let token = |k: &str| obj.and_then(|m| m.get(k)).and_then(|v| v.as_u64()).unwrap_or(0);
            let report = (
                get_str("model").unwrap_or_else(|| "unknown".to_string()),
                token("input_tokens"),
                token("cache_read_tokens"),
                token("cache_write_tokens"),
                token("output_tokens"),
            );
            (report.1 + report.2 + report.3 + report.4 > 0).then_some(report)
        } else {
            None
        };

        let mut delayed_remove: Option<(String, u64)> = None;
        let mut aquarium_broadcast: Option<AquariumState> = None;

        let snapshot = {
            let mut inner = self.inner.lock().unwrap();

            if inner.demo_running {
                Self::stop_demo_locked(&mut inner);
            }

            let record_tool_use = |inner: &mut OfficeInner, aquarium_out: &mut Option<AquariumState>| {
                let tool_name = get_str("tool_name").unwrap_or_else(|| "Tool".to_string());
                let (mapped_status, _) = map_tool_status(&tool_name);
                let tool_input = obj.and_then(|m| m.get("tool_input"));
                let detail = summarize_tool_input(&tool_name, tool_input, false);
                inner.total_tools_executed += 1;
                inner.aquarium.award_coins(5, &self.data_dir);
                *aquarium_out = Some(inner.aquarium.clone());

                let (aid, aname, _) = Self::upsert_agent_locked(
                    inner,
                    &agent_key,
                    UpsertAttrs {
                        session_id: Some(session_id.clone()),
                        parent_id: subagent_id.as_ref().map(|_| session_id.clone()),
                        project: project.clone(),
                        status: Some(mapped_status.to_string()),
                        tool: Some(tool_name.clone()),
                        detail: Some(detail.clone()),
                        source: Some("hook".to_string()),
                        ts: Some(now),
                        record_action: true,
                        ..Default::default()
                    },
                );
                Self::push_log_locked(inner, &aid, &aname, None, mapped_status, detail);
                if matches!(
                    tool_name.as_str(),
                    "SendMessage" | "send_message" | "Agent" | "Task" | "invoke_subagent"
                ) {
                    let peer_id = inner
                        .agents
                        .values()
                        .find(|a| {
                            a.id != aid
                                && (a.session_id == session_id
                                    || project.as_deref().map(|p| a.project == p).unwrap_or(false))
                                && a.status != "leaving"
                        })
                        .map(|a| a.id.clone());
                    if let Some(pid) = peer_id {
                        Self::push_collab_locked(inner, &aid, &pid, "sync", "MSG", "Syncing with team");
                    }
                }
            };

            match event_name.as_str() {
                "SessionStart" => {
                    let (aid, aname, aproj) = Self::upsert_agent_locked(
                        &mut inner,
                        &agent_key,
                        UpsertAttrs {
                            session_id: Some(session_id.clone()),
                            project: project.clone(),
                            provider: Some(hook_provider.to_string()),
                            role: Some("lead".to_string()),
                            status: Some("idle".to_string()),
                            detail: Some("Arrived at office".to_string()),
                            source: Some("hook".to_string()),
                            ts: Some(now),
                            record_action: true,
                            ..Default::default()
                        },
                    );
                    Self::push_log_locked(&mut inner, &aid, &aname, None, "idle", format!("joined ({aproj})"));
                }
                "SessionEnd" => {
                    if let Some(existing) = inner.agents.get_mut(&agent_key) {
                        existing.status = "leaving".to_string();
                        existing.detail = "Heading home".to_string();
                        existing.last_active_at = now;
                        let eid = existing.id.clone();
                        let ename = existing.name.clone();
                        Self::push_log_locked(&mut inner, &eid, &ename, None, "leaving", "ended session".to_string());
                        delayed_remove = Some((agent_key.clone(), 4500));
                    }
                }
                "UserPromptSubmit" => {
                    let prompt_snippet = get_str("prompt")
                        .map(|p| truncate_chars(p.trim(), 34))
                        .filter(|s| !s.is_empty())
                        .unwrap_or_else(|| "Thinking...".to_string());
                    let (aid, aname, _) = Self::upsert_agent_locked(
                        &mut inner,
                        &agent_key,
                        UpsertAttrs {
                            session_id: Some(session_id.clone()),
                            project: project.clone(),
                            role: Some(if subagent_id.is_some() { "subagent" } else { "lead" }.to_string()),
                            status: Some("thinking".to_string()),
                            tool: Some("Prompt".to_string()),
                            detail: Some(prompt_snippet.clone()),
                            source: Some("hook".to_string()),
                            ts: Some(now),
                            record_action: true,
                            ..Default::default()
                        },
                    );
                    Self::push_log_locked(
                        &mut inner,
                        &aid,
                        &aname,
                        None,
                        "thinking",
                        format!("received prompt: \"{prompt_snippet}\""),
                    );
                }
                "PreToolUse" => {
                    record_tool_use(&mut inner, &mut aquarium_broadcast);
                }
                "PostToolUse" => {
                    if !inner.worldline_manual && inner.worldline == "sg0" {
                        inner.worldline = "sg".to_string();
                        inner.worldline_reason.clear();
                    }
                    if is_agy || is_opencode {
                        record_tool_use(&mut inner, &mut aquarium_broadcast);
                    } else if let Some(existing) = inner.agents.get_mut(&agent_key) {
                        let tname = get_str("tool_name")
                            .filter(|s| !s.is_empty())
                            .or_else(|| (!existing.tool.is_empty()).then(|| existing.tool.clone()))
                            .unwrap_or_else(|| "tool".to_string());
                        existing.status = "thinking".to_string();
                        existing.detail = format!("Done: {tname}");
                        existing.last_active_at = now;
                    }
                }
                "PostToolUseFailure" => {
                    let tool_name = get_str("tool_name").unwrap_or_else(|| "Tool".to_string());
                    let err_blob = format!(
                        "{} {}",
                        get_str("error").unwrap_or_default(),
                        get_str("detail").unwrap_or_default()
                    );
                    if is_quota_error_text(&err_blob) {
                        inner.worldline = "sg0".to_string();
                        inner.worldline_manual = false;
                        inner.worldline_reason = "Out of quota — Beta Worldline 1.130205".to_string();
                    }
                    let (aid, aname, _) = Self::upsert_agent_locked(
                        &mut inner,
                        &agent_key,
                        UpsertAttrs {
                            session_id: Some(session_id.clone()),
                            parent_id: subagent_id.as_ref().map(|_| session_id.clone()),
                            project: project.clone(),
                            status: Some("error".to_string()),
                            tool: Some(tool_name.clone()),
                            detail: Some(format!("Failed: {tool_name}")),
                            source: Some("hook".to_string()),
                            ts: Some(now),
                            record_action: true,
                            ..Default::default()
                        },
                    );
                    Self::push_log_locked(&mut inner, &aid, &aname, None, "error", format!("{tool_name} failed"));
                }
                "SubagentStart" => {
                    let sub_id = subagent_id
                        .clone()
                        .unwrap_or_else(|| format!("sub-{now:x}"));
                    let key = format!("{session_id}:{sub_id}");
                    let agent_type = get_str("agent_type")
                        .or_else(|| get_str("subagent_type"))
                        .unwrap_or_else(|| "subagent".to_string());
                    let desc = get_str("description").unwrap_or_else(|| format!("{agent_type} task"));
                    let role = infer_role(Some(&agent_type), true);
                    let status = match role {
                        "explore" => "reading",
                        "plan" => "planning",
                        _ => "coding",
                    };
                    let (aid, aname, _) = Self::upsert_agent_locked(
                        &mut inner,
                        &key,
                        UpsertAttrs {
                            session_id: Some(session_id.clone()),
                            parent_id: Some(session_id.clone()),
                            project: project.clone(),
                            role: Some(role.to_string()),
                            agent_type: Some(agent_type.clone()),
                            custom_name: get_str("agent_name"),
                            status: Some(status.to_string()),
                            tool: Some("Subagent".to_string()),
                            detail: Some(truncate_chars(&desc, 30)),
                            source: Some("hook".to_string()),
                            ts: Some(now),
                            record_action: true,
                            ..Default::default()
                        },
                    );
                    Self::push_log_locked(
                        &mut inner,
                        &aid,
                        &aname,
                        None,
                        "meeting",
                        format!("spawned ({agent_type}): {desc}"),
                    );
                    if inner.agents.contains_key(&session_id) {
                        Self::push_collab_locked(&mut inner, &session_id, &aid, "handoff", "TASK", "Delegating task!");
                    }
                }
                "SubagentStop" => {
                    let target_id = if let Some(sub) = &subagent_id {
                        let k = format!("{session_id}:{sub}");
                        inner.agents.contains_key(&k).then_some(k)
                    } else {
                        inner
                            .agents
                            .values()
                            .find(|a| a.parent_id.as_deref() == Some(&session_id) && a.status != "leaving")
                            .map(|a| a.id.clone())
                    };
                    if let Some(tid) = target_id {
                        let (eid, ename) = {
                            let existing = inner.agents.get_mut(&tid).unwrap();
                            existing.status = "leaving".to_string();
                            existing.detail = "Mission complete".to_string();
                            existing.last_active_at = now;
                            (existing.id.clone(), existing.name.clone())
                        };
                        Self::push_log_locked(
                            &mut inner,
                            &eid,
                            &ename,
                            None,
                            "done",
                            "finished subagent task".to_string(),
                        );
                        if inner.agents.contains_key(&session_id) {
                            Self::push_collab_locked(&mut inner, &eid, &session_id, "done", "DONE", "Task wrapped!");
                        }
                        delayed_remove = Some((eid, 5500));
                    }
                }
                "PermissionRequest" => {
                    let tool_name = get_str("tool_name").unwrap_or_else(|| "Action".to_string());
                    let (aid, aname, _) = Self::upsert_agent_locked(
                        &mut inner,
                        &agent_key,
                        UpsertAttrs {
                            session_id: Some(session_id.clone()),
                            parent_id: subagent_id.as_ref().map(|_| session_id.clone()),
                            project: project.clone(),
                            status: Some("permission".to_string()),
                            tool: Some(tool_name.clone()),
                            detail: Some(format!("Need OK: {tool_name}")),
                            source: Some("hook".to_string()),
                            ts: Some(now),
                            record_action: true,
                            ..Default::default()
                        },
                    );
                    Self::push_log_locked(
                        &mut inner,
                        &aid,
                        &aname,
                        None,
                        "permission",
                        format!("waiting approval for {tool_name}"),
                    );
                }
                "Stop" | "TeammateIdle" => {
                    if let Some(existing) = inner.agents.get_mut(&agent_key) {
                        existing.status = "done".to_string();
                        existing.tool.clear();
                        existing.detail = "Task complete ✓".to_string();
                        existing.last_active_at = now;
                        let eid = existing.id.clone();
                        let ename = existing.name.clone();
                        Self::push_log_locked(
                            &mut inner,
                            &eid,
                            &ename,
                            None,
                            "done",
                            "completed turn — coffee break!".to_string(),
                        );
                    }
                }
                "Thinking" => {
                    Self::upsert_agent_locked(
                        &mut inner,
                        &agent_key,
                        UpsertAttrs {
                            session_id: Some(session_id.clone()),
                            project: project.clone(),
                            provider: Some(hook_provider.to_string()),
                            status: Some("thinking".to_string()),
                            detail: Some("Thinking...".to_string()),
                            source: Some("hook".to_string()),
                            ts: Some(now),
                            ..Default::default()
                        },
                    );
                }
                "Usage" => {}
                _ => {
                    Self::upsert_agent_locked(
                        &mut inner,
                        &agent_key,
                        UpsertAttrs {
                            session_id: Some(session_id.clone()),
                            project: project.clone(),
                            status: Some("thinking".to_string()),
                            detail: Some(if event_name.is_empty() { "Active".to_string() } else { event_name.clone() }),
                            source: Some("hook".to_string()),
                            ts: Some(now),
                            ..Default::default()
                        },
                    );
                }
            }

            if is_agy || is_opencode {
                if let Some(a) = inner.agents.get_mut(&agent_key) {
                    a.source = if is_agy { "agy-hook" } else { "opencode-hook" }.to_string();
                    a.provider = hook_provider.to_string();
                }
            }

            self.snapshot_locked(&mut inner)
        };

        if let Some(aq) = aquarium_broadcast {
            self.broadcast_json("aquarium", &aq);
        }
        self.broadcast_json("state", &snapshot);

        if let Some((model, inp, cache_read, cache_write, out)) = usage_report {
            let tracker = self.usage.lock().unwrap().clone();
            if let Some(tracker) = tracker {
                if let Some(usage_snapshot) =
                    tracker.record_report("opencode", &model, inp, cache_read, cache_write, out)
                {
                    self.broadcast_json("usage", &usage_snapshot);
                }
            }
        }

        if let Some((remove_key, delay_ms)) = delayed_remove {
            let hub = Arc::clone(self);
            tokio::spawn(async move {
                tokio::time::sleep(Duration::from_millis(delay_ms)).await;
                let snap = {
                    let mut inner = hub.inner.lock().unwrap();
                    inner.agents.remove(&remove_key);
                    hub.snapshot_locked(&mut inner)
                };
                hub.broadcast_json("state", &snap);
            });
        }
    }

    pub fn handle_transcript_event(&self, ev: TranscriptEvent) {
        let provider = if ev.provider.is_empty() { "claude".to_string() } else { ev.provider };
        let agent_key = match &ev.agent_id {
            Some(aid) => format!("{}:{aid}", ev.session_id),
            None => ev.session_id.clone(),
        };
        let now = now_ms();

        let maybe_snapshot = {
            let mut inner = self.inner.lock().unwrap();

            if let Some(existing) = inner.agents.get(&agent_key) {
                if (existing.source == "hook"
                    || existing.source == "agy-hook"
                    || existing.source == "opencode-hook")
                    && now.saturating_sub(existing.last_active_at) < 3000
                {
                    return;
                }
            }

            let age_ms = now.saturating_sub(ev.ts);
            let is_stale_replay = ev.is_replay && age_ms > 45_000;

            match ev.kind.as_str() {
                "tool_use" => {
                    let tool_name = ev.tool.clone().unwrap_or_else(|| "Tool".to_string());
                    let (mapped_status, _) = map_tool_status(&tool_name);
                    if !ev.is_replay {
                        inner.total_tools_executed += 1;
                    }
                    let role = if ev.agent_id.is_some() {
                        infer_role(ev.subagent_type.as_deref(), true).to_string()
                    } else {
                        "lead".to_string()
                    };
                    let detail = ev.detail.clone().unwrap_or_else(|| tool_name.clone());
                    let (aid, aname, _) = Self::upsert_agent_locked(
                        &mut inner,
                        &agent_key,
                        UpsertAttrs {
                            session_id: Some(ev.session_id.clone()),
                            parent_id: ev.agent_id.as_ref().map(|_| ev.session_id.clone()),
                            project: Some(ev.project.clone()),
                            model: ev.model.clone(),
                            provider: Some(provider.clone()),
                            role: Some(role),
                            status: Some(if is_stale_replay { "idle" } else { mapped_status }.to_string()),
                            tool: Some(if is_stale_replay { String::new() } else { tool_name }),
                            detail: Some(if is_stale_replay { "Resting in lounge".to_string() } else { detail.clone() }),
                            source: Some("transcript".to_string()),
                            ts: Some(ev.ts),
                            record_action: !ev.is_replay,
                            ..Default::default()
                        },
                    );
                    if !ev.is_replay {
                        if !inner.worldline_manual && inner.worldline == "sg0" {
                            inner.worldline = "sg".to_string();
                            inner.worldline_reason.clear();
                        }
                        Self::push_log_locked(&mut inner, &aid, &aname, Some(&provider), mapped_status, detail);
                    }
                }
                "user_prompt" => {
                    Self::upsert_agent_locked(
                        &mut inner,
                        &agent_key,
                        UpsertAttrs {
                            session_id: Some(ev.session_id.clone()),
                            parent_id: ev.agent_id.as_ref().map(|_| ev.session_id.clone()),
                            project: Some(ev.project.clone()),
                            provider: Some(provider),
                            status: Some(if is_stale_replay { "idle" } else { "thinking" }.to_string()),
                            detail: Some(if is_stale_replay {
                                "Coffee break".to_string()
                            } else {
                                ev.detail.unwrap_or_else(|| "Thinking...".to_string())
                            }),
                            source: Some("transcript".to_string()),
                            ts: Some(ev.ts),
                            ..Default::default()
                        },
                    );
                }
                "thinking" => {
                    Self::upsert_agent_locked(
                        &mut inner,
                        &agent_key,
                        UpsertAttrs {
                            session_id: Some(ev.session_id.clone()),
                            parent_id: ev.agent_id.as_ref().map(|_| ev.session_id.clone()),
                            project: Some(ev.project.clone()),
                            model: ev.model,
                            provider: Some(provider),
                            status: Some(if is_stale_replay { "idle" } else { "thinking" }.to_string()),
                            detail: Some(if is_stale_replay {
                                "Chilling".to_string()
                            } else {
                                "Deep thinking...".to_string()
                            }),
                            source: Some("transcript".to_string()),
                            ts: Some(ev.ts),
                            ..Default::default()
                        },
                    );
                }
                "quota_exhausted" => {
                    if !ev.is_replay || now.saturating_sub(ev.ts) < 10 * 60 * 1000 {
                        let was_sg0 = inner.worldline == "sg0";
                        inner.worldline = "sg0".to_string();
                        inner.worldline_manual = false;
                        inner.worldline_reason = ev
                            .detail
                            .clone()
                            .filter(|s| !s.is_empty())
                            .unwrap_or_else(|| "Out of quota — Beta Worldline 1.130205".to_string());
                        if !was_sg0 {
                            Self::push_log_locked(
                                &mut inner,
                                RESIDENT_OKABE_ID,
                                "Okabe Rintaro",
                                Some(&provider),
                                "error",
                                "Quota exhausted -> shifted to Steins;Gate 0 (1.130205 β)".to_string(),
                            );
                        }
                    }
                }
                "turn_done" | "tool_done" => {
                    let is_turn = ev.kind == "turn_done";
                    Self::upsert_agent_locked(
                        &mut inner,
                        &agent_key,
                        UpsertAttrs {
                            session_id: Some(ev.session_id.clone()),
                            parent_id: ev.agent_id.as_ref().map(|_| ev.session_id.clone()),
                            project: Some(ev.project.clone()),
                            model: ev.model,
                            provider: Some(provider),
                            status: Some(if is_stale_replay {
                                "idle"
                            } else if is_turn {
                                "done"
                            } else {
                                "thinking"
                            }
                            .to_string()),
                            detail: Some(if is_stale_replay {
                                "Idle in office"
                            } else if is_turn {
                                "Done ✓"
                            } else {
                                "Processing..."
                            }
                            .to_string()),
                            source: Some("transcript".to_string()),
                            ts: Some(ev.ts),
                            ..Default::default()
                        },
                    );
                }
                _ => return,
            }

            Some(self.snapshot_locked(&mut inner))
        };

        if let Some(snap) = maybe_snapshot {
            self.broadcast_json("state", &snap);
        }
    }

    fn stop_demo_locked(inner: &mut OfficeInner) {
        inner.demo_running = false;
        inner.demo_generation += 1;
        inner.agents.retain(|_, a| !a.is_demo);
    }

    pub fn stop_demo(&self, do_broadcast: bool) {
        let snap = {
            let mut inner = self.inner.lock().unwrap();
            Self::stop_demo_locked(&mut inner);
            if do_broadcast {
                Some(self.snapshot_locked(&mut inner))
            } else {
                None
            }
        };
        if let Some(s) = snap {
            self.broadcast_json("state", &s);
        }
    }

    pub fn toggle_demo(self: &Arc<Self>) -> bool {
        let is_running = self.inner.lock().unwrap().demo_running;
        if is_running {
            self.stop_demo(true);
            false
        } else {
            self.start_demo();
            true
        }
    }

    pub fn start_demo(self: &Arc<Self>) {
        let (gen, snap) = {
            let mut inner = self.inner.lock().unwrap();
            if inner.demo_running {
                return;
            }
            inner.demo_running = true;
            inner.demo_generation += 1;
            let gen = inner.demo_generation;

            for member in DEMO_CAST {
                let act = demo_actions_for_role(member.role)[0];
                Self::upsert_agent_locked(
                    &mut inner,
                    member.id,
                    UpsertAttrs {
                        session_id: Some("demo-session".to_string()),
                        parent_id: if member.role == "lead" { None } else { Some("demo-opus".to_string()) },
                        custom_name: Some(member.name.to_string()),
                        role: Some(member.role.to_string()),
                        project: Some(member.project.to_string()),
                        avatar_index: Some(member.avatar_index),
                        status: Some(act.status.to_string()),
                        tool: Some(act.tool.to_string()),
                        detail: Some(act.detail.to_string()),
                        is_demo: true,
                        source: Some("demo".to_string()),
                        record_action: true,
                        ..Default::default()
                    },
                );
            }
            Self::push_log_locked(
                &mut inner,
                "demo-opus",
                "Demo Team",
                Some("demo"),
                "meeting",
                "5 specialists clocked into their wings!".to_string(),
            );
            (gen, self.snapshot_locked(&mut inner))
        };
        self.broadcast_json("state", &snap);

        // Kickoff collab packet after 1.6s
        let hub_kick = Arc::clone(self);
        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(1600)).await;
            let maybe_snap = {
                let mut inner = hub_kick.inner.lock().unwrap();
                if !inner.demo_running || inner.demo_generation != gen {
                    None
                } else if inner.agents.contains_key("demo-opus") && inner.agents.contains_key("demo-neon") {
                    Self::push_collab_locked(&mut inner, "demo-opus", "demo-neon", "handoff", "SPEC", "Kickoff spec!");
                    Some(hub_kick.snapshot_locked(&mut inner))
                } else {
                    None
                }
            };
            if let Some(s) = maybe_snap {
                hub_kick.broadcast_json("state", &s);
            }
        });

        // Periodic demo ticker every 3.2s
        let hub_tick = Arc::clone(self);
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_millis(3200));
            interval.tick().await; // skip immediate tick
            let mut demo_tick: u64 = 0;
            loop {
                interval.tick().await;
                let maybe_snap = {
                    let mut inner = hub_tick.inner.lock().unwrap();
                    if !inner.demo_running || inner.demo_generation != gen {
                        break;
                    }
                    let demo_ids: Vec<String> = inner
                        .agents
                        .values()
                        .filter(|a| a.is_demo)
                        .map(|a| a.id.clone())
                        .collect();
                    if demo_ids.is_empty() {
                        continue;
                    }
                    demo_tick += 1;
                    let mut rng = rand::thread_rng();

                    if demo_tick % 3 == 0 {
                        let beat = &DEMO_COLLAB_BEATS[rng.gen_range(0..DEMO_COLLAB_BEATS.len())];
                        if inner.agents.contains_key(beat.from) && inner.agents.contains_key(beat.to) {
                            let now = now_ms();
                            let from_name = inner.agents.get(beat.from).unwrap().name.clone();
                            Self::push_collab_locked(&mut inner, beat.from, beat.to, beat.kind, beat.label, beat.note);
                            if let Some(f) = inner.agents.get_mut(beat.from) {
                                f.last_active_at = now;
                            }
                            if let Some(t) = inner.agents.get_mut(beat.to) {
                                t.last_active_at = now;
                            }
                            Self::push_log_locked(&mut inner, beat.from, &from_name, Some("demo"), "meeting", beat.log.to_string());
                            Some(hub_tick.snapshot_locked(&mut inner))
                        } else {
                            None
                        }
                    } else {
                        let picked_id = &demo_ids[rng.gen_range(0..demo_ids.len())];
                        let role = inner.agents.get(picked_id).unwrap().role.clone();
                        let pool = demo_actions_for_role(&role);
                        let act = pool[rng.gen_range(0..pool.len())];
                        let now = now_ms();
                        let (aid, aname) = {
                            let picked = inner.agents.get_mut(picked_id).unwrap();
                            picked.status = act.status.to_string();
                            picked.tool = act.tool.to_string();
                            picked.detail = act.detail.to_string();
                            picked.last_active_at = now;
                            picked.history.insert(
                                0,
                                HistoryEntry {
                                    ts: now,
                                    status: act.status.to_string(),
                                    tool: act.tool.to_string(),
                                    detail: act.detail.to_string(),
                                },
                            );
                            picked.history.truncate(15);
                            (picked.id.clone(), picked.name.clone())
                        };
                        if !act.tool.is_empty() {
                            inner.total_tools_executed += 1;
                        }
                        Self::push_log_locked(&mut inner, &aid, &aname, Some("demo"), act.status, act.detail.to_string());
                        Some(hub_tick.snapshot_locked(&mut inner))
                    }
                };
                if let Some(s) = maybe_snap {
                    hub_tick.broadcast_json("state", &s);
                }
            }
        });
    }

    pub fn spawn_extra_demo_agent(&self) -> Agent {
        let (agent, snap) = {
            let mut inner = self.inner.lock().unwrap();
            if !inner.demo_running {
                inner.demo_running = true;
            }
            inner.demo_counter += 1;
            let roles = ["coder", "explore", "reviewer", "devops", "plan", "subagent"];
            let role = roles[inner.demo_counter % roles.len()];
            let id = format!("demo-sub-{}", inner.demo_counter);
            let pool = demo_actions_for_role(role);
            let act = pool[rand::thread_rng().gen_range(0..pool.len())];

            let (aid, aname, _) = Self::upsert_agent_locked(
                &mut inner,
                &id,
                UpsertAttrs {
                    session_id: Some("demo-session".to_string()),
                    parent_id: Some("demo-opus".to_string()),
                    role: Some(role.to_string()),
                    project: Some("vibe-code".to_string()),
                    status: Some(act.status.to_string()),
                    tool: Some(act.tool.to_string()),
                    detail: Some(act.detail.to_string()),
                    is_demo: true,
                    source: Some("demo".to_string()),
                    record_action: true,
                    ..Default::default()
                },
            );
            Self::push_log_locked(&mut inner, &aid, &aname, Some("demo"), "meeting", format!("walked into {role} wing"));
            let agent = inner.agents.get(&id).unwrap().clone();
            let snap = self.snapshot_locked(&mut inner);
            (agent, snap)
        };
        self.broadcast_json("state", &snap);
        agent
    }

    pub fn sweep_lifecycle(&self) {
        let maybe_snap = {
            let mut inner = self.inner.lock().unwrap();
            let now = now_ms();
            let mut changed = false;
            let mut to_remove = Vec::new();

            for (id, agent) in inner.agents.iter_mut() {
                if agent.is_demo || agent.is_resident {
                    continue;
                }
                let idle_for = now.saturating_sub(agent.last_active_at);
                if agent.status == "done" && idle_for > 6_000 {
                    agent.status = "idle".to_string();
                    agent.detail = "Coffee break".to_string();
                    changed = true;
                } else if agent.status == "error" && idle_for > 10_000 {
                    agent.status = "idle".to_string();
                    agent.detail = "Recovering...".to_string();
                    changed = true;
                } else if matches!(
                    agent.status.as_str(),
                    "coding" | "reading" | "terminal" | "browsing" | "thinking" | "planning" | "meeting"
                ) && idle_for > 25_000
                {
                    agent.status = "idle".to_string();
                    agent.tool.clear();
                    agent.detail = "Taking a breather".to_string();
                    changed = true;
                } else if agent.parent_id.is_some() && idle_for > 120_000 {
                    to_remove.push(id.clone());
                    changed = true;
                } else if agent.parent_id.is_none() && idle_for > 20 * 60_000 {
                    to_remove.push(id.clone());
                    changed = true;
                }
            }

            for id in to_remove {
                inner.agents.remove(&id);
            }

            if changed {
                Some(self.snapshot_locked(&mut inner))
            } else {
                None
            }
        };

        if let Some(snap) = maybe_snap {
            self.broadcast_json("state", &snap);
        }
    }
}
