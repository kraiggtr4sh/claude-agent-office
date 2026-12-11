// Cozy Indie Studio Agent-to-Agent & Agent-Cat Social Interaction Engine
// Drives passing hallway waves, over-the-shoulder desk pair reviews, coffee lounge banter,
// whiteboard huddles, celebrations, flying message packets, and office cat petting.
// Zero Unicode emojis — all visual icons are rendered as crisp pixel art in renderer.js.

import { TILE, ZONES, isWalkable } from './office-map.js';

const HALLWAY_GREETINGS = ['HEY!', 'YO!', 'SUP!', 'GL!', 'NICE!', 'HI!'];
const CHEER_LINES = ['NICE!', 'SHIP IT!', 'GG!', 'CLEAN!', 'WOO!', 'SOLID!'];

const LOUNGE_DIALOGUES = [
  ['Fresh espresso?', 'Best roast yet', 'Back to shipping'],
  ['Saw the crayfish?', 'Tank looks cozy', 'Feed them later!'],
  ['Tests all green?', 'Zero warnings!', 'Love to hear it'],
  ['Refactor done?', 'Cut 300 lines!', 'So clean!'],
  ['Arcade rematch?', 'You are on!', 'After this PR'],
  ['Dark mode hits', 'Cozy studio vibe', 'Best desk setup'],
  ['Good sprint!', 'Feels smooth', 'Coffee refill?'],
  ['Spotted the cat?', 'Napping on rug', 'Pure studio life'],
];

const DESK_REVIEW_DIALOGUES = {
  coding: [
    ['Got a sec?', 'Check this diff', 'Clean! LGTM'],
    ['Pair on this?', 'Sure, pull up!', 'Nice pattern!'],
    ['Edge case fixed?', 'Just patched it', 'Looks solid!'],
  ],
  terminal: [
    ['Build green?', 'Deploying now', 'Ship it!'],
    ['Logs clean?', 'All checks pass', 'Sweet!'],
  ],
  reading: [
    ['Find the clue?', 'Right in server', 'Good catch!'],
    ['Tracing hooks?', 'Found the path', 'Makes sense!'],
  ],
  planning: [
    ['New roadmap?', 'Sketching v2', 'Love the plan'],
    ['Scope locked?', 'Ready to build', 'Lets roll!'],
  ],
  error: [
    ['Need a pair?', 'Tricky bug here', 'Try checking null'],
    ['Saw the stack?', 'Narrowing down', 'We got this!'],
  ],
  default: [
    ['Quick sync?', 'Almost wrapped', 'Nice pace!'],
    ['How is it going?', 'Making progress', 'Ping if stuck!'],
  ],
};

const HUDDLE_DIALOGUES = [
  ['Quick standup!', 'API is ready', 'UI wired up!'],
  ['Syncing plan...', 'Picking up task', 'On it now!'],
  ['Release check?', 'Tests are green', 'Ready to ship!'],
  ['Design review', 'Feels super cozy', 'Ship tonight!'],
];

const LAB_DIALOGUES = [
  ['Christina! PhoneWave!', 'Stop calling me that!', 'Check the gel-nana!'],
  ['SERN firewall open!', 'Nice hack, Daru!', 'El Psy Kongroo!'],
  ['1.048596% stable?', 'Reading looks steady', 'Keep logging it'],
  ['Dr Pepper refill?', 'Only for intellectuals', 'Leave me one too'],
  ['IBN 5100 connected?', 'Wired to X68000!', 'Running decode now'],
  ['Time-leap spec?', 'Check the whiteboard', 'Almost calibrated!'],
  ['The Organization!', 'You are muttering again', 'Fwahaha! Watch closely!'],
  ['@channel meme?', 'I am NOT a @channeler!', 'Sure, Assistant~'],
  ['Microwave timer?', '120 seconds, reverse!', 'Watch the banana!'],
  ['Found Metal Upa?', 'Gleaming on the shelf!', 'Worth 10,000 yen!'],
];

const LAB_ZERO_DIALOGUES = [
  ['Amadeus... quota is zero.', 'You look tired, Okabe.', 'I am fine... really.'],
  ['1.130205%... still snowing.', 'Okarin, take a breather.', 'Hououin Kyouma is gone.'],
  ['Patching fallback rig...', 'Thanks, Daru.', 'We will reach Steins Gate.'],
  ['[Kurisu]: Still awake?', 'Waiting for quota reset.', 'Get some rest, Okabe.'],
  ['PhoneWave is unplugged.', 'Best to leave it dark.', 'For now, yeah...'],
  ['Operation Skuld notes?', 'On the whiteboard.', 'One day we shift back.'],
  ['Dr Pepper is cold...', 'Want a warm coffee?', 'No... just snow today.'],
  ['SERN logs are quiet.', 'Even the β line sleeps.', 'Stay sharp, Daru.'],
  ['[Kurisu]: Talk to me?', 'Just checking the meter.', '1.130205% holds steady.'],
  ['Quota will return soon.', 'Until then, we wait.', 'Hang in there, Okarin.'],
];

