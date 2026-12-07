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
  return fullPath.toLowerCase().replace(/\\/g, '/').includes('/copilot-shim/');
}

function findExecutableOnPath(baseName) {
  const pathEnv = process.env.PATH || '';
  const dirs = pathEnv.split(path.delimiter).filter(Boolean);
  if (IS_WIN) {
    const home = os.homedir();
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    const localBin = path.join(home, '.local', 'bin');
    const npmBin = path.join(appData, 'npm');
    if (!dirs.includes(localBin)) dirs.unshift(localBin);
    if (!dirs.includes(npmBin)) dirs.unshift(npmBin);
  } else {
    const localBin = path.join(os.homedir(), '.local', 'bin');
    if (!dirs.includes(localBin)) dirs.unshift(localBin);
  }
  const exts = IS_WIN ? ['.exe', '.cmd', '.bat', ''] : [''];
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
    gemini: path.join(dir, 'node_modules', '@google', 'gemini-cli', 'dist', 'index.js')
  };
  const target = map[engineId];
  return target && fs.existsSync(target) ? target : null;
}

function detectCliEngine(engineId) {
  const binPath = findExecutableOnPath(engineId);
  if (!binPath) return { id: engineId, found: false, command: null, preArgs: [], binPath: null };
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
  const ollama = await probeOllama();
  const customKey = Boolean(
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
    { id: 'ollama', label: 'Ollama (Local)', detected: ollama.alive, models: ollama.models.slice(0, 6) },
    { id: 'custom', label: 'Custom API (OpenRouter / DeepSeek / Groq)', detected: customKey }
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
    }
  }
  return chunks.join('\n').trim();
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
      'Content-Length': Buffer.byteLength(body, 'utf8')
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
    if (!apiKey && process.env.OPENROUTER_API_KEY) {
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
      throw new Error('Set OPENROUTER_API_KEY, DEEPSEEK_API_KEY, GROQ_API_KEY, or MULTI_CHAT_API_KEY to query a custom API guest.');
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
  } else {
    throw new Error(`Unsupported agent '${agent}'.`);
  }

  assertSafeArgs(args);

  return new Promise((resolve, reject) => {
    const useShell = IS_WIN && /\.(cmd|bat)$/i.test(det.command);
    const child = spawn(det.command, [...det.preArgs, ...args], {
      cwd: realCwd,
      env: Object.assign({}, process.env, { NO_COLOR: '1', CI: '1' }),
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
      const parsed = parseJsonLines(agent, stdout);
      if (parsed) return resolve(parsed);
      if (code !== 0) return reject(new Error(`${agent} exited with code ${code}: ${(stderr || stdout).slice(0, 300)}`));
      resolve(stdout.trim());
    });

    if (agent === 'claude' || agent === 'codex') {
      child.stdin.write(fullPrompt);
    }
    child.stdin.end();
  });
}

module.exports = {
  assertSafeArgs,
  listAvailableAgents,
  askGuestAgent
};
