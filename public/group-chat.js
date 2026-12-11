// Cozy Indie Studio Agent Group Chat (#studio-chat)
// Safe DOM rendering (no innerHTML), zero Unicode emojis, pixel-cropped character portraits,
// live typing indicator, @mention highlighting, and interactive user -> agent replies.

const ROLE_META = {
  lead:       { label: 'LAB 004', color: '#ffbd59' },
  lab_okabe:  { label: 'LAB 001', color: '#ff944d' },
  lab_daru:   { label: 'LAB 003', color: '#7bd389' },
  lab_mayuri: { label: 'LAB 002', color: '#7ad4ff' },
  lab_suzuha: { label: 'LAB 008', color: '#7bd389' },
  lab_faris:  { label: 'LAB 007', color: '#ff8ec7' },
  lab_luka:   { label: 'LAB 006', color: '#ff7b7b' },
  bar_femme:  { label: 'REFLUX BAR', color: '#ff6ec7' },
  plan:       { label: 'PLAN',    color: '#c89bff' },
  coder:      { label: 'CODER',   color: '#64e38c' },
  explore:    { label: 'SCOUT',   color: '#5ce1e6' },
  devops:     { label: 'OPS',     color: '#ff9b5e' },
  reviewer:   { label: 'QA',      color: '#f28599' },
  subagent:   { label: 'AGENT',   color: '#b8a8ff' },
  user:       { label: 'YOU',     color: '#ffe082' },
};

const TAG_STYLE = {
  PAIR:    'tag-pair',
  CAFE:    'tag-cafe',
  HUDDLE:  'tag-huddle',
  HANDOFF: 'tag-handoff',
  SHIP:    'tag-ship',
  WAVE:    'tag-wave',
  CAT:     'tag-cat',
  TEAM:    'tag-team',
  VISIT:   'tag-visit',
};

const AMBIENT_THREADS = [
  {
    tag: 'TEAM',
    lines: [
      (a, b) => `@${firstWord(b.name)} how is your branch looking?`,
      (a, b) => `Almost clean @${firstWord(a.name)}, just finishing one edge case.`,
    ],
  },
  {
    tag: 'CAFE',
    lines: [
      (a, b) => `Anyone want an iced pour-over? Heading to the coffee bar.`,
      (a, b) => `@${firstWord(a.name)} save me a cup! Be there after this test run.`,
    ],
  },
  {
    tag: 'PAIR',
    lines: [
      (a, b) => `@${firstWord(b.name)} mind eyeballing a small refactor in a minute?`,
      (a, b) => `Sure thing @${firstWord(a.name)}, toss the diff over!`,
    ],
  },
  {
    tag: 'TEAM',
    lines: [
      (a, b) => `Just fed the tank in the lounge — crayfish is vibing.`,
      (a, b) => `Peak indie studio energy right there.`,
    ],
  },
  {
    tag: 'SHIP',
    lines: [
      (a, b) => `All checks green on my end, zero warnings.`,
      (a, b) => `Love to see it @${firstWord(a.name)} — ready to ship!`,
    ],
  },
];

const AMBIENT_THREADS_SG = [
  {
    tag: 'TEAM',
    lines: [
      (a, b) => `PhoneWave timer spiked again — @${firstWord(b.name)}, check the gel-nanas!`,
      (a, b) => `@${firstWord(a.name)} stop messing with the microwave while I'm compiling!`,
    ],
  },
  {
    tag: 'CAFE',
    lines: [
      (a, b) => `Grabbed another Dr Pepper from the lab fridge. El Psy Kongroo.`,
      (a, b) => `@${firstWord(a.name)} leave one for me, the divergence meter is at 1.048596%.`,
    ],
  },
];

const AMBIENT_THREADS_SG0 = [
  {
    tag: 'TEAM',
    lines: [
      (a, b) => `@${firstWord(b.name)} quota hit zero... 1.130205% holds steady.`,
      (a, b) => `Hang in there @${firstWord(a.name)}, I am patching Amadeus on the X68000.`,
    ],
  },
  {
    tag: 'CAFE',
    lines: [
      (a, b) => `Snowing outside the lab window in Akihabara again...`,
      (a, b) => `@${firstWord(a.name)} grab a warm drink. Quota will reset soon.`,
    ],
  },
  {
    tag: 'PAIR',
    lines: [
      (a, b) => `@${firstWord(b.name)} Amadeus [Kurisu] logs look stable on the β line.`,
      (a, b) => `Roger @${firstWord(a.name)} — keeping Operation Skuld ready.`,
    ],
  },
];

