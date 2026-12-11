// C:\Users\lamng\claude-agent-office\public\lab-visitors.js
// JavaScript (ESM) / lab-visitors.js / Browser / claude-agent-office
// Special Lab Visitor Event System — Mayuri Shiina (002), Suzuha Amane (008),
// Faris NyanNyan (007), and Luka Urushibara (006) drop by the Future Gadget Lab!

import { ZONES } from './office-map.js';
import { faceToward } from './interactions.js';

export const LAB_VISITORS = [
  {
    key: 'mayuri',
    id: 'visitor-mayuri',
    name: 'Mayuri Shiina',
    shortName: 'Mayushii',
    labNo: 'LAB MEM 002',
    role: 'lab_mayuri',
    avatarIndex: 8,
    accent: '#7ad4ff',
    giftLabel: 'KARAAGE',
    giftKind: 'note',
    arrivalSg: 'Tutturu~! Mayushii desu~!',
    arrivalSg0: 'Tutturu... Okarin, brought cocoa!',
    announceSg: 'Mayuri Shiina (Lab Mem 002) dropped by the Future Gadget Lab with Juicy Karaage #1!',
    announceSg0: 'Mayuri Shiina (Lab Mem 002) visited the Future Gadget Lab with warm cocoa on the β worldline.',
    farewellSg: 'Bye-bye Okarin~! Tutturu~!',
    farewellSg0: 'Take care, Okarin... Mayushii will visit again!',
    stops: [
      {
        tx: 4, ty: 6, facing: 'down', seated: false,
        detailSg: 'Warming Juicy Karaage #1!',
        detailSg0: 'Setting down warm cocoa~',
        partnerRole: 'lab_okabe',
        linesSg: [
          'Tutturu~! Can Mayushii warm Juicy Karaage #1?',
          'Hold it, Mayuri! That microwave turns food to gel!',
          'Ehh~? Even chicken tenders turn green?!',
        ],
        linesSg0: [
          'Okarin, you look cold... Mayushii brought warm cocoa.',
          '...Thanks, Mayuri. Sorry to make you worry.',
          'Hehe~ Your pocket watch is ticking just fine today!',
        ],
      },
      {
        tx: 8, ty: 4, facing: 'down', seated: true,
        detailSg: 'Resting on the lab sofa~',
        detailSg0: 'Sitting quietly by Okabe',
        partnerRole: 'lead',
        linesSg: [
          'Chris-chan! Look, Mayushii sewed a new cosplay ribbon!',
          'It is Kurisu! ...Though that stitchwork is impressive.',
          'Yay~! Chris-chan should try it on next time!',
        ],
        linesSg0: [
          'Amadeus Chris-chan is glowing on the monitor today~',
          '[Kurisu]: Hello Mayuri! Thanks for looking after Okabe.',
          'Of course~! Okarin is Mayushii\'s hostage, after all!',
        ],
      },
      {
        tx: 3, ty: 5, facing: 'up', seated: false,
        detailSg: 'Admiring the Metal Upa!',
        detailSg0: 'Checking the Upa shelf...',
        partnerRole: 'lab_daru',
        linesSg: [
          'Ooh! Daru-kun, the Metal Upa is still super shiny!',
          'Heh, guard that with your life — worth 10,000 yen!',
          'Mayushii wrote her name on the back~!',
        ],
        linesSg0: [
          'Daru-kun, do not overwork on the computer, okay?',
          'Roger that, Mayushii! Almost done patching Amadeus.',
          'Mayushii left a snack by your X68000~!',
        ],
      },
    ],
  },
  {
    key: 'suzuha',
    id: 'visitor-suzuha',
    name: 'Suzuha Amane',
    shortName: 'Suzuha',
    labNo: 'LAB MEM 008',
    role: 'lab_suzuha',
    avatarIndex: 9,
    accent: '#7bd389',
    giftLabel: 'IBN LOG',
    giftKind: 'sync',
    arrivalSg: 'Part-time Warrior reporting in!',
    arrivalSg0: 'Uncle! Operation Arclight check!',
    announceSg: 'Suzuha Amane (Lab Mem 008) biked up from Braun Tube Workshop to visit the Lab!',
    announceSg0: 'Suzuha Amane (Lab Mem 008) arrived at the Lab to check on Black Okabe & Daru!',
    farewellSg: 'Back to Braun Tube Workshop! Later!',
    farewellSg0: 'Stay ready, Uncle. We will reach Steins Gate.',
    stops: [
      {
        tx: 5, ty: 9, facing: 'up', seated: false,
        detailSg: 'Inspecting the IBN 5100!',
        detailSg0: 'Checking divergence logs',
        partnerRole: 'lab_daru',
        linesSg: [
          'Whoa, an actual working IBN 5100 right here!',
          'Super Hacker skills, Suzuha! Wired it to my X68000.',
          'Nice work, Daru! Keep SERN off our tail.',
        ],
        linesSg0: [
          'Daru, how is the time machine diagnostic looking?',
          'Almost green! Just waiting on quota to stabilize.',
          'Good. We need every jump counted on 1.130205%.',
        ],
      },
      {
        tx: 7, ty: 6, facing: 'up', seated: false,
        detailSg: 'Reading worldline equations',
        detailSg0: 'Reviewing Operation Skuld',
        partnerRole: 'lab_okabe',
        linesSg: [
          'Still plotting against SERN on that whiteboard, Okabe?',
          'Fwahaha! The Part-Time Warrior witnesses genius!',
          'Just do not blow up Mister Braun\'s ceiling again.',
        ],
        linesSg0: [
          'Uncle... the time machine on Radio Kaikan is fueled.',
          'Not yet, Suzuha... I cannot face that rooftop again.',
          'Whenever you are ready, Uncle. We still have a shot.',
        ],
      },
      {
        tx: 2, ty: 6, facing: 'down', seated: false,
        detailSg: 'Chatting with Kurisu',
        detailSg0: 'Checking Amadeus terminal',
        partnerRole: 'lead',
        linesSg: [
          'Hey Makise Kurisu! Your Kerr black hole math is wild.',
          'Wait — why do you look at me like we met before?',
          'Haha, no reason! Just glad you are on our side.',
        ],
        linesSg0: [
          'So that is Amadeus... looks just like her.',
          '[Kurisu]: Nice to meet you, Suzuha. Take care of Okabe.',
          'You bet. I will protect this lab no matter what.',
        ],
      },
    ],
  },
  {
    key: 'faris',
    id: 'visitor-faris',
    name: 'Faris NyanNyan',
    shortName: 'Faris',
    labNo: 'LAB MEM 007',
    role: 'lab_faris',
    avatarIndex: 10,
    accent: '#ff8ec7',
    giftLabel: 'RAINET',
    giftKind: 'note',
    arrivalSg: 'Nyan-nyan! Faris brought RaiNet!',
    arrivalSg0: 'Nyan~ Brought May Queen omelettes!',
    announceSg: 'Faris NyanNyan (Lab Mem 007) arrived from May Queen+Nyan² with RaiNet cards & treats!',
    announceSg0: 'Faris NyanNyan (Lab Mem 007) stopped by with warm May Queen+Nyan² treats to cheer up the Lab!',
    farewellSg: 'Time for my shift, nyan~! Bye-nyan!',
    farewellSg0: 'Smile for Faris, Kyouma-nyan! See you soon~',
    stops: [
      {
        tx: 8, ty: 4, facing: 'down', seated: true,
        detailSg: 'Dealing RaiNet Access cards!',
        detailSg0: 'Sharing warm cafe snacks~',
        partnerRole: 'lab_okabe',
        linesSg: [
          'Kyouma-nyan! The Organization\'s dark aura is strong today!',
          'Fwahaha! Your Cheshire Break sees all, Faris!',
          'Nyan-nyan! Now duel Faris in RaiNet Access Battlers!',
        ],
        linesSg0: [
          'Kyouma-nyan looks super gloomy on the snow day, nyan...',
          'I am just Okabe now, Faris. Thanks for the omurice.',
          'Faris drew a ketchup Divergence Meter on it, nyan~!',
        ],
      },
      {
        tx: 9, ty: 6, facing: 'down', seated: false,
        detailSg: 'Teasing Daru at X68000',
        detailSg0: 'Cheering up Daru, nyan~',
        partnerRole: 'lab_daru',
        linesSg: [
          'Daru-nyan! Still leveling up your hacker rank?',
          'F-Faris-tan!! Welcome to the holy coding sanctum!',
          'Hehe~ Visit May Queen+Nyan² after your build passes!',
        ],
        linesSg0: [
          'Daru-nyan, your eyes are glued to the code, nyan!',
          'Faris-tan! That omelette just restored +999 HP!',
          'Eat up and fix the quota worldline, nyan~!',
        ],
      },
      {
        tx: 3, ty: 5, facing: 'up', seated: false,
        detailSg: 'Inspecting Future Gadgets~',
        detailSg0: 'Looking at quiet PhoneWave',
        partnerRole: 'lead',
        linesSg: [
          'Kurisu-nyan! Put on cat ears for scientific research!',
          'Wh-what?! That has zero scientific value, Faris!',
          'Nyan-nyan! Everyone knows cute ears boost IQ by 30%!',
        ],
        linesSg0: [
          'Even as an AI, Kurisu-nyan is still blushing, nyan~',
          '[Kurisu]: I am NOT blushing — that is just pixel gamma!',
          'Hehe~ Classic Kurisu-nyan!',
        ],
      },
    ],
  },
  {
    key: 'luka',
    id: 'visitor-luka',
    name: 'Luka Urushibara',
    shortName: 'Lukako',
    labNo: 'LAB MEM 006',
    role: 'lab_luka',
    avatarIndex: 11,
    accent: '#ff7b7b',
    giftLabel: 'OMIKUJI',
    giftKind: 'handoff',
    arrivalSg: 'Excuse me... brought shrine tea!',
    arrivalSg0: 'Okabe-san... a lucky omikuji!',
    announceSg: 'Luka Urushibara (Lab Mem 006) visited from Yanabayashi Shrine with green tea & omikuji!',
    announceSg0: 'Luka Urushibara (Lab Mem 006) brought warm shrine tea & a lucky omikuji to the Lab.',
    farewellSg: 'I must return to the shrine... Bye!',
    farewellSg0: 'Please rest well, Okabe-san...',
    stops: [
      {
        tx: 7, ty: 6, facing: 'up', seated: false,
        detailSg: 'Tidying lab whiteboard notes',
        detailSg0: 'Offering shrine omikuji',
        partnerRole: 'lab_okabe',
        linesSg: [
          'Okabe-san, I brought roasted green tea from the shrine!',
          'Magnificent, Lukako! Fuel for the Demon Blade Samidare!',
          'A-ah, yes! I practiced my swings fifty times today!',
        ],
        linesSg0: [
          'Okabe-san... I pulled a Great Blessing omikuji for you.',
          'Thank you, Luka. That actually helps more than you know.',
          'Whenever the β line feels heavy, please visit the shrine.',
        ],
      },
      {
        tx: 8, ty: 4, facing: 'down', seated: true,
        detailSg: 'Serving warm shrine tea',
        detailSg0: 'Pouring warm tea on sofa',
        partnerRole: 'lead',
        linesSg: [
          'Makise-san, here is a warm cup while you debug!',
          'Oh, thank you Luka! Finally someone polite in this lab.',
          'Hehe, Okabe-san really does care about everyone here.',
        ],
        linesSg0: [
          'Amadeus Makise-san... it is comforting hearing your voice.',
          '[Kurisu]: Thank you, Luka. Your tea always calms Okabe.',
          'I will keep praying for a bright worldline for us all.',
        ],
      },
      {
        tx: 10, ty: 6, facing: 'down', seated: false,
        detailSg: 'Practicing Samidare form',
        detailSg0: 'Checking on the Lab Gadgets',
        partnerRole: 'lab_daru',
        linesSg: [
          'Hashida-san, is the IBN 5100 safe here at the lab?',
          'Safe and sound, Lukako! Guarded by triple encryption.',
          'That is a relief! My father would be glad to hear it.',
        ],
        linesSg0: [
          'Hashida-san, please take a tea break too...',
          'Bless you, Lukako! Best shrine maiden in Akihabara!',
          'U-um... I am a guy, Hashida-san...',
        ],
      },
    ],
  },
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class LabVisitorDirector {
  constructor({ renderer, sfx, setEntityTarget, tileCenter, onChatEvent, onRewardCoins, onRosterChange }) {
    this.renderer = renderer;
    this.sfx = sfx;
    this.setEntityTarget = setEntityTarget;
    this.tileCenter = tileCenter;
    this.onChatEvent = onChatEvent;
    this.onRewardCoins = onRewardCoins;
    this.onRosterChange = onRosterChange;

    this.active = null; // { spec, entityId, phase, phaseTimer, stopIdx, dialogueQueue, dialogueTimer, partnerId }
    this.worldline = 'sg';
    this.steinsGateEnabled = true;
    this.lastVisitorKey = null;
    this.firstVisitDone = false;
    // First special visit occurs automatically ~22s after launch (weighted toward Mayushii!)
    this.nextAutoVisitAt = performance.now() / 1000 + 22;
  }

  setWorldline(wl) {
    this.worldline = wl === 'sg0' ? 'sg0' : 'sg';
  }

  setSteinsGateEnabled(enabled, entities = null) {
    this.steinsGateEnabled = Boolean(enabled);
    if (!this.steinsGateEnabled && entities) {
      this.cleanupVisitor(entities);
    }
  }

  isVisiting() {
    return Boolean(this.active);
  }

  getActiveEntity(entities) {
    if (!this.active) return null;
    return entities.get(this.active.entityId) || null;
  }

  emitChat(payload) {
    if (this.onChatEvent) this.onChatEvent(payload);
  }

  pickNextSpec(requestedKey = null) {
    if (requestedKey) {
      const lower = String(requestedKey).toLowerCase();
      const found = LAB_VISITORS.find(
        (v) => v.key === lower
          || v.shortName.toLowerCase().includes(lower)
          || v.name.toLowerCase().includes(lower),
      );
      if (found) return found;
    }
    // First automatic visit heavily favors Mayushii ("Tutturu~!")
    if (!this.firstVisitDone && Math.random() < 0.72) {
      return LAB_VISITORS[0];
    }
    const pool = LAB_VISITORS.filter((v) => v.key !== this.lastVisitorKey);
    return pick(pool.length > 0 ? pool : LAB_VISITORS);
  }

  startVisit(requestedKey, entities, t, playAudio = true, forceVoice = false) {
    if (!this.steinsGateEnabled) return { ok: false, reason: 'disabled' };
    // If a visitor is already here and user didn't ask for someone else, trigger an instant chat scene!
    if (this.active) {
      const ent = entities.get(this.active.entityId);
      if (!requestedKey || requestedKey === this.active.spec.key) {
        if (ent && this.active.phase === 'visiting') {
          this.triggerInstantInteraction(entities, t, playAudio);
          return { ok: true, action: 'interacted', visitor: this.active.spec };
        }
        return { ok: false, reason: 'already_visiting', visitor: this.active.spec };
      }
      // Different specific visitor requested -> gracefully send current visitor out first, or swap cleanly
      this.cleanupVisitor(entities);
    }

    const spec = this.pickNextSpec(requestedKey);
    this.lastVisitorKey = spec.key;
    this.firstVisitDone = true;

    const isZero = this.worldline === 'sg0';
    const spawnPos = this.tileCenter(ZONES.door.x, ZONES.door.y);
    const ent = {
      id: spec.id,
      name: spec.name,
      shortName: spec.shortName,
      labNo: spec.labNo,
      role: spec.role,
      avatarIndex: spec.avatarIndex,
      project: 'Future Gadget Lab',
      source: 'special-event',
      provider: 'agy',
      status: 'reading',
      detail: isZero ? spec.arrivalSg0 : spec.arrivalSg,
      startedAt: Date.now(),
      history: [{ ts: Date.now(), status: 'reading', detail: `Visited Future Gadget Lab (${spec.labNo})` }],
      isVisitor: true,
      visitorAccent: spec.accent,
      x: spawnPos.x,
      y: spawnPos.y,
      path: [],
      walking: false,
      atDestination: false,
      facing: 'up',
      targetFacing: 'up',
      seated: false,
      targetSeated: false,
      assignedDesk: null,
      zone: 'foyer',
      actionCount: 0,
      wanderTimer: 99,
      socialLock: false,
      socialBubble: {
        text: isZero ? spec.arrivalSg0 : spec.arrivalSg,
        style: 'visitor',
        until: t + 3.4,
      },
      waveUntil: t + 1.4,
    };

    entities.set(ent.id, ent);

    // Path directly into the Future Gadget Lab living center (x=8, y=6)
    this.setEntityTarget(ent, {
      tx: 8,
      ty: 6,
      facing: 'up',
      seated: false,
      zone: 'architect',
      deskId: null,
    });

    this.active = {
      spec,
      entityId: ent.id,
      phase: 'entering', // 'entering' -> 'greeting' -> 'visiting' -> 'leaving'
      phaseTimer: 0,
      stopIdx: 0,
      dialogueQueue: [],
      dialogueTimer: 0,
      partnerId: null,
      stopsVisited: 0,
    };

    this.renderer.triggerVisitorBanner({
      name: spec.name,
      shortName: spec.shortName,
      labNo: spec.labNo,
      accent: spec.accent,
      line: isZero ? spec.arrivalSg0 : spec.arrivalSg,
    });
    this.renderer.spawnPixelSparks(ent.x, ent.y - 16, spec.accent, 12);
    this.renderer.spawnParticle(ent.x - 16, ent.y - 28, spec.key === 'mayuri' ? 'TUTTURU~!' : 'VISITOR!', spec.accent, 'spark');

    if (playAudio && this.sfx?.visitorChime) {
      this.sfx.visitorChime(spec.key, forceVoice);
    }

    this.emitChat({
      kind: 'system',
      text: `SPECIAL EVENT -> ${isZero ? spec.announceSg0 : spec.announceSg}`,
    });

    if (this.onRosterChange) this.onRosterChange();
    return { ok: true, action: 'spawned', visitor: spec };
  }

  findLabPartner(preferredRole, entities) {
    const all = [...entities.values()].filter((e) => !e.isVisitor && e.status !== 'leaving');
    const exact = all.find((e) => e.role === preferredRole);
    if (exact) return exact;
    return all.find((e) => e.role === 'lab_okabe' || e.role === 'lead' || e.role === 'lab_daru') || all[0] || null;
  }

  startStopDialogue(stop, ent, entities, t, playAudio) {
    const isZero = this.worldline === 'sg0';
    const partner = this.findLabPartner(stop.partnerRole, entities);
    const lines = isZero ? stop.linesSg0 : stop.linesSg;
    if (!lines || lines.length === 0) return;

    ent.detail = isZero ? stop.detailSg0 : stop.detailSg;
    ent.status = stop.seated ? 'idle' : 'reading';
    ent.history.unshift({ ts: Date.now(), status: ent.status, detail: ent.detail });

    if (partner) {
      if (!partner.walking && !partner.seated) {
        partner.facing = faceToward(partner, ent);
      }
      partner.waveUntil = t + 1.1;
      this.active.partnerId = partner.id;
    }

    this.active.dialogueQueue = lines.map((text, idx) => ({
      speaker: idx % 2 === 0 ? 'visitor' : 'partner',
      text,
    }));
    this.active.dialogueTimer = 0.25;
    if (playAudio && this.sfx) this.sfx.softClick();
  }

  triggerInstantInteraction(entities, t, playAudio = true) {
    if (!this.active) return false;
    const ent = entities.get(this.active.entityId);
    if (!ent) return false;
    const stop = this.active.spec.stops[this.active.stopIdx % this.active.spec.stops.length];
    ent.waveUntil = t + 1.3;
    this.renderer.spawnPixelSparks(ent.x, ent.y - 14, this.active.spec.accent, 8);
    this.startStopDialogue(stop, ent, entities, t, playAudio);
    return true;
  }

  dismissVisitor(entities, t, playAudio = true) {
    if (!this.active || this.active.phase === 'leaving') return false;
    const ent = entities.get(this.active.entityId);
    if (!ent) {
      this.active = null;
      return false;
    }
    this.beginLeaving(ent, entities, t, playAudio);
    return true;
  }

  beginLeaving(ent, entities, t, playAudio) {
    const { spec } = this.active;
    const isZero = this.worldline === 'sg0';
    const farewell = isZero ? spec.farewellSg0 : spec.farewellSg;

    this.active.phase = 'leaving';
    this.active.dialogueQueue = [];
    ent.status = 'leaving';
    ent.detail = farewell;
    ent.waveUntil = t + 1.4;
    ent.socialBubble = {
      text: farewell,
      style: 'visitor',
      until: t + 3.0,
    };

    this.emitChat({
      kind: 'message',
      agent: ent,
      text: farewell,
      tag: 'VISIT',
    });

    // Nearby lab members wave goodbye!
    for (const peer of entities.values()) {
      if (peer.isVisitor || peer.status === 'leaving') continue;
      if (peer.zone === 'architect') {
        peer.waveUntil = t + 1.3;
        this.renderer.spawnParticle(peer.x - 4, peer.y - 28, 'BYE!', '#ffcf70', 'spark');
      }
    }

    if (playAudio && this.sfx) this.sfx.bloop();
    this.setEntityTarget(ent, {
      tx: ZONES.door.x,
      ty: ZONES.door.y,
      facing: 'down',
      seated: false,
      zone: 'door',
      deskId: null,
    });
  }

  cleanupVisitor(entities) {
    if (!this.active) return;
    entities.delete(this.active.entityId);
    this.active = null;
    if (this.onRosterChange) this.onRosterChange();
  }

  update(entities, dt, t, playAudio = true) {
    if (!this.steinsGateEnabled) return;
    // 1. Automatic periodic special visitor trigger
    if (!this.active) {
      if (t >= this.nextAutoVisitAt && entities.size > 0) {
        this.startVisit(null, entities, t, playAudio);
      }
      return;
    }

    const st = this.active;
    const ent = entities.get(st.entityId);
    if (!ent) {
      this.active = null;
      this.nextAutoVisitAt = t + 65 + Math.random() * 40;
      return;
    }

    // 2. Drive queued dialogue lines cleanly
    if (st.dialogueQueue.length > 0) {
      st.dialogueTimer -= dt;
      if (st.dialogueTimer <= 0) {
        const line = st.dialogueQueue.shift();
        const partner = st.partnerId ? entities.get(st.partnerId) : null;
        const speakerEnt = line.speaker === 'visitor' ? ent : (partner || ent);
        const listenerEnt = line.speaker === 'visitor' ? partner : ent;

        speakerEnt.socialBubble = {
          text: line.text,
          style: line.speaker === 'visitor' ? 'visitor' : 'chat',
          until: t + 2.9,
        };
        if (line.speaker === 'visitor') {
          speakerEnt.waveUntil = t + 0.9;
        }
        this.emitChat({
          kind: 'message',
          agent: speakerEnt,
          mention: listenerEnt ? (listenerEnt.shortName || listenerEnt.name) : '',
          text: line.text,
          tag: 'VISIT',
        });
        st.dialogueTimer = 2.75;
      }
    }

    // 3. State machine: entering -> greeting -> visiting (2 stops) -> leaving -> despawn
    if (st.phase === 'entering') {
      if (!ent.walking && ent.atDestination) {
        st.phase = 'greeting';
        st.phaseTimer = 3.6;
        const isZero = this.worldline === 'sg0';
        const greet = isZero ? st.spec.arrivalSg0 : st.spec.arrivalSg;
        ent.waveUntil = t + 1.6;
        ent.socialBubble = { text: greet, style: 'visitor', until: t + 3.2 };

        // Toss a signature gift packet (Juicy Karaage #1, RaiNet card, Omikuji, IBN log) to Okabe or Kurisu!
        const host = this.findLabPartner('lab_okabe', entities);
        if (host) {
          this.renderer.spawnPacket(ent, host, st.spec.giftKind, st.spec.giftLabel);
          host.waveUntil = t + 1.4;
          const reply = isZero
            ? (st.spec.key === 'mayuri' ? 'Mayuri... thanks for coming.' : 'Good to see you here...')
            : (st.spec.key === 'mayuri' ? 'Mayuri! Mind the PhoneWave!' : `Welcome to the Lab, ${st.spec.shortName}!`);
          host.socialBubble = { text: reply, style: 'chat', until: t + 3.0 };
        }
        this.renderer.spawnPixelSparks(ent.x, ent.y - 16, st.spec.accent, 10);
        this.emitChat({
          kind: 'message',
          agent: ent,
          text: greet,
          tag: 'VISIT',
        });
        if (playAudio && this.sfx) this.sfx.chimeJoin();
      }
      return;
    }

    if (st.phase === 'greeting') {
      st.phaseTimer -= dt;
      if (st.phaseTimer <= 0) {
        st.phase = 'visiting';
        st.stopIdx = 0;
        st.stopsVisited = 0;
        const stop = st.spec.stops[0];
        this.setEntityTarget(ent, {
          tx: stop.tx,
          ty: stop.ty,
          facing: stop.facing,
          seated: stop.seated,
          zone: 'architect',
          deskId: null,
        });
        st.phaseTimer = 0;
      }
      return;
    }

    if (st.phase === 'visiting') {
      if (ent.walking) return;

      // Arrived at a stop: kick off its dialogue scene once!
      if (st.phaseTimer === 0 && st.dialogueQueue.length === 0) {
        const stop = st.spec.stops[st.stopIdx % st.spec.stops.length];
        this.startStopDialogue(stop, ent, entities, t, playAudio);
        // Stay at each stop for ~11s so all 3 lines play out nicely
        st.phaseTimer = 10.5;
        st.stopsVisited++;
        if (this.onRosterChange) this.onRosterChange();
        return;
      }

      st.phaseTimer -= dt;
      if (st.phaseTimer <= 0 && st.dialogueQueue.length === 0) {
        if (st.stopsVisited >= 2) {
          this.beginLeaving(ent, entities, t, playAudio);
        } else {
          st.stopIdx = (st.stopIdx + 1) % st.spec.stops.length;
          const nextStop = st.spec.stops[st.stopIdx];
          this.setEntityTarget(ent, {
            tx: nextStop.tx,
            ty: nextStop.ty,
            facing: nextStop.facing,
            seated: nextStop.seated,
            zone: 'architect',
            deskId: null,
          });
          st.phaseTimer = 0;
        }
      }
      return;
    }

    if (st.phase === 'leaving') {
      if (!ent.walking && ent.atDestination) {
        this.renderer.spawnParticle(ent.x - 10, ent.y - 24, '+5 COINS', '#ffdf5e', 'spark');
        if (this.onRewardCoins) this.onRewardCoins(5);
        this.emitChat({
          kind: 'system',
          text: `${st.spec.name} headed back into Akihabara (+5 studio coins!).`,
        });
        this.cleanupVisitor(entities);
        this.nextAutoVisitAt = t + 68 + Math.random() * 42;
      }
    }
  }
}
