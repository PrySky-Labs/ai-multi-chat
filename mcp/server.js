#!/usr/bin/env node
'use strict';
/**
 * Zero-dependency MCP Server (`stdio`) for Multi Chat (PrySky Labs)
 *
 * Compatible with both newline-delimited JSON-RPC 2.0 (MCP 2024-11-05 .. 2026-07-28 stdio spec)
 * and Content-Length framed JSON-RPC. Exposes Skills over MCP (`io.modelcontextprotocol/skills`).
 * Never writes non-JSON output to stdout.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const core = require('../lib/multi-chat-core');

const SERVER_INFO = {
  name: 'ai-multi-chat',
  version: '1.1.22'
};

const SKILL_URI = 'skill://multi-chat/SKILL.md';
const SKILL_FILE_PATH = path.resolve(__dirname, '..', 'skills', 'multi-chat', 'SKILL.md');
const SKILL_TTL_MS = 300000;
const SKILL_CACHE_SCOPE = 'public';

function parseSkillFrontmatter(rawText) {
  let name = 'multi-chat';
  let description = 'Bridge and orchestrate locally installed AI coding agents for read-only Cross-Review, second opinions, context handoffs, and parallel multi-agent comparisons.';
  const match = String(rawText || '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (match && match[1]) {
    for (const rawLine of match[1].split(/\r?\n/)) {
      const m = rawLine.match(/^([A-Za-z0-9_-]+)\s*:\s*(.+)$/);
      if (!m) continue;
      const key = m[1].trim();
      const val = m[2].trim().replace(/^(['"])([\s\S]*)\1$/, '$2');
      if (key === 'name' && val) name = val;
      else if (key === 'description' && val) description = val;
    }
  }
  return { name, description };
}

function loadMultiChatSkill() {
  const buf = fs.readFileSync(SKILL_FILE_PATH);
  const skillRawText = buf.toString('utf8');
  const hex = crypto.createHash('sha256').update(buf).digest('hex');
  const digest = `sha256:${hex}`;
  const size = buf.byteLength;
  const { name, description } = parseSkillFrontmatter(skillRawText);
  const resources = [{ uri: SKILL_URI, digest, size }];
  return {
    uri: SKILL_URI,
    name,
    description,
    skillRawText,
    digest,
    size,
    listItem: {
      uri: SKILL_URI,
      frontmatter: { name, description },
      resources
    },
    detailItem: {
      uri: SKILL_URI,
      frontmatter: { name, description },
      text: skillRawText,
      digest,
      size,
      resources
    }
  };
}

const TOOLS = [
  {
    name: 'multi_chat_list_agents',
    description: 'Detect all local AI coding agents, host IDE environment (incl. Grok Build, Cursor, Antigravity, Kiro for VS Code), and endpoints available on this machine (Claude Code, OpenAI Codex, GitHub Copilot CLI, Google Gemini CLI, OpenCode CLI, DeepSeek Harness (DSH), local Ollama, and custom xAI Grok/OpenRouter/DeepSeek/Groq API keys) with zero credential access.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    }
  },
  {
    name: 'multi_chat_ask_agent',
    description: 'Send a prompt (with optional shared room context summary) to a chosen rival AI agent (claude, codex, copilot, gemini, opencode, dsh, ollama, or custom) using the user\'s own installed CLI or API key.',
    inputSchema: {
      type: 'object',
      properties: {
        agent: {
          type: 'string',
          enum: ['claude', 'codex', 'copilot', 'gemini', 'opencode', 'dsh', 'ollama', 'custom'],
          description: 'Target guest agent ID.'
        },
        prompt: {
          type: 'string',
          description: 'Task or question for the selected agent.'
        },
        contextSummary: {
          type: 'string',
          description: 'Optional compact summary of prior conversation context in the shared room.'
        },
        mode: {
          type: 'string',
          enum: ['read', 'write'],
          description: 'Execution permission mode: "read" (safe read-only advice, default) or "write" (file edits without shell).'
        },
        cwd: {
          type: 'string',
          description: 'Optional workspace directory path.'
        }
      },
      required: ['agent', 'prompt'],
      additionalProperties: false
    }
  },
  {
    name: 'multi_chat_cross_review',
    description: 'Run a strict read-only Cross-Review (second opinion) on a plan, code snippet, or diff using a rival installed AI agent without modifying any workspace files.',
    inputSchema: {
      type: 'object',
      properties: {
        reviewer: {
          type: 'string',
          enum: ['claude', 'codex', 'copilot', 'gemini', 'opencode', 'dsh', 'ollama', 'custom'],
          description: 'Rival AI agent to perform the read-only review.'
        },
        proposalOrDiff: {
          type: 'string',
          description: 'The architecture plan, implementation summary, or git diff to audit.'
        },
        focus: {
          type: 'string',
          description: 'Optional review focus (e.g. race conditions, security, edge cases).'
        },
        cwd: {
          type: 'string',
          description: 'Optional workspace directory path.'
        }
      },
      required: ['reviewer', 'proposalOrDiff'],
      additionalProperties: false
    }
  },
  {
    name: 'multi_chat_ask_parallel',
    description: 'Query 2 or 3 rival AI agents simultaneously in strict read-only mode on the same architectural or debugging question and return their side-by-side comparison.',
    inputSchema: {
      type: 'object',
      properties: {
        agents: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['claude', 'codex', 'copilot', 'gemini', 'opencode', 'dsh', 'ollama', 'custom']
          },
          minItems: 2,
          maxItems: 3,
          description: '2 or 3 agent IDs to query in parallel.'
        },
        prompt: {
          type: 'string',
          description: 'Question or design problem to ask all selected agents.'
        },
        cwd: {
          type: 'string',
          description: 'Optional workspace directory path.'
        }
      },
      required: ['agents', 'prompt'],
      additionalProperties: false
    }
  }
];

async function callTool(name, args) {
  if (name === 'multi_chat_list_agents') {
    const list = await core.listAvailableAgents();
    const envInfo = typeof core.detectHostEnvironment === 'function' ? core.detectHostEnvironment() : null;
    const lines = ['Multi Chat — Local AI Guest Roster:', ''];
    if (envInfo) {
      const companions = [];
      if (envInfo.grokBuildDetected) companions.push('Grok Build');
      if (envInfo.cursorDetected) companions.push('Cursor');
      if (envInfo.kiroDetected) companions.push('Kiro / Kiro for VS Code');
      lines.push(`Host Context: ${envInfo.hostLabel}${companions.length ? ` (detected local ecosystems: ${companions.join(', ')})` : ''}`);
      lines.push('');
    }
    for (const a of list) {
      const st = a.detected ? 'READY / DETECTED' : 'Not detected';
      const extra = a.models && a.models.length ? ` (models: ${a.models.join(', ')})` : '';
      lines.push(`- ${a.label} [${a.id}]: ${st}${extra}`);
    }
    return lines.join('\n');
  }

  if (name === 'multi_chat_ask_agent') {
    const reply = await core.askGuestAgent({
      agent: args.agent,
      prompt: args.prompt,
      contextSummary: args.contextSummary || '',
      mode: args.mode === 'write' ? 'write' : 'read',
      cwd: args.cwd || process.cwd()
    });
    return `[${String(args.agent).toUpperCase()}]\n${reply}`;
  }

  if (name === 'multi_chat_cross_review') {
    const reviewPrompt = [
      'Perform a strict READ-ONLY Cross-Review (independent second opinion) on the following plan or code changes.',
      'Do NOT modify any files. Identify concrete logic bugs, missing edge cases, race conditions, or security issues concisely.',
      args.focus ? `Focus area: ${args.focus}` : '',
      '',
      '--- PROPOSAL / DIFF TO AUDIT ---',
      args.proposalOrDiff,
      '--- END ---'
    ].filter(Boolean).join('\n');

    const reply = await core.askGuestAgent({
      agent: args.reviewer,
      prompt: reviewPrompt,
      mode: 'read',
      cwd: args.cwd || process.cwd()
    });
    return `[CROSS-REVIEW by ${String(args.reviewer).toUpperCase()} · Read-Only]\n${reply}`;
  }

  if (name === 'multi_chat_ask_parallel') {
    const targets = Array.isArray(args.agents) ? args.agents.slice(0, 3) : [];
    if (targets.length < 2) throw new Error('Provide 2 or 3 agent IDs.');
    const settled = await Promise.allSettled(
      targets.map((ag) => core.askGuestAgent({
        agent: ag,
        prompt: args.prompt,
        mode: 'read',
        cwd: args.cwd || process.cwd()
      }))
    );
    return targets.map((ag, idx) => {
      const r = settled[idx];
      return r.status === 'fulfilled'
        ? `### ${ag.toUpperCase()} (Read-Only)\n${r.value}`
        : `### ${ag.toUpperCase()} (Unavailable)\n${r.reason && r.reason.message ? r.reason.message : String(r.reason)}`;
    }).join('\n\n---\n\n');
  }

  throw new Error(`Unknown tool: ${name}`);
}

let useContentLengthFraming = false;

function sendJsonRpc(obj) {
  const json = JSON.stringify(obj);
  if (useContentLengthFraming) {
    const len = Buffer.byteLength(json, 'utf8');
    process.stdout.write(`Content-Length: ${len}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

async function handleRequest(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;
  if (id === undefined || id === null) return;

  try {
    if (method === 'initialize') {
      const clientProto = (params && params.protocolVersion) || '2024-11-05';
      const supported = ['2026-07-28', '2025-06-18', '2025-03-26', '2024-11-05'];
      const protocolVersion = supported.includes(clientProto) ? clientProto : '2024-11-05';
      sendJsonRpc({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion,
          capabilities: {
            tools: {},
            resources: {},
            extensions: {
              'io.modelcontextprotocol/skills': { directoryRead: false }
            }
          },
          serverInfo: SERVER_INFO
        }
      });
      return;
    }

    if (method === 'ping') {
      sendJsonRpc({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      sendJsonRpc({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    }

    if (method === 'skills/list') {
      const skill = loadMultiChatSkill();
      sendJsonRpc({
        jsonrpc: '2.0',
        id,
        result: {
          resultType: 'complete',
          skills: [skill.listItem],
          ttlMs: SKILL_TTL_MS,
          cacheScope: SKILL_CACHE_SCOPE
        }
      });
      return;
    }

    if (method === 'skills/get') {
      if (params && params.uri === SKILL_URI) {
        const skill = loadMultiChatSkill();
        sendJsonRpc({
          jsonrpc: '2.0',
          id,
          result: {
            resultType: 'complete',
            skill: skill.detailItem,
            ttlMs: SKILL_TTL_MS,
            cacheScope: SKILL_CACHE_SCOPE
          }
        });
      } else {
        sendJsonRpc({
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: 'Unknown skill URI' }
        });
      }
      return;
    }

    if (method === 'resources/list') {
      const skill = loadMultiChatSkill();
      sendJsonRpc({
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            {
              uri: SKILL_URI,
              name: skill.name,
              description: skill.description,
              mimeType: 'text/markdown',
              size: skill.size
            }
          ]
        }
      });
      return;
    }

    if (method === 'resources/templates/list') {
      sendJsonRpc({
        jsonrpc: '2.0',
        id,
        result: {
          resourceTemplates: []
        }
      });
      return;
    }

    if (method === 'resources/read') {
      if (params && params.uri === SKILL_URI) {
        const skill = loadMultiChatSkill();
        sendJsonRpc({
          jsonrpc: '2.0',
          id,
          result: {
            resultType: 'complete',
            contents: [
              {
                uri: SKILL_URI,
                mimeType: 'text/markdown',
                text: skill.skillRawText
              }
            ],
            ttlMs: SKILL_TTL_MS,
            cacheScope: SKILL_CACHE_SCOPE
          }
        });
      } else {
        sendJsonRpc({
          jsonrpc: '2.0',
          id,
          error: { code: -32002, message: 'Resource not found' }
        });
      }
      return;
    }

    if (method === 'tools/call') {
      const toolName = params && params.name;
      const toolArgs = (params && params.arguments) || {};
      try {
        const text = await callTool(toolName, toolArgs);
        sendJsonRpc({
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text }], isError: false }
        });
      } catch (toolErr) {
        sendJsonRpc({
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: `Error: ${toolErr.message || String(toolErr)}` }], isError: true }
        });
      }
      return;
    }

    sendJsonRpc({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` }
    });
  } catch (err) {
    sendJsonRpc({
      jsonrpc: '2.0',
      id,
      error: { code: -32603, message: err && err.message ? err.message : 'Internal error' }
    });
  }
}

let rxBuf = Buffer.alloc(0);
let reqQueue = Promise.resolve();

function enqueueRequest(msg) {
  reqQueue = reqQueue.then(() => handleRequest(msg)).catch(() => {});
}

function drainBuffer() {
  while (rxBuf.length > 0) {
    const headAscii = rxBuf.slice(0, Math.min(rxBuf.length, 32)).toString('ascii');
    if (/^Content-Length:/i.test(headAscii)) {
      useContentLengthFraming = true;
      const sepIdx = rxBuf.indexOf('\r\n\r\n');
      if (sepIdx === -1) return;
      const headerStr = rxBuf.slice(0, sepIdx).toString('ascii');
      const m = headerStr.match(/Content-Length:\s*(\d+)/i);
      if (!m) {
        rxBuf = rxBuf.slice(sepIdx + 4);
        continue;
      }
      const len = Number(m[1]);
      const totalNeeded = sepIdx + 4 + len;
      if (rxBuf.length < totalNeeded) return;
      const bodyStr = rxBuf.slice(sepIdx + 4, totalNeeded).toString('utf8');
      rxBuf = rxBuf.slice(totalNeeded);
      try { enqueueRequest(JSON.parse(bodyStr)); } catch (_) {}
    } else {
      const nlIdx = rxBuf.indexOf(0x0a);
      if (nlIdx === -1) return;
      const lineStr = rxBuf.slice(0, nlIdx).toString('utf8').trim();
      rxBuf = rxBuf.slice(nlIdx + 1);
      if (!lineStr) continue;
      try { enqueueRequest(JSON.parse(lineStr)); } catch (_) {}
    }
  }
}

process.stdin.on('data', (chunk) => {
  rxBuf = Buffer.concat([rxBuf, Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)]);
  drainBuffer();
});