const LAB_HUDDLE_DIALOGUES = [
  ['Round Table open!', 'Agenda: PhoneWave!', 'IBN 5100 is ready!'],
  ['Operation Skuld!', 'Stop naming things!', 'Daru, log the data!'],
  ['D-Mail test #42!', 'Verify Kerr math!', 'Powering X68000!'],
];

const LAB_ZERO_HUDDLE_DIALOGUES = [
  ['Beta line briefing...', 'Patching Amadeus...', 'Hold until quota resets.'],
  ['1.130205% status?', '[Kurisu]: Online.', 'Building time machine...'],
  ['Do not give up, Okarin.', 'I know, Daru...', '[Kurisu]: We are here.'],
];

const LAB_CHAT_PAIRS = [
  { a: { x: 7, y: 4, facing: 'right', seated: true },  b: { x: 8, y: 4, facing: 'left', seated: true },  kind: 'chat' },
  { a: { x: 4, y: 6, facing: 'right', seated: false }, b: { x: 5, y: 6, facing: 'left', seated: false }, kind: 'sync' },
  { a: { x: 7, y: 6, facing: 'right', seated: false }, b: { x: 8, y: 6, facing: 'left', seated: false }, kind: 'sync' },
];

function isBarResident(ent) {
  return Boolean(ent && (
    ent.id === 'resident-femme'
    || ent.role === 'bar_femme'
    || ent.avatarIndex === 12
  ));
}

function isLabMember(ent, steinsGateEnabled = true) {
  if (!steinsGateEnabled) return false;
  if (isBarResident(ent)) return false;
  return Boolean(ent && (
    ent.avatarIndex === 0
    || ent.avatarIndex === 6
    || ent.avatarIndex === 7
    || (ent.avatarIndex >= 8 && ent.avatarIndex <= 11)
    || ent.isVisitor
    || ent.role === 'lead'
    || ent.role === 'lab_okabe'
    || ent.role === 'lab_daru'
  ));
}

