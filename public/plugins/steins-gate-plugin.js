// C:\Users\lamng\claude-agent-office\public\plugins\steins-gate-plugin.js
// JavaScript (ESM) / steins-gate-plugin.js / Browser / claude-agent-office
// Modular Steins;Gate Theme & Future Gadget Lab Plugin — can be toggled ON/OFF live.

const STORAGE_KEY = 'agent_office_plugin_steins_gate_v1';

const LEGACY_LEAD_NAMES = new Set([
  'Opus Lead', 'Main Dev', 'Claude Chief', 'Architect',
  'Agy Lead', 'Gemini Chief', 'Gravity Lead', 'Orbit Dev',
  'OpenCode Lead', 'Terminal Chief', 'Repo Lead',
]);

const NORMAL_LEAD_NAME_BY_PROVIDER = {
  claude: 'Claude Chief',
  agy: 'Agy Lead',
  opencode: 'OpenCode Lead',
};

const SG_RESIDENT_IDS = new Set([
  'resident-kurisu',
  'resident-okabe',
  'resident-daru',
]);

const SG_ROLES = new Set([
  'lab_okabe',
  'lab_daru',
  'lab_mayuri',
  'lab_suzuha',
  'lab_faris',
  'lab_luka',
]);

const SG_LOG_RE = /\b(reading steiner|worldline|steins;?gate|phonewave|future gadget lab|gel-?nana|amadeus|hououin kyouma|el psy kongroo|mayuri|suzuha|faris|lukako|okabe rintaro|itaru "daru")\b/i;

function hashId(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function loadSavedEnabled() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    if (raw === '1' || raw === 'true') return true;
  } catch {}
  return true;
}

export const WING1_STEINS_GATE = {
  room: { id: 'architect', label: 'FUTURE GADGET LAB', accent: '#ff944d', x: 1, y: 3, w: 12, h: 7, floor: 'sg_lab' },
  desks: [
    { id: 'lead-0', role: 'lead',     room: 'architect', x: 1, y: 7, chair: { x: 2,  y: 9 }, facing: 'up', deskType: 'kurisu_desk' },
    { id: 'daru-0', role: 'lab_daru', room: 'architect', x: 9, y: 7, chair: { x: 10, y: 9 }, facing: 'up', deskType: 'daru_desk' },
  ],
  furniture: [
    { type: 'lab_cupboard',     x: 1,  y: 1, w: 1, h: 2, solid: false, wallMounted: true },
    { type: 'lab_wall_fan',     x: 2,  y: 1, w: 1, h: 1, solid: false, wallMounted: true },
    { type: 'lab_whiteboard',   x: 6,  y: 1, w: 3, h: 2, solid: false, wallMounted: true },
    { type: 'lab_steel_door',   x: 9,  y: 1, w: 2, h: 2, solid: false, wallMounted: true },
    { type: 'lab_shelf',        x: 1,  y: 3, w: 4, h: 2, solid: true },
    { type: 'lab_vacuum',       x: 1,  y: 5, w: 1, h: 1, solid: true },
    { type: 'phonewave_bench',  x: 4,  y: 7, w: 3, h: 2, solid: true },
    { type: 'lab_crt_fridge',   x: 5,  y: 3, w: 1, h: 2, solid: true },
    { type: 'lab_boxes',        x: 5,  y: 5, w: 1, h: 1, solid: true },
    { type: 'lab_sofa',         x: 6,  y: 3, w: 3, h: 2, solid: false },
    { type: 'lab_coffee_table', x: 6,  y: 5, w: 3, h: 1, solid: true },
    { type: 'lab_kitchenette',  x: 11, y: 3, w: 2, h: 2, solid: true },
    { type: 'lab_bath_curtain', x: 12, y: 5, w: 1, h: 3, solid: false },
  ],
  architectSpots: [
    { x: 4, y: 6, facing: 'down', activity: 'phonewave' },
    { x: 5, y: 6, facing: 'down', activity: 'phonewave' },
    { x: 7, y: 6, facing: 'up',   activity: 'whiteboard' },
    { x: 8, y: 6, facing: 'up',   activity: 'whiteboard' },
  ],
  labSofaSpots: [
    { x: 7, y: 4, facing: 'down', activity: 'sofa' },
    { x: 8, y: 4, facing: 'down', activity: 'sofa' },
  ],
  okabeSpots: [
    { x: 4,  y: 6, facing: 'down', activity: 'phonewave',  detail: 'Testing PhoneWave (temp)' },
    { x: 7,  y: 6, facing: 'up',   activity: 'whiteboard', detail: 'Mapping α worldline' },
    { x: 10, y: 5, facing: 'up',   activity: 'window',     detail: 'El Psy Kongroo...' },
    { x: 7,  y: 4, facing: 'down', activity: 'sofa',       detail: 'Dr Pepper break' },
    { x: 6,  y: 6, facing: 'up',   activity: 'divergence', detail: 'Checking Divergence Meter' },
    { x: 3,  y: 5, facing: 'up',   activity: 'shelf',      detail: 'Inspecting Future Gadgets' },
  ],
  daruSpots: [
    { x: 10, y: 9, facing: 'up',   activity: 'hack',       detail: 'Hacking SERN (X68000)' },
    { x: 5,  y: 9, facing: 'up',   activity: 'phonewave',  detail: 'Wiring IBN 5100' },
    { x: 4,  y: 5, facing: 'up',   activity: 'shelf',      detail: 'Grabbing spare parts' },
  ],
  interactiveProps: [
    { type: 'lab_coffee_table', x: 6,  y: 5, w: 3, h: 1, accent: '#ff9c42' },
    { type: 'phonewave_bench',  x: 4,  y: 7, w: 3, h: 2, accent: '#64e38c' },
    { type: 'lab_crt_fridge',   x: 5,  y: 3, w: 1, h: 2, accent: '#5ce1e6' },
    { type: 'lab_whiteboard',   x: 6,  y: 1, w: 3, h: 2, accent: '#ffbd59' },
    { type: 'lab_shelf',        x: 1,  y: 3, w: 4, h: 2, accent: '#c89bff' },
  ],
};

