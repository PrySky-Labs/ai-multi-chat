#!/usr/bin/env node
'use strict';

const path = require('path');
const core = require('../lib/multi-chat-core');

const args = process.argv.slice(2);
const cmd = (args[0] || 'agents').toLowerCase();

if (cmd === 'mcp') {
  require(path.join(__dirname, '..', 'mcp', 'server.js'));
} else if (cmd === 'agents' || cmd === 'status') {
  core.listAvailableAgents().then((list) => {
    console.log('Multi Chat (by PrySky Labs) — Detected Local AI Agents:');
    for (const a of list) {
      console.log(`  [${a.detected ? 'READY' : '  -  '}] ${a.label} (${a.id})`);
    }
  });
} else if (cmd === 'review' && args[1] && args[2]) {
  core.askGuestAgent({
    agent: args[1],
    prompt: `Perform a read-only Cross-Review on: ${args.slice(2).join(' ')}`,
    mode: 'read'
  }).then((out) => console.log(out)).catch((err) => {
    console.error('Error:', err.message);
    process.exit(1);
  });
} else if (cmd === 'ask' && args[1] && args[2]) {
  core.askGuestAgent({
    agent: args[1],
    prompt: args.slice(2).join(' '),
    mode: 'read'
  }).then((out) => console.log(out)).catch((err) => {
    console.error('Error:', err.message);
    process.exit(1);
  });
} else {
  console.log('Usage:\n  multi-chat agents\n  multi-chat ask <claude|codex|copilot|gemini|opencode|dsh|ollama|custom> "<prompt>"\n  multi-chat review <reviewer> "<plan or diff>"\n  multi-chat mcp');
}
