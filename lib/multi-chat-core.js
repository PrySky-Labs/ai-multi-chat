'use strict';

/**
 * Multi Chat — Zero-Dependency Local Multi-Agent Core (PrySky Labs)
 * Safely discovers and invokes local AI coding CLIs (Claude Code, OpenAI Codex,
 * GitHub Copilot CLI, Google Gemini CLI), local Ollama, and user-configured
 * OpenAI-compatible HTTPS endpoints (OpenRouter, DeepSeek, Groq) with zero
 * credential scraping and strict unsafe-flag blocking.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const https = require('https');
const { spawn } = require('child_process');

const IS_WIN = process.platform === 'win32';
const GROK_MODELS = ['grok-code-fast-1', 'grok-4', 'grok-3', 'grok-3-fast', 'grok-3-mini'];
const CLAUDE_MODELS = ['claude-sonnet-5-6', 'claude-opus-5-6', 'claude-haiku-4-5'];
const KIRO_EXTENSION_IDS = ['kiro.kiro-for-vscode', 'kiro.kiroagent'];

const FORBIDDEN_ARG_PATTERNS = [
  /--dangerously-skip-permissions/i,
  /--dangerously-bypass-approvals-and-sandbox/i,
  /^--yolo$/i,
  /^--allow-all$/i,
  /^bypassPermissions$/i
];

function assertSafeArgs(args) {
  for (const a of args) {
    const s = String(a || '');
    for (const rx of FORBIDDEN_ARG_PATTERNS) {
      if (rx.test(s)) throw new Error(`Blocked unsafe CLI flag: ${s}`);
    }
  }
}

function isKnownEditorShim(fullPath) {
  const norm = String(fullPath || '').toLowerCase().replace(/\\/g, '/');
  return norm.includes('/copilot-shim/') || norm.includes('/globalstorage/github.copilot-chat/copilotcli/');
}

function getPlatformDataRoots(opts = {}) {
  const home = opts.homeDir || os.homedir();
  const appData = opts.appDataDir || process.env.APPDATA || (
    IS_WIN
      ? path.join(home, 'AppData', 'Roaming')
      : (process.platform === 'darwin'
          ? path.join(home, 'Library', 'Application Support')
          : path.join(home, '.config'))
  );
  const localAppData = opts.localAppDataDir || process.env.LOCALAPPDATA || (
    IS_WIN ? path.join(home, 'AppData', 'Local') : appData
  );
  return { home, appData, localAppData };
}

function detectHostEnvironment(opts = {}) {
  const { home, appData, localAppData } = getPlatformDataRoots(opts);
  const rawAppName = String(opts.appName !== undefined ? opts.appName : (process.env.TERM_PROGRAM || ''));
  const rawExecPath = String(opts.execPath !== undefined ? opts.execPath : (process.execPath || ''));
  const workspaceDir = opts.workspaceDir || process.cwd();
  const appLower = rawAppName.toLowerCase();
  const execLower = rawExecPath.replace(/\\/g, '/').toLowerCase();
  const envObj = opts.env || process.env;

  let hostId = 'cli';
  let hostLabel = 'CLI / MCP';
  if (appLower.includes('grok') || execLower.includes('/grok build/') || execLower.includes('/grok/') || Boolean(envObj.GROK_BUILD)) {
    hostId = 'grok-build';
    hostLabel = 'Grok Build';
  } else if (appLower.includes('cursor') || execLower.includes('/cursor/')) {
    hostId = 'cursor';
    hostLabel = 'Cursor';
  } else if (appLower.includes('antigravity') || execLower.includes('/antigravity')) {
    hostId = 'antigravity';
    hostLabel = 'Antigravity';
  } else if (appLower.includes('windsurf') || appLower.includes('devin')) {
    hostId = 'windsurf';
    hostLabel = 'Windsurf';
  } else if (appLower.includes('trae')) {
    hostId = 'trae';
    hostLabel = 'Trae';
  } else if (appLower.includes('kiro') || execLower.includes('/kiro/')) {
    hostId = 'kiro';
    hostLabel = 'Kiro';
  } else if (appLower.includes('vscode') || appLower.includes('visual studio code')) {
    hostId = 'vscode';
    hostLabel = 'VS Code';
  }

  const grokPaths = [
    path.join(home, '.grok'),
    path.join(appData, 'Grok Build'),
    path.join(appData, 'Grok'),
    path.join(localAppData, 'Grok Build'),
    path.join(localAppData, 'Grok'),
    path.join(localAppData, 'Programs', 'Grok Build'),
    path.join(localAppData, 'Programs', 'Grok')
  ].filter((p) => { try { return fs.existsSync(p); } catch (_) { return false; } });

  const cursorPaths = [
    path.join(home, '.cursor'),
    path.join(appData, 'Cursor'),
    path.join(localAppData, 'Programs', 'cursor')
  ].filter((p) => { try { return fs.existsSync(p); } catch (_) { return false; } });

  const kiroStoragePaths = [];
  for (const editorFolder of ['Code', 'Grok Build', 'Grok', 'Cursor', 'Kiro', 'Antigravity', 'Windsurf', 'VSCodium']) {
    const gsRoot = path.join(appData, editorFolder, 'User', 'globalStorage');
    for (const kid of KIRO_EXTENSION_IDS) {
      const candidate = path.join(gsRoot, kid);
      try {
        if (fs.existsSync(candidate) && !kiroStoragePaths.includes(candidate)) {
          kiroStoragePaths.push(candidate);
        }
      } catch (_) {}
    }
  }
  const dotKiro = path.join(home, '.kiro');
  const hasDotKiro = (() => { try { return fs.existsSync(dotKiro); } catch (_) { return false; } })();
  const wsKiro = workspaceDir ? path.join(workspaceDir, '.kiro') : '';
  const hasWsKiro = Boolean(wsKiro && (() => { try { return fs.existsSync(wsKiro); } catch (_) { return false; } })());

  return {
    hostId,
    hostLabel,
    grokBuildDetected: hostId === 'grok-build' || grokPaths.length > 0,
    grokPaths,
    cursorDetected: hostId === 'cursor' || cursorPaths.length > 0,
    cursorPaths,
    kiroDetected: kiroStoragePaths.length > 0 || hasDotKiro || hasWsKiro,
    kiroStoragePaths,
    grokModels: GROK_MODELS.slice()
  };
}

function findExecutableOnPath(baseName) {
  const pathEnv = process.env.PATH || '';
  const dirs = pathEnv.split(path.delimiter).filter(Boolean);
  const { home, appData, localAppData } = getPlatformDataRoots();
  const extraDirs = [
    process.env.DSH_HOME ? path.join(process.env.DSH_HOME, 'bin') : null,
    path.join(home, '.dsh', 'bin'),
    path.join(home, '.local', 'bin'),
    path.join(home, '.opencode', 'bin'),
    path.join(home, '.bun', 'bin'),
    path.join(home, '.grok', 'bin'),
    path.join(home, '.cursor', 'bin'),
    path.join(home, '.kiro', 'bin')
  ].filter(Boolean);
  if (IS_WIN) {
    extraDirs.push(
      path.join(appData, 'npm'),
      path.join(localAppData, 'Programs', 'Grok Build', 'resources', 'app', 'bin'),
      path.join(localAppData, 'Programs', 'Grok', 'resources', 'app', 'bin'),
      path.join(localAppData, 'Programs', 'cursor', 'resources', 'app', 'bin'),
      path.join(localAppData, 'Programs', 'Kiro', 'resources', 'app', 'bin')
    );
  }
  for (const extra of extraDirs.reverse()) {
    if (!dirs.includes(extra)) dirs.unshift(extra);
  }
  const exts = IS_WIN ? ['.exe', '.cmd', '.bat', '.js', ''] : ['', '.js'];
  for (const d of dirs) {
    for (const ext of exts) {
      const candidate = path.join(d, baseName + ext);
      try {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile() && !isKnownEditorShim(candidate)) {
          return candidate;
        }
      } catch (_) {}
    }
  }
  return null;
}

function resolveNpmNodeScript(cmdPath, engineId) {
  if (!IS_WIN || !/\.(cmd|bat)$/i.test(cmdPath)) return null;
  const dir = path.dirname(cmdPath);
  const map = {
    codex: path.join(dir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js'),
    copilot: path.join(dir, 'node_modules', '@github', 'copilot', 'npm-loader.js'),
    gemini: path.join(dir, 'node_modules', '@google', 'gemini-cli', 'dist', 'index.js'),
    dsh: path.join(dir, 'node_modules', '@deepseek-ai', 'dsh', 'bin', 'dsh.js')
  };
  const target = map[engineId];
  if (target && fs.existsSync(target)) return target;
  try {
    const raw = fs.readFileSync(cmdPath, 'utf8');
    const match = raw.match(/"(?:%~?dp0%?)\\([^"]+\.(?:js|mjs|cjs))"/i);
    if (match && match[1]) {
      const resolved = path.resolve(dir, match[1]);
      if (fs.existsSync(resolved)) return resolved;
    }
  } catch (_) {}
  return null;
}

function detectCliEngine(engineId) {
  const binPath = findExecutableOnPath(engineId);
  if (!binPath) return { id: engineId, found: false, command: null, preArgs: [], binPath: null };
  if (/\.(?:js|mjs|cjs)$/i.test(binPath)) {
    return { id: engineId, found: true, command: process.execPath, preArgs: [binPath], binPath };
  }
  const jsEntry = resolveNpmNodeScript(binPath, engineId);
  if (jsEntry) return { id: engineId, found: true, command: process.execPath, preArgs: [jsEntry], binPath: jsEntry };
  return { id: engineId, found: true, command: binPath, preArgs: [], binPath };
}

function probeOllama(endpoint = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434') {
  return new Promise((resolve) => {
    let u;
    try { u = new URL('/api/tags', endpoint); } catch (_) { return resolve({ alive: false, models: [] }); }
    const client = u.protocol === 'https:' ? https : http;
    const req = client.get(u, { timeout: 1500 }, (res) => {
      let buf = '';
      res.on('data', (c) => { buf += c; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            const j = JSON.parse(buf);
            const models = Array.isArray(j.models) ? j.models.map((m) => m.name) : [];
            return resolve({ alive: true, models });
          } catch (_) {}
        }
        resolve({ alive: false, models: [] });
      });
    });
    req.on('error', () => resolve({ alive: false, models: [] }));
    req.on('timeout', () => { req.destroy(); resolve({ alive: false, models: [] }); });
  });
}

async function listAvailableAgents() {
  const claude = detectCliEngine('claude');
  const codex = detectCliEngine('codex');
  const copilot = detectCliEngine('copilot');
  const gemini = detectCliEngine('gemini');
  const opencode = detectCliEngine('opencode');
  const dsh = detectCliEngine('dsh');
  const ollama = await probeOllama();
  const customKey = Boolean(
    process.env.XAI_API_KEY ||
    process.env.GROK_API_KEY ||
    process.env.ANTHROPIC_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    process.env.DEEPSEEK_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.MULTI_CHAT_API_KEY
  );

  return [
    { id: 'claude', label: 'Claude Code', detected: claude.found, path: claude.binPath },
    { id: 'codex', label: 'OpenAI Codex', detected: codex.found, path: codex.binPath },
    { id: 'copilot', label: 'GitHub Copilot CLI', detected: copilot.found, path: copilot.binPath },
    { id: 'gemini', label: 'Google Gemini CLI', detected: gemini.found, hasApiKey: Boolean(process.env.GEMINI_API_KEY), path: gemini.binPath },
    { id: 'opencode', label: 'OpenCode CLI', detected: opencode.found, path: opencode.binPath },
    { id: 'dsh', label: 'DeepSeek Harness (DSH)', detected: dsh.found, path: dsh.binPath },
    { id: 'ollama', label: 'Ollama (Local)', detected: ollama.alive, models: ollama.models.slice(0, 6) },
    { id: 'custom', label: 'Custom API (xAI Grok / OpenRouter / DeepSeek / Groq)', detected: customKey }
  ];
}

function parseJsonLines(agentId, stdout) {
  const chunks = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    let obj;
    try { obj = JSON.parse(line); } catch (_) { continue; }
    if (agentId === 'claude') {
      if (obj.type === 'assistant' && obj.message && Array.isArray(obj.message.content)) {
        for (const b of obj.message.content) {
          if (b && b.type === 'text' && b.text) chunks.push(b.text);
        }
      } else if (obj.type === 'result' && typeof obj.result === 'string' && chunks.length === 0) {
        chunks.push(obj.result);
      }
    } else if (agentId === 'codex') {
      if (obj.type === 'item.completed' && obj.item && obj.item.type === 'agent_message' && obj.item.text) {
        chunks.push(obj.item.text);
      }
    } else if (agentId === 'copilot') {
      if (obj.type === 'assistant.message' && obj.data && typeof obj.data.content === 'string' && obj.data.content) {
        chunks.push(obj.data.content);
      }
    } else if (agentId === 'gemini') {
      if (obj.type === 'message' && obj.role === 'assistant' && obj.content) {
        chunks.push(obj.content);
      }
    } else if (agentId === 'opencode' || agentId === 'dsh') {
      if (obj.type === 'text') {
        const txt = typeof obj.text === 'string' ? obj.text : (obj.part && typeof obj.part.text === 'string' ? obj.part.text : '');
        if (txt) chunks.push(txt);
      } else if (obj.type === 'message' && obj.role === 'assistant' && typeof obj.content === 'string' && obj.content) {
        chunks.push(obj.content);
      } else if (obj.type === 'error') {
        const errObj = obj.error || {};
        const errMsg = (errObj.data && errObj.data.message) || errObj.message || (typeof obj.error === 'string' ? obj.error : `${agentId} CLI error`);
        throw new Error(String(errMsg));
      }
    }
  }
  return chunks.join('\n').trim();
}

function buildOpenCodePermissionJson(effectiveMode) {
  if (effectiveMode !== 'write') {
    return JSON.stringify({
      '*': 'allow',
      edit: 'deny',
      write: 'deny',
      patch: 'deny',
      bash: 'deny',
      external_directory: 'deny'
    });
  }
  return JSON.stringify({
    '*': 'allow',
    bash: 'deny',
    external_directory: 'deny'
  });
}

function callHttpChat({ endpointUrl, model, apiKey, prompt, isOllama = false, timeoutMs = 90000 }) {
  return new Promise((resolve, reject) => {
    const u = new URL(endpointUrl);
    const body = JSON.stringify({
      model,
      stream: false,
      messages: [{ role: 'user', content: prompt }]
    });
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body, 'utf8'),
      'User-Agent': 'PrySky-MultiChat/1.1'
    };
    if (!isOllama && apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const client = u.protocol === 'https:' ? https : http;
    const req = client.request(u, { method: 'POST', headers, timeout: timeoutMs }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(parts).toString('utf8');
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`HTTP ${res.statusCode}: ${raw.slice(0, 240)}`));
        }
        try {
          const j = JSON.parse(raw);
          const text = isOllama
            ? (j.message && j.message.content) || j.response || ''
            : (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
          resolve(text.trim());
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('HTTP request timed out')); });
    req.write(body);
    req.end();
  });
}

async function askGuestAgent({ agent, prompt, contextSummary = '', cwd = process.cwd(), mode = 'read', model = '' }) {
  const fullPrompt = contextSummary
    ? `=== SHARED ROOM CONTEXT ===\n${contextSummary.trim()}\n=== END CONTEXT ===\n\n${prompt}`
    : prompt;

  if (agent === 'ollama') {
    const host = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
    const u = new URL('/api/chat', host).toString();
    return callHttpChat({
      endpointUrl: u,
      model: model || process.env.OLLAMA_MODEL || 'qwen2.5-coder:7b',
      apiKey: '',
      prompt: fullPrompt,
      isOllama: true
    });
  }

  if (agent === 'custom') {
    let endpoint = process.env.MULTI_CHAT_ENDPOINT || '';
    let apiKey = process.env.MULTI_CHAT_API_KEY || '';
    let defaultModel = model || process.env.MULTI_CHAT_MODEL || '';
    if (!apiKey && (process.env.XAI_API_KEY || process.env.GROK_API_KEY)) {
      apiKey = process.env.XAI_API_KEY || process.env.GROK_API_KEY;
      endpoint = endpoint || 'https://api.x.ai/v1/chat/completions';
      defaultModel = defaultModel || 'grok-code-fast-1';
    } else if (!apiKey && process.env.ANTHROPIC_API_KEY) {
      apiKey = process.env.ANTHROPIC_API_KEY;
      endpoint = endpoint || 'https://api.anthropic.com/v1/chat/completions';
      defaultModel = defaultModel || 'claude-sonnet-5-6';
    } else if (!apiKey && process.env.OPENROUTER_API_KEY) {
      apiKey = process.env.OPENROUTER_API_KEY;
      endpoint = endpoint || 'https://openrouter.ai/api/v1/chat/completions';
      defaultModel = defaultModel || 'deepseek/deepseek-chat';
    } else if (!apiKey && process.env.DEEPSEEK_API_KEY) {
      apiKey = process.env.DEEPSEEK_API_KEY;
      endpoint = endpoint || 'https://api.deepseek.com/chat/completions';
      defaultModel = defaultModel || 'deepseek-chat';
    } else if (!apiKey && process.env.GROQ_API_KEY) {
      apiKey = process.env.GROQ_API_KEY;
      endpoint = endpoint || 'https://api.groq.com/openai/v1/chat/completions';
      defaultModel = defaultModel || 'llama-3.3-70b-versatile';
    }
    if (!apiKey) {
      throw new Error('Set XAI_API_KEY, GROK_API_KEY, ANTHROPIC_API_KEY, OPENROUTER_API_KEY, DEEPSEEK_API_KEY, GROQ_API_KEY, or MULTI_CHAT_API_KEY to query a custom API guest.');
    }
    return callHttpChat({
      endpointUrl: endpoint || 'https://openrouter.ai/api/v1/chat/completions',
      model: defaultModel || 'deepseek/deepseek-chat',
      apiKey,
      prompt: fullPrompt,
      isOllama: false
    });
  }

  const det = detectCliEngine(agent);
  if (!det.found) {
    throw new Error(`Agent CLI '${agent}' is not installed on PATH.`);
  }

  const realCwd = fs.existsSync(cwd)
    ? (fs.realpathSync.native ? fs.realpathSync.native(cwd) : fs.realpathSync(cwd))
    : process.cwd();

  const effectiveMode = mode === 'write' ? 'write' : 'read';
  let args = [];
  if (agent === 'claude') {
    args = ['-p', '--output-format', 'stream-json', '--verbose'];
    const claudeModel = String(model || '').trim();
    if (claudeModel && /^[A-Za-z0-9][A-Za-z0-9._:-]{2,80}$/.test(claudeModel)) {
      args.push('--model', String(claudeModel));
    }
    if (effectiveMode === 'read') args.push('--permission-mode', 'plan');
    else args.push('--permission-mode', 'acceptEdits', '--disallowedTools', 'Bash');
  } else if (agent === 'codex') {
    args = ['exec', '--json', '--skip-git-repo-check', '-C', realCwd];
    if (effectiveMode === 'read') args.push('--sandbox', 'read-only', '-c', 'approval_policy="never"');
    else args.push('--approve-for-me');
    args.push('-');
  } else if (agent === 'copilot') {
    args = ['-p', fullPrompt, '--output-format', 'json', '--no-auto-update'];
    if (effectiveMode === 'read') args.push('--disable-builtin-mcps');
    else args.push('--allow-tool=write');
  } else if (agent === 'gemini') {
    args = ['-p', fullPrompt, '--output-format', 'stream-json'];
    if (effectiveMode === 'read') args.push('--approval-mode', 'plan');
    else args.push('--approval-mode', 'auto_edit');
  } else if (agent === 'opencode') {
    args = ['run', '--format', 'json'];
  } else if (agent === 'dsh') {
    args = ['--profile', 'headless'];
  } else {
    throw new Error(`Unsupported agent '${agent}'.`);
  }

  assertSafeArgs(args);

  return new Promise((resolve, reject) => {
    const useShell = IS_WIN && /\.(cmd|bat)$/i.test(det.command);
    const childEnv = Object.assign({}, process.env, { NO_COLOR: '1', CI: '1' });
    if (agent === 'opencode') {
      childEnv.OPENCODE_PERMISSION = buildOpenCodePermissionJson(effectiveMode);
    }
    const child = spawn(det.command, [...det.preArgs, ...args], {
      cwd: realCwd,
      env: childEnv,
      shell: useShell,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill(); } catch (_) {}
      reject(new Error(`${agent} timed out after 120s`));
    }, 120000);

    child.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    child.on('error', (err) => { clearTimeout(timer); reject(err); });
    child.on('close', (code) => {
      clearTimeout(timer);
      let parsed = '';
      try {
        parsed = parseJsonLines(agent, stdout);
      } catch (parseErr) {
        return reject(parseErr);
      }
      if (parsed) return resolve(parsed);
      if (code !== 0) return reject(new Error(`${agent} exited with code ${code}: ${(stderr || stdout).slice(0, 300)}`));
      resolve(stdout.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '').trim());
    });

    if (agent === 'claude' || agent === 'codex' || agent === 'opencode' || agent === 'dsh') {
      child.stdin.write(fullPrompt);
    }
    child.stdin.end();
  });
}

module.exports = {
  GROK_MODELS,
  CLAUDE_MODELS,
  KIRO_EXTENSION_IDS,
  isKnownEditorShim,
  detectHostEnvironment,
  findExecutableOnPath,
  resolveNpmNodeScript,
  detectCliEngine,
  buildOpenCodePermissionJson,
  parseJsonLines,
  assertSafeArgs,
  listAvailableAgents,
  askGuestAgent
};