export const WING1_NORMAL_OFFICE = {
  room: { id: 'architect', label: 'ARCHITECT SUITE', accent: '#ffbd59', x: 1, y: 3, w: 12, h: 7, floor: 'walnut' },
  desks: [
    { id: 'lead-0', role: 'lead', room: 'architect', x: 2, y: 6, chair: { x: 3, y: 8 }, facing: 'up', deskType: 'exec_desk' },
    { id: 'lead-1', role: 'lead', room: 'architect', x: 7, y: 6, chair: { x: 8, y: 8 }, facing: 'up', deskType: 'blueprint_table' },
  ],
  furniture: [
    { type: 'whiteboard', x: 5,  y: 1, w: 5, h: 2, solid: false, wallMounted: true },
    { type: 'plant',      x: 1,  y: 3, w: 1, h: 2, solid: true },
    { type: 'sofa',       x: 2,  y: 3, w: 3, h: 2, solid: false },
    { type: 'bookshelf',  x: 11, y: 3, w: 2, h: 2, solid: true },
    { type: 'plant',      x: 11, y: 8, w: 1, h: 2, solid: true },
  ],
  architectSpots: [
    { x: 6, y: 3, facing: 'up',   activity: 'whiteboard' },
    { x: 8, y: 3, facing: 'up',   activity: 'whiteboard' },
    { x: 7, y: 5, facing: 'down', activity: 'blueprint' },
    { x: 9, y: 5, facing: 'down', activity: 'blueprint' },
  ],
  labSofaSpots: [
    { x: 2, y: 4, facing: 'down', activity: 'sofa' },
    { x: 3, y: 4, facing: 'down', activity: 'sofa' },
  ],
  okabeSpots: [],
  daruSpots: [],
  interactiveProps: [],
};

class SteinsGatePlugin {
  constructor() {
    this.id = 'steins-gate';
    this.name = 'Steins;Gate Lab';
    this.enabled = loadSavedEnabled();
    this.listeners = new Set();
  }

  isEnabled() {
    return this.enabled;
  }

  setEnabled(next) {
    const val = Boolean(next);
    if (this.enabled === val) return false;
    this.enabled = val;
    try {
      localStorage.setItem(STORAGE_KEY, val ? '1' : '0');
    } catch {}
    for (const cb of this.listeners) {
      try { cb(val); } catch {}
    }
    return true;
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  onChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  getWing1Config() {
    return this.enabled ? WING1_STEINS_GATE : WING1_NORMAL_OFFICE;
  }

  getInteractiveProps() {
    return this.enabled ? WING1_STEINS_GATE.interactiveProps : [];
  }

  getNormalLeadName(provider) {
    return NORMAL_LEAD_NAME_BY_PROVIDER[provider] || NORMAL_LEAD_NAME_BY_PROVIDER.claude;
  }

  isSteinsGateResident(agent) {
    if (!agent) return false;
    if (agent.id === 'resident-femme' || agent.role === 'bar_femme' || agent.avatarIndex === 12) return false;
    return Boolean(
      SG_RESIDENT_IDS.has(agent.id)
      || SG_ROLES.has(agent.role)
      || agent.isVisitor
      || (agent.isResident && (agent.avatarIndex === 0 || (agent.avatarIndex >= 6 && agent.avatarIndex <= 11)))
    );
  }

  filterSnapshot(raw, activeProvider) {
    const allAgents = raw?.agents || [];
    const matching = allAgents
      .filter((a) => a.isDemo || a.isResident || (a.provider || 'claude') === activeProvider);

    if (!this.enabled) {
      // Normal Office mode: strip Steins;Gate residents/visitors and replace Kurisu lead naming
      const normalLeadName = this.getNormalLeadName(activeProvider);
      const filteredAgents = matching
        .filter((a) => !this.isSteinsGateResident(a))
        .map((a) => {
          if (a.name === 'Makise Kurisu') {
            return { ...a, name: normalLeadName };
          }
          return a;
        });

      filteredAgents.sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0));

      const visibleIds = new Set(filteredAgents.map((a) => a.id));
      const filteredLogs = (raw?.activityLog || [])
        .filter((l) => {
          if (SG_RESIDENT_IDS.has(l.agentId)) return false;
          if (SG_LOG_RE.test(l.detail || '') || SG_LOG_RE.test(l.agentName || '')) return false;
          return visibleIds.has(l.agentId) || l.provider === 'demo' || (l.provider || 'claude') === activeProvider;
        })
        .map((l) => (l.agentName === 'Makise Kurisu' ? { ...l, agentName: normalLeadName } : l));

      return {
        ...raw,
        worldline: 'sg',
        worldlineReason: '',
        agents: filteredAgents,
        activityLog: filteredLogs,
      };
    }

