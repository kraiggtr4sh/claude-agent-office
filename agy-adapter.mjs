export const AGY_TOOL_MAP = {
  run_command: 'Bash',
  read_file: 'Read',
  view_file: 'Read',
  write_file: 'Write',
  write_to_file: 'Write',
  edit_file: 'Edit',
  replace_file_content: 'Edit',
  multi_replace_file_content: 'Edit',
  grep_search: 'Grep',
  find_by_name: 'Glob',
  list_dir: 'Glob',
  search_web: 'WebSearch',
  read_url_content: 'WebFetch',
  invoke_subagent: 'Agent',
  run_workflow: 'Workflow',
  send_message: 'SendMessage',
  swarm: 'SendMessage',
  ask_question: 'AskUserQuestion',
  exit_plan_mode: 'ExitPlanMode',
  update_steps: 'EnterPlanMode',
};

function unwrapArg(val) {
  if (typeof val !== 'string') return val;
  if (val.length >= 2 && val.startsWith('"') && val.endsWith('"')) {
    try { return JSON.parse(val); } catch { return val.slice(1, -1); }
  }
  return val;
}

export function mapAgyTool(name, args) {
  const rawName = String(name || '');
  let tool = AGY_TOOL_MAP[rawName];
  if (!tool && rawName.startsWith('browser_')) {
    tool = 'WebFetch';
  }
  if (!tool) {
    tool = rawName;
  }

  const a = args && typeof args === 'object' ? args : {};
  const input = {};

  const filePath = unwrapArg(a.Path || a.AbsolutePath || a.TargetFile);
  if (filePath !== undefined && filePath !== '') input.file_path = filePath;

  const command = unwrapArg(a.CommandLine);
  if (command !== undefined && command !== '') input.command = command;

  const query = unwrapArg(a.query);
  if (query !== undefined && query !== '') input.query = query;

  const url = unwrapArg(a.Url || a.url);
  if (url !== undefined && url !== '') input.url = url;

  const description = unwrapArg(a.toolSummary || a.Role || a.Description);
  if (description !== undefined && description !== '') input.description = description;

  return { tool, input };
}

export function isAgyPayload(p) {
  return Boolean(p && typeof p === 'object' && (p.conversationId || p.hookEventName));
}

export function normalizeAgyHook(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  let hookEvent = p.hookEvent || p.hookEventName || '';
  if (hookEvent === 'PostToolUse' && p.error) {
    hookEvent = 'PostToolUseFailure';
  }

  let prompt;
  if (hookEvent === 'PreInvocation') {
    if (!p.invocationNum || Number(p.invocationNum) <= 1) {
      hookEvent = 'UserPromptSubmit';
      prompt = p.lastUserInput || '';
    } else {
      hookEvent = 'Thinking';
    }
  }

  const normalized = {
    hookEvent,
    session_id: p.conversationId || 'local-session',
    cwd: p.cwd || p.workspacePaths?.[0] || '',
    _agy: true,
  };

  if (prompt !== undefined) {
    normalized.prompt = prompt;
  }

  if (p.toolCall && typeof p.toolCall === 'object') {
    const { tool, input } = mapAgyTool(p.toolCall.name, p.toolCall.args);
    normalized.tool_name = tool;
    normalized.tool_input = input;
  }

  return normalized;
}
