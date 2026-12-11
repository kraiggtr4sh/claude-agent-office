// Cozy Built-in Studio Console: Native Streaming AGY/Claude CLI + Persistent PowerShell
// Strictly uses DOM createElement/textContent/replaceChildren — zero innerHTML.

const REQ_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'AgentOfficeTerminal',
};

export function initStudioTerminal({ initialProvider = 'agy', onLayoutChange } = {}) {
  const btnToggle = document.getElementById('btn-terminal');
  const drawer = document.getElementById('terminal-drawer');
  const resizer = document.getElementById('term-resizer');
  const outputEl = document.getElementById('term-output');
  const formEl = document.getElementById('term-form');
  const inputEl = document.getElementById('term-input');
  const cwdEl = document.getElementById('term-cwd');
  const promptEl = document.getElementById('term-prompt');
  const statusDot = document.getElementById('term-dot');

  const tabCli = document.getElementById('term-tab-cli');
  const tabShell = document.getElementById('term-tab-shell');
  const cliIcon = document.getElementById('term-cli-icon');
  const cliLabel = document.getElementById('term-cli-label');

  const btnStop = document.getElementById('term-btn-stop');
  const btnNew = document.getElementById('term-btn-new');
  const btnClear = document.getElementById('term-btn-clear');
  const btnRestart = document.getElementById('term-btn-restart');
  const btnClose = document.getElementById('term-btn-close');

  if (!btnToggle || !drawer || !outputEl || !formEl || !inputEl) return null;

  let mode = 'cli'; // 'cli' | 'shell'
  let provider = ['claude', 'opencode'].includes(initialProvider) ? initialProvider : 'agy';
  let isOpen = false;

  // Shell state
  let shellId = null;
  let shellCwd = '';
  let shellAlive = false;
  let shellSource = null;
  let shellConnecting = false;
  const shellBacklog = [];

  // Built-in CLI state (per provider: agy / claude / opencode)
  let cliSource = null;
  const cliState = {
    agy: { cwd: '', conversationId: null, running: false, binaryAvailable: true, events: [] },
    claude: { cwd: '', conversationId: null, running: false, binaryAvailable: true, events: [] },
    opencode: { cwd: '', conversationId: null, running: false, binaryAvailable: true, events: [] },
  };
  const liveMsgNodes = new Map(); // `${provider}:${msgId}` -> DOM element
  let busyNode = null;

  function setBusyIndicator(show) {
    if (busyNode && busyNode.parentNode) busyNode.parentNode.removeChild(busyNode);
    busyNode = null;
    if (show && mode === 'cli') {
      busyNode = document.createElement('div');
      busyNode.className = 'cli-status-line';
      busyNode.textContent = `${provider} is working...`;
      outputEl.appendChild(busyNode);
      scrollBottom();
    }
  }

  const historyByMode = { cli: [], shell: [] };
  let historyIdx = -1;

  function triggerResize() {
    if (typeof onLayoutChange === 'function') {
      requestAnimationFrame(() => onLayoutChange());
    }
  }

  function updateHeaderUI() {
    const isCli = mode === 'cli';
    if (tabCli) tabCli.classList.toggle('active', isCli);
    if (tabShell) tabShell.classList.toggle('active', !isCli);

    if (cliIcon) {
      cliIcon.src =
        provider === 'agy' ? '/favicon-agy.svg' : provider === 'opencode' ? '/favicon-opencode.svg' : '/favicon.svg';
    }
    if (cliLabel) {
      cliLabel.textContent =
        provider === 'agy' ? 'AGY CLI' : provider === 'opencode' ? 'OPENCODE CLI' : 'CLAUDE CLI';
    }

    const st = cliState[provider];
    if (btnNew) btnNew.hidden = !isCli;
    if (btnStop) btnStop.hidden = !isCli || !st.running;
    if (btnRestart) btnRestart.hidden = isCli;

    const activeCwd = isCli ? st.cwd : shellCwd;
    if (cwdEl) {
      const convShort = isCli && st.conversationId ? ` [${st.conversationId.slice(0, 6)}]` : '';
      cwdEl.textContent = activeCwd ? `${activeCwd}${convShort}` : '';
    }

    if (promptEl) {
      if (isCli) {
        promptEl.textContent = `${provider}>`;
      } else {
        const parts = String(shellCwd || '').split(/[\\/]/).filter(Boolean);
        promptEl.textContent = `${parts.length ? parts[parts.length - 1] : 'PS'}>`;
      }
    }

    if (inputEl) {
      inputEl.placeholder = isCli
        ? `Ask ${provider} CLI anything... (/cd folder, /new)`
        : 'Type PowerShell command (e.g. git status, ls, cd agent-office)...';
    }

    if (statusDot) {
      statusDot.classList.remove('offline', 'busy');
      if (isCli) {
        if (!st.binaryAvailable) statusDot.classList.add('offline');
        else if (st.running) statusDot.classList.add('busy');
      } else {
        if (!shellAlive) statusDot.classList.add('offline');
      }
    }
  }

  function scrollBottom() {
    outputEl.scrollTop = outputEl.scrollHeight;
  }

  // --- CLI Rendering (strictly createElement + textContent) ---
  function appendCliEventNode(ev) {
    const wrap = document.createElement('div');
    wrap.className = 'cli-entry';

    if (ev.kind === 'user') {
      const line = document.createElement('div');
      line.className = 'cli-user-line';
      line.textContent = `${ev.provider || provider}> ${ev.text || ''}`;
      wrap.appendChild(line);
    } else if (ev.kind === 'assistant') {
      const line = document.createElement('div');
      line.className = 'cli-assistant-line';
      line.textContent = ev.text || '';
      wrap.appendChild(line);
    } else if (ev.kind === 'tool') {
      const badge = document.createElement('span');
      badge.className = 'cli-tool-badge';
      badge.textContent = `TOOL ${ev.text || ''}`;
      wrap.appendChild(badge);
    } else if (ev.kind === 'meta_note') {
      const note = document.createElement('div');
      note.className = 'cli-meta-note';
      note.textContent = `[${ev.text || ''}]`;
      wrap.appendChild(note);
    } else if (ev.kind === 'error') {
      const err = document.createElement('div');
      err.className = 'cli-error-line';
      err.textContent = `Error: ${ev.text || ''}`;
      wrap.appendChild(err);
    } else {
      const st = document.createElement('div');
      st.className = 'cli-status-line';
      st.textContent = ev.text || '';
      wrap.appendChild(st);
    }

    outputEl.appendChild(wrap);
    scrollBottom();
  }

  function renderActiveOutput() {
    outputEl.replaceChildren();
    liveMsgNodes.clear();

    if (mode === 'cli') {
      const st = cliState[provider];
      if (!st.events.length) {
        const welcome = document.createElement('div');
        welcome.className = 'cli-status-line';
        welcome.textContent = `Built-in ${provider.toUpperCase()} CLI ready — multi-turn context stays active. Type /cd <path> to change folder, /new for a fresh session.`;
        outputEl.appendChild(welcome);
      } else {
        for (const ev of st.events) appendCliEventNode(ev);
      }
      if (st.running) {
        setBusyIndicator(true);
      } else {
        setBusyIndicator(false);
      }
    } else {
      for (const item of shellBacklog) {
        const span = document.createElement('span');
        span.className = `term-chunk term-${item.stream || 'stdout'}`;
        span.textContent = item.text || '';
        outputEl.appendChild(span);
      }
    }
    scrollBottom();
    updateHeaderUI();
  }

  function ensureCliStream() {
    if (cliSource && cliSource.readyState !== EventSource.CLOSED) return;
    cliSource = new EventSource('/api/cli/stream');

    cliSource.addEventListener('init', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        for (const key of ['agy', 'claude', 'opencode']) {
          if (data[key]) {
            cliState[key] = {
              cwd: data[key].cwd || '',
              conversationId: data[key].conversationId || null,
              running: Boolean(data[key].running),
              binaryAvailable: Boolean(data[key].binaryAvailable),
              events: Array.isArray(data[key].events) ? data[key].events : [],
            };
          }
        }
        if (mode === 'cli') renderActiveOutput();
      } catch {}
    });

    cliSource.addEventListener('meta', (ev) => {
      try {
        const m = JSON.parse(ev.data);
        const st = cliState[m.provider];
        if (!st) return;
        if (m.cwd !== undefined) st.cwd = m.cwd;
        if (m.conversationId !== undefined) st.conversationId = m.conversationId;
        if (m.running !== undefined) st.running = Boolean(m.running);
        if (mode === 'cli' && m.provider === provider) {
          updateHeaderUI();
          setBusyIndicator(Boolean(st.running));
        }
      } catch {}
    });

    cliSource.addEventListener('cli_event', (ev) => {
      try {
        const item = JSON.parse(ev.data);
        const st = cliState[item.provider];
        if (!st) return;
        st.events.push(item);
        if (st.events.length > 200) st.events.shift();
        if (mode === 'cli' && item.provider === provider) {
          if (busyNode && busyNode.parentNode) busyNode.parentNode.removeChild(busyNode);
          appendCliEventNode(item);
          if (cliState[provider].running) setBusyIndicator(true);
        }
        // Auto-shift to Steins;Gate 0 Beta Worldline (1.130205) when built-in CLI hits quota/rate limit!
        if (item.kind === 'error' && /quota|rate.?limit|429|resource.?exhausted|usage.?limit|limit.?reached|too many requests|credit balance|overloaded/i.test(item.text || '')) {
          fetch('/api/worldline', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              worldline: 'sg0',
              manual: false,
              reason: `${(item.provider || 'CLI').toUpperCase()} quota exhausted — Beta Worldline 1.130205`,
            }),
          }).catch(() => {});
        }
      } catch {}
    });

    cliSource.addEventListener('delta', (ev) => {
      try {
        const { provider: p, msgId, delta } = JSON.parse(ev.data);
        if (mode !== 'cli' || p !== provider || !delta) return;
        const key = `${p}:${msgId}`;
        let node = liveMsgNodes.get(key);
        if (!node) {
          if (busyNode && busyNode.parentNode) busyNode.parentNode.removeChild(busyNode);
          const wrap = document.createElement('div');
          wrap.className = 'cli-entry';
          node = document.createElement('div');
          node.className = 'cli-assistant-line';
          wrap.appendChild(node);
          outputEl.appendChild(wrap);
          liveMsgNodes.set(key, node);
        }
        node.textContent += delta;
        scrollBottom();
      } catch {}
    });

    cliSource.addEventListener('done', (ev) => {
      try {
        const d = JSON.parse(ev.data);
        const st = cliState[d.provider];
        if (!st) return;
        st.running = false;
        if (d.conversationId) st.conversationId = d.conversationId;
        const key = `${d.provider}:${d.msgId}`;
        const liveNode = liveMsgNodes.get(key);
        if (liveNode && liveNode.textContent) {
          st.events.push({ kind: 'assistant', msgId: d.msgId, text: liveNode.textContent, provider: d.provider });
          liveMsgNodes.delete(key);
        }
        if (mode === 'cli' && d.provider === provider) {
          setBusyIndicator(false);
          updateHeaderUI();
        }
      } catch {}
    });

    cliSource.addEventListener('reset', (ev) => {
      try {
        const d = JSON.parse(ev.data);
        const st = cliState[d.provider];
        if (!st) return;
        st.conversationId = null;
        st.events = [];
        st.running = false;
        if (mode === 'cli' && d.provider === provider) renderActiveOutput();
      } catch {}
    });
  }

  // --- PowerShell Stream ---
  function connectShellStream(id) {
    if (shellSource) {
      try { shellSource.close(); } catch {}
      shellSource = null;
    }
    shellId = id;
    shellSource = new EventSource(`/api/term/stream?id=${encodeURIComponent(id)}`);
    shellSource.addEventListener('init', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        shellId = data.id;
        shellCwd = data.cwd || '';
        shellAlive = Boolean(data.alive);
        shellBacklog.length = 0;
        for (const item of data.backlog || []) shellBacklog.push(item);
        if (mode === 'shell') renderActiveOutput();
      } catch {}
    });
    shellSource.addEventListener('output', (ev) => {
      try {
        const item = JSON.parse(ev.data);
        shellBacklog.push(item);
        if (shellBacklog.length > 400) shellBacklog.shift();
        if (mode === 'shell') {
          const span = document.createElement('span');
          span.className = `term-chunk term-${item.stream || 'stdout'}`;
          span.textContent = item.text || '';
          outputEl.appendChild(span);
          scrollBottom();
        }
      } catch {}
    });
    shellSource.addEventListener('cwd', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.cwd) {
          shellCwd = data.cwd;
          if (mode === 'shell') updateHeaderUI();
        }
      } catch {}
    });
    shellSource.addEventListener('cleared', () => {
      shellBacklog.length = 0;
      if (mode === 'shell') renderActiveOutput();
    });
    shellSource.addEventListener('exit', () => {
      shellAlive = false;
      if (mode === 'shell') updateHeaderUI();
    });
  }

  async function ensureShellSession() {
    if (shellId && shellSource && shellSource.readyState !== EventSource.CLOSED) return true;
    if (shellConnecting) return false;
    shellConnecting = true;
    try {
      const res = await fetch('/api/term/session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: REQ_HEADERS,
        body: '{}',
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data.ok && data.id) {
        shellCwd = data.cwd || '';
        shellAlive = Boolean(data.alive);
        connectShellStream(data.id);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      shellConnecting = false;
    }
  }

  async function setMode(nextMode) {
    mode = nextMode === 'shell' ? 'shell' : 'cli';
    historyIdx = -1;
    if (mode === 'cli') {
      ensureCliStream();
      renderActiveOutput();
    } else {
      await ensureShellSession();
      renderActiveOutput();
    }
    inputEl.focus();
  }

  function setProvider(nextProv) {
    provider = ['claude', 'opencode'].includes(nextProv) ? nextProv : 'agy';
    if (isOpen && mode === 'cli') {
      renderActiveOutput();
    } else {
      updateHeaderUI();
    }
  }

  async function setOpen(open) {
    isOpen = Boolean(open);
    drawer.hidden = !isOpen;
    btnToggle.classList.toggle('active', isOpen);
    triggerResize();
    if (isOpen) {
      if (mode === 'cli') {
        ensureCliStream();
        renderActiveOutput();
      } else {
        await ensureShellSession();
        renderActiveOutput();
      }
      inputEl.focus();
    }
  }

  btnToggle.addEventListener('click', () => setOpen(!isOpen));
  if (btnClose) btnClose.addEventListener('click', () => setOpen(false));
  if (tabCli) tabCli.addEventListener('click', () => setMode('cli'));
  if (tabShell) tabShell.addEventListener('click', () => setMode('shell'));

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === '`') {
      e.preventDefault();
      setOpen(!isOpen);
    }
  });

  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = inputEl.value;
    const trimmed = raw.trim();
    inputEl.value = '';
    if (!trimmed && mode === 'cli') return;

    if (trimmed) {
      const hist = historyByMode[mode];
      hist.unshift(raw);
      if (hist.length > 80) hist.length = 80;
    }
    historyIdx = -1;

    if (mode === 'cli') {
      if (trimmed === '/new' || trimmed === '/clear') {
        await fetch('/api/cli/reset', {
          method: 'POST',
          credentials: 'same-origin',
          headers: REQ_HEADERS,
          body: JSON.stringify({ provider }),
        }).catch(() => {});
        return;
      }
      if (trimmed.startsWith('/cd ')) {
        const target = trimmed.slice(4).trim();
        const res = await fetch('/api/cli/cwd', {
          method: 'POST',
          credentials: 'same-origin',
          headers: REQ_HEADERS,
          body: JSON.stringify({ provider, cwd: target }),
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json();
          if (data.ok && data.cwd) {
            cliState[provider].cwd = data.cwd;
            appendCliEventNode({ kind: 'status', text: `Working directory set to ${data.cwd}` });
            updateHeaderUI();
          }
        }
        return;
      }

      ensureCliStream();
      const res = await fetch('/api/cli/send', {
        method: 'POST',
        credentials: 'same-origin',
        headers: REQ_HEADERS,
        body: JSON.stringify({ provider, prompt: trimmed }),
      }).catch(() => null);
      if (res && !res.ok) {
        try {
          const err = await res.json();
          appendCliEventNode({ kind: 'error', text: err.error || 'Failed to run CLI' });
        } catch {
          appendCliEventNode({ kind: 'error', text: 'CLI request rejected. Reload page (Ctrl+R).' });
        }
      }
      return;
    }

    // PowerShell mode
    if (trimmed.toLowerCase() === 'cls' || trimmed.toLowerCase() === 'clear') {
      shellBacklog.length = 0;
      outputEl.replaceChildren();
      if (shellId) {
        await fetch('/api/term/clear', {
          method: 'POST',
          credentials: 'same-origin',
          headers: REQ_HEADERS,
          body: JSON.stringify({ id: shellId }),
        }).catch(() => {});
      }
      return;
    }

    const ready = await ensureShellSession();
    if (!ready || !shellId) return;
    await fetch('/api/term/input', {
      method: 'POST',
      credentials: 'same-origin',
      headers: REQ_HEADERS,
      body: JSON.stringify({ id: shellId, command: raw }),
    }).catch(() => {});
  });

  inputEl.addEventListener('keydown', (e) => {
    const hist = historyByMode[mode];
    if (e.key === 'ArrowUp') {
      if (!hist.length) return;
      e.preventDefault();
      historyIdx = Math.min(hist.length - 1, historyIdx + 1);
      inputEl.value = hist[historyIdx];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx <= 0) {
        historyIdx = -1;
        inputEl.value = '';
      } else {
        historyIdx--;
        inputEl.value = hist[historyIdx];
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      outputEl.replaceChildren();
    }
  });

  outputEl.addEventListener('click', () => {
    const sel = window.getSelection();
    if (!sel || sel.toString().length === 0) inputEl.focus();
  });

  if (btnStop) {
    btnStop.addEventListener('click', async () => {
      await fetch('/api/cli/stop', {
        method: 'POST',
        credentials: 'same-origin',
        headers: REQ_HEADERS,
        body: JSON.stringify({ provider }),
      }).catch(() => {});
      inputEl.focus();
    });
  }

  if (btnNew) {
    btnNew.addEventListener('click', async () => {
      await fetch('/api/cli/reset', {
        method: 'POST',
        credentials: 'same-origin',
        headers: REQ_HEADERS,
        body: JSON.stringify({ provider }),
      }).catch(() => {});
      inputEl.focus();
    });
  }

  if (btnClear) {
    btnClear.addEventListener('click', async () => {
      outputEl.replaceChildren();
      if (mode === 'shell') {
        shellBacklog.length = 0;
        if (shellId) {
          await fetch('/api/term/clear', {
            method: 'POST',
            credentials: 'same-origin',
            headers: REQ_HEADERS,
            body: JSON.stringify({ id: shellId }),
          }).catch(() => {});
        }
      } else {
        cliState[provider].events = [];
      }
      inputEl.focus();
    });
  }

  if (btnRestart) {
    btnRestart.addEventListener('click', async () => {
      try {
        const res = await fetch('/api/term/restart', {
          method: 'POST',
          credentials: 'same-origin',
          headers: REQ_HEADERS,
          body: JSON.stringify({ id: shellId || '' }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.ok && data.id) {
            shellCwd = data.cwd || '';
            shellAlive = Boolean(data.alive);
            connectShellStream(data.id);
          }
        }
      } catch {}
      inputEl.focus();
    });
  }

  if (resizer) {
    let dragging = false;
    let startY = 0;
    let startH = 220;

    resizer.addEventListener('mousedown', (e) => {
      dragging = true;
      startY = e.clientY;
      startH = drawer.getBoundingClientRect().height;
      document.body.style.cursor = 'ns-resize';
      e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const delta = startY - e.clientY;
      const nextH = Math.max(130, Math.min(window.innerHeight * 0.65, startH + delta));
      drawer.style.height = `${Math.round(nextH)}px`;
      triggerResize();
    });

    window.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      document.body.style.cursor = '';
      triggerResize();
    });
  }

  updateHeaderUI();
  return { setOpen, setProvider, isOpen: () => isOpen };
}