// Cozy lounge face-to-face pairs (all verified walkable tiles in Coffee Lounge)
const LOUNGE_CHAT_PAIRS = [
  { a: { x: 24, y: 15, facing: 'right', seated: false }, b: { x: 26, y: 15, facing: 'left', seated: false }, kind: 'coffee' },
  { a: { x: 24, y: 17, facing: 'right', seated: true },  b: { x: 26, y: 17, facing: 'left', seated: true },  kind: 'chat' },
  { a: { x: 27, y: 18, facing: 'right', seated: false }, b: { x: 29, y: 18, facing: 'left', seated: false }, kind: 'chat' },
  { a: { x: 23, y: 15, facing: 'right', seated: false }, b: { x: 25, y: 15, facing: 'left', seated: false }, kind: 'coffee' },
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pairKey(aId, bId) {
  return aId < bId ? `${aId}|${bId}` : `${bId}|${aId}`;
}

export function faceToward(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
}

function findAdjacentTile(tx, ty, occupiedTiles) {
  // Prefer standing right beside the desk chair (left/right first, then slightly behind)
  const candidates = [
    { x: tx + 1, y: ty },
    { x: tx - 1, y: ty },
    { x: tx, y: ty + 1 },
    { x: tx + 1, y: ty + 1 },
    { x: tx - 1, y: ty + 1 },
  ];
  for (const c of candidates) {
    if (!isWalkable(c.x, c.y)) continue;
    if (occupiedTiles.has(`${c.x},${c.y}`)) continue;
    return c;
  }
  return null;
}

export class InteractionDirector {
  constructor({ renderer, sfx, setEntityTarget, chooseTargetForAgent, onChatEvent = null }) {
    this.renderer = renderer;
    this.sfx = sfx;
    this.setEntityTarget = setEntityTarget;
    this.chooseTargetForAgent = chooseTargetForAgent;
    this.onChatEvent = onChatEvent;

    this.active = new Map();       // interactionId -> interaction record
    this.entToInteraction = new Map(); // entityId -> interactionId
    this.pairCooldowns = new Map();    // pairKey -> expireTimeSec
    this.catCooldowns = new Map();     // entityId -> expireTimeSec
    this.seenServerCollabs = new Set();

    this.nextId = 1;
    this.directorTimer = 2.5;
    this.lastT = 0;
    this.worldline = 'sg';
    this.steinsGateEnabled = true;
  }

  setWorldline(wl) {
    this.worldline = wl === 'sg0' ? 'sg0' : 'sg';
  }

  setSteinsGateEnabled(enabled) {
    this.steinsGateEnabled = Boolean(enabled);
  }

  emitChat(payload) {
    if (this.onChatEvent) this.onChatEvent(payload);
  }

  isBusyInSocial(entId) {
    return this.entToInteraction.has(entId);
  }

  getActiveLinks(entities) {
    const links = [];
    for (const inter of this.active.values()) {
      if (inter.phase !== 'talking') continue;
      const members = inter.members.map((id) => entities.get(id)).filter(Boolean);
      if (members.length < 2) continue;
      for (let i = 0; i < members.length - 1; i++) {
        links.push({
          a: members[i],
          b: members[i + 1],
          type: inter.type,
          emote: inter.emote,
        });
      }
    }
    return links;
  }

  // Triggered when a new agent joins with a parentId, or an agent finishes a task
  onAgentJoined(ent, entities, t) {
    if (ent.parentId && entities.has(ent.parentId)) {
      const parent = entities.get(ent.parentId);
      this.renderer.spawnPacket(parent, ent, 'handoff', 'TASK');
      parent.waveUntil = t + 1.2;
      this.emitChat({
        kind: 'message',
        agent: parent,
        mention: ent.name,
        text: `Welcome in! Assigning you: ${ent.detail || 'new task'}.`,
        tag: 'HANDOFF',
      });
    } else {
      this.emitChat({
        kind: 'system',
        text: `${ent.name} clocked into the studio.`,
      });
    }
  }

  onAgentStatusChanged(ent, prevStatus, entities, t, playAudio) {
    // If the agent is leaving or needs urgent permission, end any ongoing social chat
    if (ent.status === 'leaving' || ent.status === 'permission') {
      this.endInteractionFor(ent.id, entities);
      return;
    }

    // Celebrate completions! Nearby teammates wave and cheer; subagent sends result packet to parent.
    if (ent.status === 'done' && prevStatus !== 'done') {
      if (ent.parentId && entities.has(ent.parentId)) {
        const parent = entities.get(ent.parentId);
        this.renderer.spawnPacket(ent, parent, 'done', 'DONE');
      }
      let cheered = 0;
      for (const peer of entities.values()) {
        if (peer.id === ent.id || peer.status === 'leaving') continue;
        const dist = Math.hypot(peer.x - ent.x, peer.y - ent.y);
        if (dist < 115 && cheered < 2) {
          peer.waveUntil = t + 1.5;
          if (!peer.walking && !peer.seated) {
            peer.facing = faceToward(peer, ent);
          }
          const cheer = pick(CHEER_LINES);
          this.renderer.spawnParticle(peer.x, peer.y - 28, cheer, '#64e38c', 'spark');
          if (cheered === 0) {
            this.emitChat({
              kind: 'message',
              agent: peer,
              mention: ent.name,
              text: `${cheer} Great wrap on "${ent.detail || 'that task'}".`,
              tag: 'SHIP',
            });
          }
          cheered++;
        }
      }
    }

    // If an agent just switched to 'meeting', gently invite another meeting/idle agent for a huddle
    if (ent.status === 'meeting' && prevStatus !== 'meeting' && !isBarResident(ent)) {
      const others = [...entities.values()].filter(
        (p) => p.id !== ent.id && !isBarResident(p) && !this.isBusyInSocial(p.id) && (p.status === 'meeting' || p.status === 'planning')
      );
      if (others.length > 0 && !this.isBusyInSocial(ent.id)) {
        this.startHuddle([ent, others[0]], entities, t, playAudio);
      }
    }
  }

  // Process explicit collaborative events coming from server.mjs (both live hooks & demo director)
  handleServerCollabs(collabs, entities, t, playAudio) {
    if (!Array.isArray(collabs) || collabs.length === 0) return;
    for (const c of collabs) {
      if (!c || !c.id || this.seenServerCollabs.has(c.id)) continue;
      this.seenServerCollabs.add(c.id);
      if (this.seenServerCollabs.size > 80) {
        const first = this.seenServerCollabs.values().next().value;
        this.seenServerCollabs.delete(first);
      }

      const from = entities.get(c.fromId);
      const to = entities.get(c.toId);
      if (!from || !to || from.id === to.id) continue;

      this.renderer.spawnPacket(from, to, c.type || 'handoff', c.label || 'SYNC');
      if (playAudio) this.sfx.softClick();

      const tag = c.type === 'review' ? 'PAIR' : c.type === 'huddle' ? 'HUDDLE' : c.type === 'done' ? 'SHIP' : 'HANDOFF';
      this.emitChat({
        kind: 'message',
        agent: from,
        mention: to.name,
        text: c.note || `Sent ${c.label || 'update'} over to your desk.`,
        tag,
      });

      if (c.type === 'review' && !this.isBusyInSocial(from.id) && !this.isBusyInSocial(to.id)) {
        this.startDeskVisit(from, to, entities, t, playAudio);
      } else if (c.type === 'huddle' && !this.isBusyInSocial(from.id) && !this.isBusyInSocial(to.id)) {
        this.startHuddle([from, to], entities, t, playAudio);
      } else {
        // Brief acknowledgement wave & bubble
        from.waveUntil = t + 0.9;
        to.waveUntil = t + 1.1;
        if (c.note) {
          this.setTempBubble(from, c.note, 'sync', t + 2.6);
        }
      }
    }
  }

  // User-triggered interactions from Inspector buttons
  triggerManualPair(targetId, entities, t, playAudio) {
    const target = entities.get(targetId);
    if (!target) return false;
    const targetIsBar = isBarResident(target);
    const candidates = [...entities.values()].filter(
      (e) => e.id !== targetId
        && e.status !== 'leaving'
        && !this.isBusyInSocial(e.id)
        && !isBarResident(e)
        && (!targetIsBar || !isLabMember(e, this.steinsGateEnabled))
    );
    if (candidates.length === 0) return false;

    // Prefer an idle/done teammate, otherwise closest available teammate
    candidates.sort((a, b) => {
      const aFree = (a.status === 'idle' || a.status === 'done') ? 0 : 1;
      const bFree = (b.status === 'idle' || b.status === 'done') ? 0 : 1;
      if (aFree !== bFree) return aFree - bFree;
      return Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y);
    });

    const visitor = candidates[0];
    this.endInteractionFor(target.id, entities);
    this.endInteractionFor(visitor.id, entities);
    const ok = this.startDeskVisit(visitor, target, entities, t, playAudio);
    if (ok) {
      this.renderer.spawnPacket(target, visitor, 'sync', 'PING');
      if (playAudio) this.sfx.bloop();
    }
    return ok;
  }

  triggerManualNote(fromId, entities, t, playAudio) {
    const from = entities.get(fromId);
    if (!from) return false;
    const peers = [...entities.values()].filter((e) => e.id !== fromId && e.status !== 'leaving');
    if (peers.length === 0) return false;
    const to = pick(peers);
    this.renderer.spawnPacket(from, to, 'note', 'NOTE');
    from.waveUntil = t + 1.0;
    to.waveUntil = t + 1.2;
    this.setTempBubble(from, `Pinged ${to.name.split(' ')[0]}!`, 'sync', t + 2.4);
    this.setTempBubble(to, 'Got it!', 'sync', t + 2.8);
    this.emitChat({
      kind: 'message',
      agent: from,
      mention: to.name,
      text: 'Quick ping — sent a note over to your desk!',
      tag: 'HANDOFF',
    });
    this.emitChat({ kind: 'typing', name: to.name, durationMs: 800 });
    setTimeout(() => {
      this.emitChat({
        kind: 'message',
        agent: to,
        mention: from.name,
        text: 'Got your note, looking at it right now!',
        tag: 'TEAM',
      });
    }, 850);
    if (playAudio) this.sfx.bloop();
    return true;
  }

  triggerTeamHuddle(entities, t, playAudio) {
    const eligible = [...entities.values()].filter(
      (e) => e.status !== 'leaving' && e.status !== 'permission' && !isBarResident(e)
    );
    if (eligible.length < 2) return false;
    // Clear existing interactions for up to 3 participants
    const group = eligible.slice(0, Math.min(3, eligible.length));
    for (const m of group) this.endInteractionFor(m.id, entities);
    const ok = this.startHuddle(group, entities, t, playAudio);
    if (ok && playAudio) this.sfx.chimeJoin();
    return ok;
  }

  setTempBubble(ent, text, style, until) {
    ent.socialBubble = { text, style, until };
  }

  endInteractionFor(entId, entities) {
    const interId = this.entToInteraction.get(entId);
    if (!interId) return;
    const inter = this.active.get(interId);
    if (!inter) {
      this.entToInteraction.delete(entId);
      return;
    }
    for (const memberId of inter.members) {
      this.entToInteraction.delete(memberId);
      const m = entities.get(memberId);
      if (m) {
        m.socialLock = false;
        if (m.socialBubble && m.socialBubble.interId === interId) {
          m.socialBubble = null;
        }
        // Return visitor / huddle participants gently to their normal assigned zone
        if (inter.restoreIds.has(memberId) && m.status !== 'leaving') {
          this.setEntityTarget(m, this.chooseTargetForAgent(m));
        } else if (m.assignedDesk && m.atDestination && !m.walking) {
          m.facing = 'up';
        }
      }
    }
    this.active.delete(interId);
  }

  startDeskVisit(visitor, host, entities, t, playAudio) {
    // Femme Soule never leaves Reflux Bar to visit desks outside the bar
    if (isBarResident(visitor)) return false;
    // Keep Future Gadget Lab residents (Kurisu, Okabe, Daru) inside the Future Gadget Lab
    // and prevent non-lab agents from intruding on Kurisu's exclusive lab workspace.
    if (isLabMember(visitor, this.steinsGateEnabled) !== isLabMember(host, this.steinsGateEnabled)) return false;

    const hostTx = Math.floor(host.x / TILE);
    const hostTy = Math.floor(host.y / TILE);
    const occupied = new Set();
    for (const e of entities.values()) {
      if (e.id === visitor.id) continue;
      occupied.add(`${Math.floor(e.x / TILE)},${Math.floor(e.y / TILE)}`);
    }

    // Lab pair reviews: the visitor pulls up the partner stool at the shared lab worktable
    // so both stay properly seated on chairs instead of standing behind them.
    let spot = null;
    if (isLabMember(host, this.steinsGateEnabled) && host.seated && host.assignedDesk) {
      const partnerId = host.assignedDesk === 'lead-0'
        ? 'daru-0'
        : host.assignedDesk === 'daru-0'
          ? 'lead-0'
          : null;
      const partnerDesk = partnerId && ZONES.desks.find((d) => d.id === partnerId);
      if (partnerDesk && !occupied.has(`${partnerDesk.chair.x},${partnerDesk.chair.y}`)) {
        spot = { x: partnerDesk.chair.x, y: partnerDesk.chair.y, seated: true };
      }
    }

    if (!spot) {
      const adjacent = findAdjacentTile(hostTx, hostTy, occupied);
      if (!adjacent) return false;
      spot = { x: adjacent.x, y: adjacent.y, seated: false };
    }

    const id = `inter-${this.nextId++}`;
    const pool = isLabMember(host, this.steinsGateEnabled)
      ? (this.worldline === 'sg0' ? LAB_ZERO_DIALOGUES : LAB_DIALOGUES)
      : (DESK_REVIEW_DIALOGUES[host.status] || DESK_REVIEW_DIALOGUES.default);
    const lines = pick(pool);

    const inter = {
      id,
      type: 'desk_visit',
      emote: 'sync',
      members: [visitor.id, host.id],
      visitorId: visitor.id,
      hostId: host.id,
      restoreIds: new Set([visitor.id]),
      phase: 'walking',
      startedAt: t,
      talkStartedAt: 0,
      beatIdx: -1,
      beatDuration: 2.3,
      lines,
      playAudio,
    };

    this.active.set(id, inter);
    this.entToInteraction.set(visitor.id, id);
    this.entToInteraction.set(host.id, id);
    this.pairCooldowns.set(pairKey(visitor.id, host.id), t + 24);

    visitor.socialLock = true;
    host.socialLock = true;
    this.setEntityTarget(visitor, {
      tx: spot.x,
      ty: spot.y,
      facing: faceToward({ x: (spot.x + 0.5) * TILE, y: (spot.y + 0.72) * TILE }, host),
      seated: spot.seated === true,
      zone: host.zone,
      deskId: null,
    });
    return true;
  }

  startLoungeChat(a, b, entities, t, playAudio) {
    // Keep Femme Soule inside Reflux Bar (never pulled to Cafe Lounge or Lab)
    if (isBarResident(a) || isBarResident(b)) return false;
    const aLab = isLabMember(a, this.steinsGateEnabled);
    const bLab = isLabMember(b, this.steinsGateEnabled);
    if (aLab !== bLab) return false;

    const bothLab = aLab && bLab;
    const pair = pick(bothLab ? LAB_CHAT_PAIRS : LOUNGE_CHAT_PAIRS);
    const id = `inter-${this.nextId++}`;
    const lines = pick(
      bothLab
        ? (this.worldline === 'sg0' ? LAB_ZERO_DIALOGUES : LAB_DIALOGUES)
        : LOUNGE_DIALOGUES,
    );
    const zone = bothLab ? 'architect' : 'lounge';

    const inter = {
      id,
      type: 'lounge_chat',
      emote: pair.kind,
      members: [a.id, b.id],
      restoreIds: new Set([a.id, b.id]),
      phase: 'walking',
      startedAt: t,
      talkStartedAt: 0,
      beatIdx: -1,
      beatDuration: 2.4,
      lines,
      playAudio,
    };

    this.active.set(id, inter);
    this.entToInteraction.set(a.id, id);
    this.entToInteraction.set(b.id, id);
    this.pairCooldowns.set(pairKey(a.id, b.id), t + 26);

    a.socialLock = true;
    b.socialLock = true;
    this.setEntityTarget(a, {
      tx: pair.a.x,
      ty: pair.a.y,
      facing: pair.a.facing,
      seated: pair.a.seated,
      zone,
      deskId: null,
    });
    this.setEntityTarget(b, {
      tx: pair.b.x,
      ty: pair.b.y,
      facing: pair.b.facing,
      seated: pair.b.seated,
      zone,
      deskId: null,
    });
    return true;
  }

  startHuddle(group, entities, t, playAudio) {
    if (group.length < 2) return false;
    if (group.some((g) => isBarResident(g))) return false;
    const allLab = group.every((g) => isLabMember(g, this.steinsGateEnabled));
    const spots = ZONES.architectSpots;
    const id = `inter-${this.nextId++}`;
    const lines = pick(
      allLab
        ? (this.worldline === 'sg0' ? LAB_ZERO_HUDDLE_DIALOGUES : LAB_HUDDLE_DIALOGUES)
        : HUDDLE_DIALOGUES,
    );

    const inter = {
      id,
      type: 'huddle',
      emote: 'spark',
      members: group.map((g) => g.id),
      restoreIds: new Set(group.map((g) => g.id)),
      phase: 'walking',
      startedAt: t,
      talkStartedAt: 0,
      beatIdx: -1,
      beatDuration: 2.3,
      lines,
      playAudio,
    };

    this.active.set(id, inter);
    group.forEach((m, i) => {
      this.entToInteraction.set(m.id, id);
      m.socialLock = true;
      const sp = spots[i % spots.length];
      this.setEntityTarget(m, {
        tx: sp.x,
        ty: sp.y,
        facing: sp.facing,
        seated: false,
        zone: 'architect',
        deskId: null,
      });
    });

    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        this.pairCooldowns.set(pairKey(group[i].id, group[j].id), t + 28);
      }
    }
    return true;
  }

  triggerLabRoundTable(entities, t, playAudio) {
    if (!this.steinsGateEnabled) return false;
    const labMembers = [...entities.values()].filter((e) => isLabMember(e, true) && e.status !== 'leaving');
    if (labMembers.length < 2) return false;
    for (const m of labMembers) this.endInteractionFor(m.id, entities);
    return this.startHuddle(labMembers.slice(0, 3), entities, t, playAudio);
  }

  triggerLabPropReaction(propType, entities, t, playAudio) {
    if (!this.steinsGateEnabled) return false;
    const list = [...entities.values()];
    const kurisu = list.find((e) => e.avatarIndex === 0 || e.id === 'resident-kurisu');
    const okabe = list.find((e) => e.avatarIndex === 6 || e.id === 'resident-okabe');
    const daru = list.find((e) => e.avatarIndex === 7 || e.id === 'resident-daru');
    const isZero = this.worldline === 'sg0';

    if (propType === 'phonewave_bench') {
      if (isZero) {
        if (okabe) {
          okabe.socialBubble = { text: 'It is unplugged on β...', style: 'chat', until: t + 3.0 };
          this.emitChat({ kind: 'message', agent: okabe, text: 'The PhoneWave stays off on 1.130205%. Not again.', tag: 'TEAM' });
        }
        if (kurisu) {
          setTimeout(() => {
            kurisu.socialBubble = { text: '[Amadeus]: Good call, Okabe.', style: 'sync', until: t + 4.8 };
            this.emitChat({ kind: 'message', agent: kurisu, mention: 'Okabe', text: '[Amadeus] Probably for the best on this worldline.', tag: 'TEAM' });
          }, 900);
        }
      } else {
        if (okabe) {
          okabe.socialBubble = { text: 'D-MAIL SENT! Fwahaha!', style: 'huddle', until: t + 3.0 };
          okabe.waveUntil = t + 1.0;
          this.emitChat({ kind: 'message', agent: okabe, mention: 'Makise', text: 'PhoneWave (Name Subject to Change) fired! Gel-nana confirmed!', tag: 'HANDOFF' });
        }
        if (kurisu) {
          setTimeout(() => {
            kurisu.socialBubble = { text: 'Another gel-nana?!', style: 'review', until: t + 5.0 };
            this.emitChat({ kind: 'message', agent: kurisu, mention: 'Okabe', text: 'You turned my bananas into green jelly again!', tag: 'PAIR' });
          }, 850);
        }
        if (daru && okabe) this.renderer.spawnPacket(daru, okabe, 'sync', 'D-MAIL');
      }
      return true;
    }

    if (propType === 'lab_crt_fridge') {
      const drinker = okabe || kurisu;
      if (drinker) {
        drinker.socialBubble = {
          text: isZero ? 'Warm Dr Pepper... sigh.' : 'Ah! Intellectual drink!',
          style: 'chat',
          until: t + 2.8,
        };
        this.emitChat({
          kind: 'message',
          agent: drinker,
          text: isZero
            ? 'Grabbed a Dr Pepper from the fridge. Even the Braun CRT only has winter news.'
            : 'Popped a fresh Dr Pepper from the lab fridge and flipped Mr. Braun\'s CRT channel!',
          tag: 'CAFE',
        });
      }
      if (playAudio) this.sfx.bloop();
      return true;
    }

    if (propType === 'lab_whiteboard') {
      return this.triggerLabRoundTable(entities, t, playAudio);
    }

    if (propType === 'lab_shelf') {
      const speaker = daru || okabe;
      if (speaker) {
        speaker.socialBubble = {
          text: isZero ? 'Spare lab coat...' : 'Shiny Metal Upa!',
          style: 'chat',
          until: t + 2.8,
        };
        this.emitChat({
          kind: 'message',
          agent: speaker,
          text: isZero
            ? 'Okabe hung his white lab coat on the rack... waiting for the Steins Gate worldline.'
            : 'Checked the Future Gadget shelf — Metal Upa is gleaming and Bit Particle Gun works!',
          tag: 'TEAM',
        });
      }
      if (playAudio) this.sfx.coin();
      return true;
    }
    return false;
  }

  // Main per-frame update called from tick()
  update(entities, cat, dt, t, playAudio) {
    this.lastT = t;
    const list = [...entities.values()];

    // Clean up expired temp bubbles & removed entities
    for (const ent of list) {
      if (ent.socialBubble && ent.socialBubble.until <= t) {
        ent.socialBubble = null;
      }
    }
    for (const [interId, inter] of [...this.active.entries()]) {
      if (inter.members.some((id) => !entities.has(id))) {
        for (const id of inter.members) this.entToInteraction.delete(id);
        this.active.delete(interId);
      }
    }

    // 1. Update ongoing scripted interactions (desk visits, lounge chats, huddles)
    for (const inter of [...this.active.values()]) {
      const members = inter.members.map((id) => entities.get(id)).filter(Boolean);
      if (members.length < 2) {
        this.endInteractionFor(inter.members[0], entities);
        continue;
      }

      if (inter.phase === 'walking') {
        const allArrived = members.every((m) => !m.walking && m.atDestination);
        // Timeout if pathfinding took too long (> 12s)
        if (t - inter.startedAt > 12) {
          this.endInteractionFor(inter.members[0], entities);
          continue;
        }
        if (allArrived) {
          inter.phase = 'talking';
          inter.talkStartedAt = t;
          // Turn participants toward each other!
          if (inter.type === 'desk_visit' || inter.type === 'lounge_chat') {
            members[0].facing = faceToward(members[0], members[1]);
            members[1].facing = faceToward(members[1], members[0]);
          } else if (inter.type === 'huddle') {
            members[0].facing = faceToward(members[0], members[1]);
            for (let i = 1; i < members.length; i++) {
              members[i].facing = faceToward(members[i], members[0]);
            }
          }
          if (inter.type === 'desk_visit') {
            this.renderer.spawnPacket(members[0], members[1], 'review', 'PAIR');
          } else if (inter.type === 'huddle') {
            this.renderer.spawnPacket(members[0], members[1], 'huddle', 'SYNC');
          }
        }
      } else if (inter.phase === 'talking') {
        const elapsed = t - inter.talkStartedAt;
        const beat = Math.floor(elapsed / inter.beatDuration);
        if (beat >= inter.lines.length) {
          // Closing flourish!
          const a = members[0];
          const b = members[1];
          if (inter.type === 'desk_visit') {
            this.renderer.spawnPacket(b, a, 'done', 'LGTM');
            this.renderer.spawnParticle((a.x + b.x) / 2, Math.min(a.y, b.y) - 26, 'LGTM!', '#64e38c', 'spark');
          } else if (inter.type === 'lounge_chat') {
            this.renderer.spawnParticle((a.x + b.x) / 2, Math.min(a.y, b.y) - 26, '', '#ff8fa3', 'heart');
          } else if (inter.type === 'huddle') {
            for (let i = 1; i < members.length; i++) {
              this.renderer.spawnPacket(members[0], members[i], 'handoff', 'GO!');
            }
            this.renderer.spawnParticle(members[0].x, members[0].y - 28, 'SYNCED!', '#c89bff', 'spark');
          }
          if (inter.playAudio && playAudio) this.sfx.softClick();
          this.endInteractionFor(inter.members[0], entities);
          continue;
        }

        if (beat !== inter.beatIdx) {
          inter.beatIdx = beat;
          // Alternate who speaks so bubbles NEVER stack on top of each other
          const speaker = members[beat % members.length];
          const listener = members[(beat + 1) % members.length];
          for (const m of members) {
            if (m.socialBubble && m.socialBubble.interId === inter.id) m.socialBubble = null;
          }
          const style = inter.type === 'desk_visit'
            ? 'review'
            : inter.type === 'lounge_chat'
              ? 'chat'
              : 'huddle';
          speaker.socialBubble = {
            text: inter.lines[beat],
            style,
            until: t + inter.beatDuration - 0.12,
            interId: inter.id,
          };
          const chatTag = inter.type === 'desk_visit' ? 'PAIR' : inter.type === 'lounge_chat' ? 'CAFE' : 'HUDDLE';
          this.emitChat({
            kind: 'message',
            agent: speaker,
            mention: beat === 0 ? listener.name : '',
            text: inter.lines[beat],
            tag: chatTag,
          });
          if (beat + 1 < inter.lines.length) {
            const nextSpeaker = members[(beat + 1) % members.length];
            this.emitChat({ kind: 'typing', name: nextSpeaker.name, durationMs: Math.round(inter.beatDuration * 800) });
          }
          // Keep faces oriented during conversation
          speaker.facing = faceToward(speaker, listener);
          if (!listener.seated || inter.type === 'lounge_chat') {
            listener.facing = faceToward(listener, speaker);
          }
          if (beat === 0) {
            speaker.waveUntil = t + 0.65;
          }
        }
      }
    }

    // 2. Hallway Passing Waves (organic micro-interactions when walking past teammates)
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.status === 'leaving' || this.isBusyInSocial(a.id)) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.status === 'leaving' || this.isBusyInSocial(b.id)) continue;
        if (!a.walking && !b.walking) continue;

        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist > 28) continue;

        const pk = pairKey(a.id, b.id);
        if ((this.pairCooldowns.get(pk) || 0) > t) continue;

        this.pairCooldowns.set(pk, t + 14);
        a.waveUntil = t + 0.9;
        b.waveUntil = t + 0.9;
        const greet = pick(HALLWAY_GREETINGS);
        this.renderer.spawnParticle((a.x + b.x) / 2, Math.min(a.y, b.y) - 26, greet, '#ffcf70', 'spark');
      }
    }

    // 3. Office Cat Petting (when an idle/done agent stands near the lounge cat)
    if (cat) {
      for (const ent of list) {
        if (ent.walking || ent.status === 'leaving' || this.isBusyInSocial(ent.id)) continue;
        if (ent.zone !== 'lounge') continue;
        const dist = Math.hypot(ent.x - cat.x, ent.y - cat.y);
        if (dist > 34) continue;
        if ((this.catCooldowns.get(ent.id) || 0) > t) continue;

        this.catCooldowns.set(ent.id, t + 18);
        ent.facing = faceToward(ent, cat);
        ent.waveUntil = t + 1.0;
        cat.purrUntil = t + 3.2;
        cat.state = 'sleep';
        cat.timer = Math.max(cat.timer, 5);
        this.renderer.spawnParticle(cat.x, cat.y - 16, 'PURR', '#ff9db2', 'heart');
        this.setTempBubble(ent, 'Good kitty!', 'chat', t + 2.1);
        this.emitChat({
          kind: 'message',
          agent: ent,
          text: 'Stopped by the lounge rug to pet the studio cat — purring nonstop.',
          tag: 'CAT',
        });
        if (playAudio) this.sfx.softClick();
        break;
      }
    }

    // 4. Autonomous Social Director (periodically sparks cozy lounge chats, desk visits, or huddles)
    this.directorTimer -= dt;
    if (this.directorTimer <= 0 && list.length >= 2 && this.active.size < 2) {
      this.directorTimer = 4.5 + Math.random() * 4.5;
      this.pickAmbientInteraction(list, entities, t, playAudio);
    }
  }

  pickAmbientInteraction(list, entities, t, playAudio) {
    const free = list.filter((e) => !e.isVisitor && !this.isBusyInSocial(e.id) && e.status !== 'leaving' && e.status !== 'permission');
    if (free.length < 2) return;

    // Priority A: 2+ idle/done agents in lounge -> cozy coffee lounge chat!
    const loungeIdle = free.filter((e) => !isBarResident(e) && (e.status === 'idle' || e.status === 'done') && !e.walking);
    if (loungeIdle.length >= 2 && Math.random() < 0.65) {
      const a = loungeIdle[0];
      const b = loungeIdle.find((x) => x.id !== a.id && (this.pairCooldowns.get(pairKey(a.id, x.id)) || 0) <= t);
      if (b) {
        this.startLoungeChat(a, b, entities, t, playAudio);
        return;
      }
    }

    // Priority B: Desk Visit (an idle/done/thinking/meeting agent visits a seated worker's desk to pair!)
    const seatedHosts = free.filter(
      (e) => e.atDestination && !e.walking && e.seated && ['coding', 'terminal', 'reading', 'planning', 'error'].includes(e.status)
    );
    const visitors = free.filter(
      (e) => !isBarResident(e) && ['idle', 'done', 'thinking', 'meeting', 'planning'].includes(e.status) && !e.walking
    );

    if (seatedHosts.length > 0 && visitors.length > 0 && Math.random() < 0.72) {
      const host = pick(seatedHosts);
      const visitor = visitors.find(
        (v) => v.id !== host.id && (this.pairCooldowns.get(pairKey(v.id, host.id)) || 0) <= t
      );
      if (visitor) {
        if (this.startDeskVisit(visitor, host, entities, t, playAudio)) return;
      }
    }

    // Priority C: Quick whiteboard huddle if 2+ non-coding agents are free or someone is in meeting/planning
    const planners = free.filter((e) => !isBarResident(e) && ['meeting', 'planning', 'idle', 'done', 'thinking'].includes(e.status));
    if (planners.length >= 2 && Math.random() < 0.45) {
      const a = planners[0];
      const b = planners.find((x) => x.id !== a.id && (this.pairCooldowns.get(pairKey(a.id, x.id)) || 0) <= t);
      if (b) {
        this.startHuddle([a, b], entities, t, playAudio);
        return;
      }
    }

    // Priority D: Ambient cross-desk message packet between two working teammates!
    const a = pick(free);
    const b = free.find((x) => x.id !== a.id && (this.pairCooldowns.get(pairKey(a.id, x.id)) || 0) <= t);
    if (b) {
      this.pairCooldowns.set(pairKey(a.id, b.id), t + 14);
      const label = a.role === 'reviewer' ? 'DIFF' : a.role === 'devops' ? 'BUILD' : a.role === 'explore' ? 'FIND' : 'SYNC';
      this.renderer.spawnPacket(a, b, 'handoff', label);
    }
  }
}