function firstWord(name) {
  return String(name || 'Agent').trim().split(/\s+/)[0];
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export class StudioGroupChat {
  constructor({
    listEl,
    typingEl,
    formEl,
    inputEl,
    tabChatBtn,
    tabLogBtn,
    chatPaneEl,
    logPaneEl,
    unreadBadgeEl,
    channelLabelEl,
    quickButtons,
    getEntities,
    onSelectAgent,
    onUserPromptActions,
    sfx,
  }) {
    this.listEl = listEl;
    this.typingEl = typingEl;
    this.formEl = formEl;
    this.inputEl = inputEl;
    this.tabChatBtn = tabChatBtn;
    this.tabLogBtn = tabLogBtn;
    this.chatPaneEl = chatPaneEl;
    this.logPaneEl = logPaneEl;
    this.unreadBadgeEl = unreadBadgeEl;
    this.channelLabelEl = channelLabelEl;
    this.getEntities = getEntities;
    this.onSelectAgent = onSelectAgent;
    this.onUserPromptActions = onUserPromptActions;
    this.sfx = sfx;

    this.activePane = 'chat'; // 'chat' | 'log'
    this.messages = [];
    this.unreadCount = 0;
    this.typingTimers = [];
    this.lastMessageAt = performance.now() / 1000;
    this.nextAmbientCheckAt = performance.now() / 1000 + 9;
    this.ambientPending = false;
    this.welcomePosted = false;
    this.worldline = 'sg';
    this.steinsGateEnabled = true;

    this.bindEvents(quickButtons || []);
    this.setPane('chat');
    this.postSystem('Welcome to #studio-chat — agents share updates, pair reviews, and lounge banter here.');
  }

  setWorldline(wl) {
    this.worldline = wl === 'sg0' ? 'sg0' : 'sg';
  }

  setSteinsGateEnabled(enabled) {
    this.steinsGateEnabled = Boolean(enabled);
  }

  bindEvents(quickButtons) {
    if (this.tabChatBtn) {
      this.tabChatBtn.addEventListener('click', () => this.setPane('chat'));
    }
    if (this.tabLogBtn) {
      this.tabLogBtn.addEventListener('click', () => this.setPane('log'));
    }
    if (this.formEl) {
      this.formEl.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = (this.inputEl?.value || '').trim();
        if (!text) return;
        this.inputEl.value = '';
        this.handleUserSend(text);
      });
    }
    for (const btn of quickButtons) {
      btn.addEventListener('click', () => {
        const prompt = btn.getAttribute('data-chat-prompt');
        if (prompt) this.handleUserSend(prompt);
      });
    }
  }

  setProvider(provider) {
    if (this.channelLabelEl) {
      this.channelLabelEl.textContent =
        provider === 'agy' ? '#agy-studio' : provider === 'opencode' ? '#opencode-hub' : '#claude-studio';
    }
  }

  setPane(pane) {
    this.activePane = pane || 'chat';
    const isChat = this.activePane === 'chat';
    if (this.tabChatBtn) this.tabChatBtn.classList.toggle('active', isChat);
    if (this.tabLogBtn) this.tabLogBtn.classList.toggle('active', this.activePane === 'log');
    if (this.chatPaneEl) this.chatPaneEl.hidden = !isChat;
    if (this.logPaneEl) this.logPaneEl.hidden = this.activePane !== 'log';
    if (isChat) {
      this.unreadCount = 0;
      this.updateUnreadBadge();
      this.scrollToBottom();
    }
  }

  updateUnreadBadge() {
    if (!this.unreadBadgeEl) return;
    if (this.unreadCount > 0 && this.activePane !== 'chat') {
      this.unreadBadgeEl.textContent = this.unreadCount > 9 ? '9+' : String(this.unreadCount);
      this.unreadBadgeEl.hidden = false;
    } else {
      this.unreadBadgeEl.hidden = true;
    }
  }

  setTyping(name, durationMs = 1100) {
    if (!this.typingEl) return;
    if (!name) {
      this.typingEl.textContent = '';
      this.typingEl.hidden = true;
      return;
    }
    this.typingEl.textContent = `${name} is typing...`;
    this.typingEl.hidden = false;
    const tid = setTimeout(() => {
      if (this.typingEl.textContent === `${name} is typing...`) {
        this.typingEl.textContent = '';
        this.typingEl.hidden = true;
      }
    }, durationMs);
    this.typingTimers.push(tid);
  }

  postSystem(text) {
    this.appendMessage({
      kind: 'system',
      text,
      ts: Date.now(),
    });
  }

  postAgentMessage({ agent, text, tag = '', mention = '' }) {
    if (!agent || !text) return;
    const finalText = mention && !text.includes('@') ? `@${firstWord(mention)} ${text}` : text;
    this.appendMessage({
      kind: 'agent',
      agentId: agent.id,
      name: agent.name,
      role: agent.role || 'subagent',
      avatarIndex: Number.isFinite(agent.avatarIndex) ? agent.avatarIndex : 0,
      text: finalText,
      tag,
      ts: Date.now(),
    });
  }

  postUserMessage(text) {
    this.appendMessage({
      kind: 'user',
      name: 'You',
      role: 'user',
      text,
      tag: 'TEAM',
      ts: Date.now(),
    });
  }

  appendMessage(msg) {
    this.messages.push(msg);
    this.lastMessageAt = performance.now() / 1000;
    if (this.messages.length > 90) {
      this.messages.shift();
      if (this.listEl && this.listEl.firstElementChild) {
        this.listEl.removeChild(this.listEl.firstElementChild);
      }
    }

    if (this.listEl) {
      const wasNearBottom = this.listEl.scrollHeight - this.listEl.scrollTop - this.listEl.clientHeight < 48;
      this.listEl.appendChild(this.renderMessageNode(msg));
      if (wasNearBottom || msg.kind === 'user') {
        this.scrollToBottom();
      }
    }

    if (this.activePane !== 'chat' && msg.kind === 'agent') {
      this.unreadCount++;
      this.updateUnreadBadge();
    }
  }

  scrollToBottom() {
    if (!this.listEl) return;
    this.listEl.scrollTop = this.listEl.scrollHeight;
  }

  renderMessageNode(msg) {
    if (msg.kind === 'system') {
      const row = document.createElement('div');
      row.className = 'gchat-sys';
      row.textContent = msg.text;
      return row;
    }

    const row = document.createElement('div');
    row.className = `gchat-msg${msg.kind === 'user' ? ' gchat-msg-user' : ''}`;

    // Avatar box: crisp 2x pixel portrait cropped from char_0..5.png (or gold 'U' badge for user)
    const avatar = document.createElement('div');
    avatar.className = 'gchat-avatar';
    if (msg.kind === 'user') {
      avatar.classList.add('gchat-avatar-user');
      avatar.textContent = 'YOU';
    } else {
      const rawIdx = Math.abs(msg.avatarIndex || 0);
      if (rawIdx === 12) {
        avatar.style.backgroundImage = "url('/assets/characters/femme_sheet.png?v=1')";
        avatar.style.backgroundSize = '256px 96px';
        avatar.style.backgroundPosition = '-38px -1px';
      } else if (this.steinsGateEnabled && (rawIdx === 0 || (rawIdx >= 6 && rawIdx <= 11))) {
        const sheet = rawIdx === 0
          ? '/assets/characters/kurisu_sheet.png?v=14'
          : rawIdx === 6
            ? (this.worldline === 'sg0' ? '/assets/characters/okabe_zero_sheet.png?v=6' : '/assets/characters/okabe_sheet.png?v=6')
            : rawIdx === 7
              ? '/assets/characters/daru_sheet.png?v=5'
              : rawIdx === 8
                ? '/assets/characters/mayuri_sheet.png?v=3'
                : rawIdx === 9
                  ? '/assets/characters/suzuha_sheet.png?v=3'
                  : rawIdx === 10
                    ? '/assets/characters/faris_sheet.png?v=3'
                    : '/assets/characters/luka_sheet.png?v=3';
        avatar.style.backgroundImage = `url('${sheet}')`;
        avatar.style.backgroundSize = '256px 96px';
        avatar.style.backgroundPosition = '-38px -1px';
      } else {
        const idx = rawIdx % 6;
        avatar.style.backgroundImage = `url('/assets/characters/char_${idx}.png')`;
      }
      if (msg.agentId && this.onSelectAgent) {
        avatar.title = `Focus ${msg.name}`;
        avatar.addEventListener('click', () => this.onSelectAgent(msg.agentId));
      }
    }

    const body = document.createElement('div');
    body.className = 'gchat-body';

    const head = document.createElement('div');
    head.className = 'gchat-head';

    const roleMeta = ROLE_META[msg.role] || ROLE_META.subagent;
    const sender = document.createElement('button');
    sender.type = 'button';
    sender.className = 'gchat-sender';
    sender.style.color = roleMeta.color;
    sender.textContent = msg.name;
    if (msg.agentId && this.onSelectAgent) {
      sender.addEventListener('click', () => this.onSelectAgent(msg.agentId));
    }

    const rolePill = document.createElement('span');
    rolePill.className = 'gchat-role';
    rolePill.textContent = roleMeta.label;
    rolePill.style.borderColor = roleMeta.color;
    rolePill.style.color = roleMeta.color;

    head.append(sender, rolePill);

    if (msg.tag) {
      const tagPill = document.createElement('span');
      tagPill.className = `gchat-tag ${TAG_STYLE[msg.tag] || 'tag-team'}`;
      tagPill.textContent = msg.tag;
      head.appendChild(tagPill);
    }

    const timeEl = document.createElement('span');
    timeEl.className = 'gchat-time';
    timeEl.textContent = formatTime(msg.ts);
    head.appendChild(timeEl);

    const textEl = document.createElement('div');
    textEl.className = 'gchat-text';
    this.appendHighlightedText(textEl, msg.text);

    body.append(head, textEl);
    row.append(avatar, body);
    return row;
  }

  // Safely highlight @mentions without innerHTML
  appendHighlightedText(container, text) {
    const parts = String(text || '').split(/(@[A-Za-z0-9_-]+)/g);
    for (const part of parts) {
      if (!part) continue;
      if (part.startsWith('@') && part.length > 1) {
        const span = document.createElement('span');
        span.className = 'gchat-mention';
        span.textContent = part;
        container.appendChild(span);
      } else {
        container.appendChild(document.createTextNode(part));
      }
    }
  }

  // Called by user typing in #studio-chat or clicking quick chips
  handleUserSend(rawText) {
    this.postUserMessage(rawText);
    if (this.sfx) this.sfx.softClick();

    const entities = this.getEntities ? [...this.getEntities().values()] : [];
    const active = entities.filter((e) => e.status !== 'leaving');
    if (active.length === 0) {
      this.setTyping('Studio Bot', 700);
      setTimeout(() => {
        this.postSystem('No agents are in the office yet — click DEMO TEAM or start a CLI session to chat with them!');
      }, 720);
      return;
    }

    const lower = rawText.toLowerCase();

    // Check if user @mentioned a specific agent by name or role
    const mentioned = active.find((e) => {
      const first = firstWord(e.name).toLowerCase();
      return lower.includes(`@${first}`) || lower.includes(e.name.toLowerCase()) || lower.includes(`@${e.role}`);
    });

    // Femme Soule's Bar (/drink, /bar, reflux, femme) command
    if (/^\/(drink|bar|reflux)\b|\b(femme|reflux|pour a drink|bar tender|cocktail)\b/i.test(lower)) {
      if (this.onUserPromptActions) this.onUserPromptActions({ type: 'bar_drink', text: rawText });
      return;
    }

    // Steins;Gate / Steins;Gate 0 worldline & Future Gadget Lab commands (only active when Steins;Gate plugin is ON)
    if (this.steinsGateEnabled) {
      if (/^\/(sg0|beta|zero|quota)\b|\b(out of quota|ran out of quota|no quota|steins;?gate 0|beta worldline)\b/i.test(lower)) {
        if (this.onUserPromptActions) this.onUserPromptActions({ type: 'worldline', worldline: 'sg0', text: rawText });
        return;
      }
      if (/^\/(sg|steinsgate|restore)\b|\b(steins;?gate worldline|back to 1\.048596|quota back|quota restored)\b/i.test(lower)) {
        if (this.onUserPromptActions) this.onUserPromptActions({ type: 'worldline', worldline: 'sg', text: rawText });
        return;
      }
      if (/^\/roundtable\b|\b(round table|lab meeting)\b/i.test(lower)) {
        if (this.onUserPromptActions) this.onUserPromptActions({ type: 'roundtable', text: rawText });
        return;
      }
      if (/^\/phonewave\b|\b(phonewave|d-mail|dmail|gel-?nana|microwave)\b/i.test(lower)) {
        if (this.onUserPromptActions) this.onUserPromptActions({ type: 'phonewave', text: rawText });
        return;
      }
      if (/^\/visit\b|\b(mayushii|mayuri|tutturu|suzuha|faris|nyannyan|luka|lukako|ruka|lab visit|visitor)\b/i.test(lower)) {
        let who = null;
        if (/\b(mayushii|mayuri|tutturu)\b/i.test(lower)) who = 'mayuri';
        else if (/\bsuzuha\b/i.test(lower)) who = 'suzuha';
        else if (/\b(faris|nyannyan)\b/i.test(lower)) who = 'faris';
        else if (/\b(luka|lukako|ruka)\b/i.test(lower)) who = 'luka';
        if (this.onUserPromptActions) this.onUserPromptActions({ type: 'visit', visitor: who, text: rawText });
        return;
      }
      if (/^\/kyouma\b|\b(wagana|waga na|hououin kyouma|mad scientist|kyouma cutscene|cutscene)\b/i.test(lower)) {
        if (this.onUserPromptActions) this.onUserPromptActions({ type: 'kyouma', text: rawText });
        return;
      }
      if (/^\/kurisu\b|\b(tina mo kinshi|kurisutina|za zombie|urusai|kurisu cutscene)\b/i.test(lower)) {
        if (this.onUserPromptActions) this.onUserPromptActions({ type: 'kurisu', text: rawText });
        return;
      }
      if (/\b(el psy kongroo|kongroo|kyouma|amadeus|dr\.?\s*pepper|christina|divergence)\b/i.test(lower)) {
        const okabe = active.find((e) => e.avatarIndex === 6) || active[0];
        const kurisu = active.find((e) => e.avatarIndex === 0);
        const isZero = this.worldline === 'sg0';
        const responders = kurisu && okabe !== kurisu ? [okabe, kurisu] : [okabe];
        const replies = isZero
          ? [
            '1.130205%... Hououin Kyouma is sealed on this worldline. Waiting for quota to return.',
            '[Amadeus Kurisu]: Do not lose hope, Okabe. Even on the β line, we keep moving.',
          ]
          : [
            'Fwahaha! El Psy Kongroo! The Future Gadget Lab stands ready on 1.048596%!',
            'Honestly, stop posing and grab a Dr Pepper before the PhoneWave overheats.',
          ];
        if (this.onUserPromptActions) this.onUserPromptActions({ type: 'wave', agents: responders });
        this.scheduleReplies(responders, replies, 'TEAM');
        return;
      }
    }

    // Determine intent & trigger real canvas actions + replies!
    const wantsHuddle = /\b(huddle|standup|sync|meeting|hop|gather)\b/i.test(lower);
    const wantsStatus = /\b(status|progress|update|doing|work|tien do|lam gi)\b/i.test(lower);
    const wantsCoffee = /\b(coffee|cafe|break|espresso|cat|fish|nghi|tra)\b/i.test(lower);
    const wantsShip = /\b(ship|deploy|good job|nice|gg|lgtm|awesome|gioi|tuyet)\b/i.test(lower);

    if (wantsHuddle && this.onUserPromptActions) {
      this.onUserPromptActions({ type: 'huddle', text: rawText });
      const responders = active.slice(0, Math.min(2, active.length));
      this.scheduleReplies(responders, [
        'Heading to the Future Gadget Lab now!',
        'On my way — grabbing my notes.',
      ], 'HUDDLE');
      return;
    }

    if (wantsStatus) {
      const responders = mentioned ? [mentioned] : active.slice(0, Math.min(2, active.length));
      const lines = responders.map((a) => {
        const room = (a.zone || 'office').toUpperCase();
        const act = a.detail || a.status || 'on standby';
        return `In ${room} — ${act} (${a.status}).`;
      });
      if (this.onUserPromptActions) this.onUserPromptActions({ type: 'wave', agents: responders });
      this.scheduleReplies(responders, lines, 'TEAM');
      return;
    }

    if (wantsCoffee) {
      const responder = mentioned || pick(active);
      const replyPool = [
        'Fresh espresso is brewing in the Coffee Lounge!',
        'Count me in — also checking on the office cat.',
        'Coffee break sounds clutch after this diff.',
      ];
      if (this.onUserPromptActions) this.onUserPromptActions({ type: 'wave', agents: [responder] });
      this.scheduleReplies([responder], [pick(replyPool)], 'CAFE');
      return;
    }

    if (wantsShip) {
      const responders = mentioned ? [mentioned] : active.slice(0, Math.min(2, active.length));
      if (this.onUserPromptActions) this.onUserPromptActions({ type: 'cheer', agents: responders });
      this.scheduleReplies(responders, [
        'Appreciate it! Shipping clean code all day.',
        'Team effort — let us keep the streak going!',
      ], 'SHIP');
      return;
    }

    // Specific @mention or general cozy team chat
    const primary = mentioned || pick(active);
    const secondary = active.find((e) => e.id !== primary.id);
    if (this.onUserPromptActions) {
      this.onUserPromptActions({ type: 'note', from: primary, to: secondary });
    }

    const primaryReplies = [
      `Copy that! Keeping an eye on ${primary.detail || 'the build'}.`,
      `Got it — syncing with the team right now.`,
      `On it! Ping me anytime if you want a pair review.`,
      `Roger that from the ${(primary.zone || 'studio').toUpperCase()} wing!`,
    ];

    if (secondary && Math.random() < 0.55) {
      this.scheduleReplies(
        [primary, secondary],
        [pick(primaryReplies), `@${firstWord(primary.name)} I can back you up on that too!`],
        'TEAM'
      );
    } else {
      this.scheduleReplies([primary], [pick(primaryReplies)], 'TEAM');
    }
  }

  scheduleReplies(responders, lines, tag) {
    let delay = 750;
    responders.forEach((agent, idx) => {
      const line = lines[idx % lines.length];
      setTimeout(() => {
        this.setTyping(agent.name, 950);
      }, Math.max(0, delay - 650));

      setTimeout(() => {
        this.setTyping('');
        this.postAgentMessage({ agent, text: line, tag });
        if (this.sfx) this.sfx.softClick();
      }, delay);

      delay += 1350;
    });
  }

  // Periodic ambient group chat so multi-agent offices feel lively even between scripted walks
  tick(t) {
    if (t < this.nextAmbientCheckAt || this.ambientPending) return;
    this.nextAmbientCheckAt = t + 11 + Math.random() * 8;

    // Only post ambient thread if chat has been quiet for >= 12s and 2+ agents are present
    if (t - this.lastMessageAt < 12) return;
    const entities = this.getEntities ? [...this.getEntities().values()].filter((e) => e.status !== 'leaving') : [];
    if (entities.length < 2) return;

    const a = pick(entities);
    const peers = entities.filter((e) => e.id !== a.id);
    if (peers.length === 0) return;
    const b = pick(peers);

    const threadPool = !this.steinsGateEnabled
      ? AMBIENT_THREADS
      : (this.worldline === 'sg0' ? AMBIENT_THREADS_SG0 : [...AMBIENT_THREADS, ...AMBIENT_THREADS_SG]);
    const thread = pick(threadPool);
    this.ambientPending = true;
    this.setTyping(a.name, 900);

    setTimeout(() => {
      this.setTyping('');
      this.postAgentMessage({ agent: a, text: thread.lines[0](a, b), tag: thread.tag });
      setTimeout(() => {
        this.setTyping(b.name, 1000);
        setTimeout(() => {
          this.setTyping('');
          this.postAgentMessage({ agent: b, text: thread.lines[1](a, b), tag: thread.tag });
          this.ambientPending = false;
        }, 1050);
      }, 700);
    }, 950);
  }
}