    // Steins;Gate plugin ON: Future Gadget Lab residents (Kurisu, Okabe, Daru)
    const activeLead = matching.find((a) => !a.isResident && (a.avatarIndex === 0 || a.role === 'lead'));

    const filteredAgents = matching
      .filter((a) => a.id !== 'resident-kurisu' || !activeLead)
      .map((a) => {
        if (activeLead && a.id === activeLead.id) {
          const name = LEGACY_LEAD_NAMES.has(a.name) ? 'Makise Kurisu' : (a.name || 'Makise Kurisu');
          return { ...a, name, avatarIndex: 0 };
        }
        if (!a.isResident && a.avatarIndex === 0) {
          return { ...a, avatarIndex: 1 + (hashId(a.id) % 5) };
        }
        return a;
      });

    const hasKurisu = filteredAgents.some((a) => a.avatarIndex === 0 || a.id === 'resident-kurisu');
    if (!hasKurisu) {
      filteredAgents.unshift({
        id: 'resident-kurisu',
        sessionId: 'resident-kurisu',
        parentId: null,
        name: 'Makise Kurisu',
        role: 'lead',
        provider: 'all',
        project: 'future-gadget-lab',
        model: '',
        status: 'idle',
        tool: '',
        detail: 'Ready in Future Gadget Lab',
        avatarIndex: 0,
        deskSlot: null,
        startedAt: 0,
        lastActiveAt: raw?.now || Date.now(),
        history: [],
        isDemo: false,
        isResident: true,
        source: 'resident',
      });
    }
    if (!filteredAgents.some((a) => a.id === 'resident-okabe' || a.avatarIndex === 6)) {
      filteredAgents.push({
        id: 'resident-okabe',
        sessionId: 'resident-okabe',
        parentId: null,
        name: 'Okabe Rintaro',
        role: 'lab_okabe',
        provider: 'all',
        project: 'future-gadget-lab',
        model: '',
        status: 'reading',
        tool: 'PhoneWave',
        detail: 'El Psy Kongroo...',
        avatarIndex: 6,
        deskSlot: null,
        startedAt: 1,
        lastActiveAt: raw?.now || Date.now(),
        history: [],
        isDemo: false,
        isResident: true,
        source: 'resident',
      });
    }
    if (!filteredAgents.some((a) => a.id === 'resident-daru' || a.avatarIndex === 7)) {
      filteredAgents.push({
        id: 'resident-daru',
        sessionId: 'resident-daru',
        parentId: null,
        name: 'Itaru "Daru" Hashida',
        role: 'lab_daru',
        provider: 'all',
        project: 'future-gadget-lab',
        model: '',
        status: 'coding',
        tool: 'X68000',
        detail: 'Hacking SERN (X68000)',
        avatarIndex: 7,
        deskSlot: null,
        startedAt: 2,
        lastActiveAt: raw?.now || Date.now(),
        history: [],
        isDemo: false,
        isResident: true,
        source: 'resident',
      });
    }

    filteredAgents.sort((a, b) => {
      const rank = (x) => {
        if (x.avatarIndex === 0 || x.id === 'resident-kurisu') return 0;
        if (!x.isResident) return 1;
        if (x.avatarIndex === 6 || x.id === 'resident-okabe') return 2;
        if (x.avatarIndex === 7 || x.id === 'resident-daru') return 3;
        return 4;
      };
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      return (a.startedAt || 0) - (b.startedAt || 0);
    });

    const visibleIds = new Set(filteredAgents.map((a) => a.id));
    const filteredLogs = (raw?.activityLog || [])
      .filter((l) => visibleIds.has(l.agentId) || l.provider === 'demo' || (l.provider || 'claude') === activeProvider)
      .map((l) => (activeLead && l.agentId === activeLead.id && LEGACY_LEAD_NAMES.has(l.agentName)
        ? { ...l, agentName: 'Makise Kurisu' }
        : l));

    return {
      ...raw,
      agents: filteredAgents,
      activityLog: filteredLogs,
    };
  }
}

export const steinsGatePlugin = new SteinsGatePlugin();
