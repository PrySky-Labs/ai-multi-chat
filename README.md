**Multi Chat** — unite Claude Code, OpenAI Codex, GitHub Copilot, Gemini, Ollama & custom API keys in one shared workflow with 1-click Cross-Review.

![6 AI Guests](https://img.shields.io/badge/6_AI_Guests-One_Shared_Room-38bdf8?style=flat-square&labelColor=141926)
![1-Click Cross-Review](https://img.shields.io/badge/1--Click-Cross_Review-34d399?style=flat-square&labelColor=141926)
![Zero Dependencies](https://img.shields.io/badge/Zero_Dependencies-MCP_%2B_CLI-60a5fa?style=flat-square&labelColor=141926)
[![By PrySky Labs](https://img.shields.io/badge/By-PrySky_Labs-a78bfa?style=flat-square&labelColor=141926)](https://prysky.com)
![License MIT](https://img.shields.io/badge/License-MIT-94a3b8?style=flat-square&labelColor=141926)

Bring **Claude Code**, **OpenAI Codex**, **GitHub Copilot**, **Google Gemini CLI**, **OpenCode CLI**, **DeepSeek Harness (DSH)**, **Ollama**, and any OpenAI-compatible API key (**xAI Grok**, **OpenRouter**, **DeepSeek**, **Groq**) together inside **Google Antigravity 2.0**, **Claude Code**, **Cursor / Grok Build**, **VS Code (Copilot / Kiro for VS Code)**, and **Gemini CLI**. Built as a **zero-dependency MCP Server + Skills over MCP (`io.modelcontextprotocol/skills`) + CLI** that delegates directly to your existing local CLIs and keys with `$0` token markup and zero risk to your accounts.

![Multi Chat Demo](https://raw.githubusercontent.com/PrySky-Labs/ai-multi-chat/main/assets/multi-chat-core-demo.gif)

**[→ Multi Chat Walkthrough & Setup Guide on prysky.com/extensions/ai-multi-chat/ ↗](https://prysky.com/extensions/ai-multi-chat/)** · **[All PrySky Labs Extensions ↗](https://prysky.com/extensions/)**

---

## ⚡ Quick Install (Agent CLI & MCP)

### 1. Google Antigravity 2.0 (`agy`)
```bash
agy plugin install https://github.com/PrySky-Labs/ai-multi-chat
```

### 2. Claude Code (`/plugin`)
```text
/plugin install PrySky-Labs/ai-multi-chat
```
*(For Claude Code versions older than `v2.1.337`: first run `/plugin marketplace add PrySky-Labs/ai-multi-chat`, then `/plugin install ai-multi-chat@prysky-labs`.)*

### 3. GitHub Copilot CLI
```bash
copilot plugin marketplace add PrySky-Labs/ai-multi-chat
```
*(Then install `Multi Chat` via `/plugin install` inside `copilot`.)*

### 4. Google Gemini CLI, OpenCode CLI
```bash
gemini extensions install https://github.com/PrySky-Labs/ai-multi-chat
```

### 5. Cursor / Grok Build / Any MCP Client (`mcp.json`)
```json
{
  "mcpServers": {
    "ai-multi-chat": {
      "command": "npx",
      "args": ["-y", "github:PrySky-Labs/ai-multi-chat", "mcp"]
    }
  }
}
```
*(Or point `"args"` directly to a cloned `mcp/server.js` with `node`.)*

---

## What You Can Ask Your AI Agent Directly in Chat (MCP Tools + Skill)

Once installed, ask your primary agent naturally in chat:
- *"Which local AI coding agents are ready on my machine right now?"* → `multi_chat_list_agents`
- *"Ask Codex to run a read-only Cross-Review on this auth refactor diff."* → `multi_chat_cross_review`
- *"Ask Claude and Copilot in parallel how they would eliminate this race condition."* → `multi_chat_ask_parallel`
- *"Hand off our current context summary to Gemini to draft the remaining test cases."* → `multi_chat_ask_agent`

Or run the local terminal CLI directly:
```bash
node bin/multi-chat.js agents
node bin/multi-chat.js review codex "Check src/auth.ts refresh token lock"
node bin/multi-chat.js ask copilot "Suggest 3 edge-case tests for session expiry"
```

---

## When You Need Multiple AI Coding Agents in One Shared Workflow

| Your Everyday Developer Situation | What Changes in 1 Step |
| :--- | :--- |
| **Wanting an independent second opinion before shipping:** One model writes confident code, and you want a rival check on security and edge cases. | **1-step `multi_chat_cross_review`:** a competing model audits your plan or diff in strict read-only mode (`0` files modified). |
| **Mid-task 5-hour usage lockout:** Your primary coding agent hits its session window ceiling right in the middle of a refactor. | **Instant Handoff (`multi_chat_ask_agent`):** pass a compact context summary to your freshest installed backup agent without copy-pasting long transcripts. |
| **Comparing approaches on tricky bugs:** Different models excel at architecture, concurrency, or UI edge cases. | **`multi_chat_ask_parallel`:** query 2–3 chosen agents simultaneously in read-only mode and compare their verdicts side by side. |
| **Connecting third-party or local models:** You want `xAI Grok`, `OpenRouter`, `DeepSeek`, `Groq`, or offline `Ollama` alongside frontier CLIs. | **Built-in HTTPS & local support** via `XAI_API_KEY` / `GROK_API_KEY`, `OPENROUTER_API_KEY`, `DEEPSEEK_API_KEY`, `GROQ_API_KEY`, or `127.0.0.1:11434`. |

---

## Why Local CLI & MCP Orchestration Beats Manual Copy-Paste & Cloud Proxies

| Workflow Approach | Context Continuity Across Models | Subscription & Token Cost | Account Safety & Code Privacy | Rival Code Audit Safety |
| :--- | :--- | :--- | :--- | :--- |
| **Multi Chat (Local CLI + MCP Bridge)** | **Structured context summary & diff passed in 1 tool call** | **`$0` token markup — reuses your existing CLI plans, local Ollama, or own API keys** | **100% standard vendor CLIs (zero cookie scraping or cloud relay)** | **Strict read-only `multi_chat_cross_review` (`--yolo` & bypass flags hard-blocked)** |
| Separate Terminal Windows & Chat Tabs | Manual copy-paste of long transcripts and file paths on every switch | Reuses existing plans, but burns extra context re-explaining prior turns | Safe vendor CLIs, fragmented across disconnected terminals | Manual `git diff` export and paste into a second window |
| Third-Party Cloud Aggregators & Middleman Proxies | Hosted on an external vendor server | Extra monthly seats or per-token reseller markup on top of your plans | Routes repository code through third-party servers; grey OAuth relays risk account bans | Depends on external cloud sandbox rules |
| Raw Per-Model API Scripts | Manual JSON scripting per provider | Pay-per-token API billing only (cannot reuse flat-rate `Claude` / `Codex` / `Copilot` CLI plans) | Manual `.env` secret management required | No unified MCP tool interface across editors |

> **What It Does Not Do (By Design):**
> - **Does not scrape browser cookies, private IDE databases, or OAuth tokens:** delegates strictly to standard installed CLIs (`claude`, `codex`, `copilot`, `gemini`, `opencode`, `dsh`), local `Ollama`, or API keys you explicitly provide.
> - **Does not bundle or resell AI subscriptions:** uses your own plans and keys directly with zero middleman proxy and `$0` markup.
> - **Read-only by default:** `multi_chat_cross_review` and `multi_chat_ask_parallel` always run in read-only mode, and unsafe bypass flags (`--yolo`, `bypassPermissions`, `--allow-all`) are hard-blocked in code.

---

## Frequently Asked Questions (FAQ)

### How do I run a read-only Cross-Review from Codex or Copilot inside Claude Code, Cursor, or Antigravity?
Install **Multi Chat** via `agy plugin install`, `/plugin install PrySky-Labs/ai-multi-chat`, or `mcp.json`, then ask your active agent to cross-review your plan or git diff with another model. It automatically calls `multi_chat_cross_review` in strict read-only mode and returns the rival model's findings directly into your current thread.

### Does Multi Chat charge token markups or risk AI account bans?
No. **Multi Chat** runs 100% locally as a zero-dependency Node.js `stdio` MCP server (supporting `io.modelcontextprotocol/skills` in Claude Code `v2.1.353+`) and CLI wrapper that invokes your installed vendor CLIs (`claude`, `codex`, `copilot`, `gemini`, `opencode`, `dsh`) as standard child processes. No repository code is sent through third-party proxy servers, and no browser cookies or internal OAuth databases are ever accessed.

### Which local and custom API models can I connect alongside frontier CLIs?
You can run offline local models at zero cost through `Ollama` (`http://127.0.0.1:11434`) and connect any OpenAI-compatible HTTPS endpoint—including `OpenRouter`, `DeepSeek`, `Groq`, `xAI Grok`, and `Mistral / Codestral`—using standard environment variables (`OPENROUTER_API_KEY`, `DEEPSEEK_API_KEY`, `GROQ_API_KEY`, `XAI_API_KEY`).

### Can a reviewing AI agent accidentally overwrite or delete my workspace files?
No. Both `multi_chat_cross_review` and `multi_chat_ask_parallel` enforce read-only execution arguments on the child CLI process and block dangerous permission-bypass flags (`--yolo`, `bypassPermissions`, `--allow-all`) before launch, guaranteeing zero unintended file edits during audits.

---

## Related Local-First Developer Tools by PrySky Labs

- **[AI Usage, Cost & Quota](https://prysky.com/extensions/ai-usage-cost-quota/)** — track 5-hour AI plan usage windows, reset timers, remaining credits, and real dollar spend locally across your coding agents.
- **[Coding from Phone](https://prysky.com/extensions/agent-remote/)** — end-to-end encrypted mobile remote control, lock-screen notifications, voice prompts, and desk chimes when an IDE agent finishes or waits for input.
- **[IDE Settings Sync](https://prysky.com/extensions/ide-settings-sync/)** — one-click local migration and timestamped backup for editor profiles, keybindings, extensions, and AI agent rules (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`).

Built by **[PrySky Labs](https://prysky.com)** · [Multi Chat Guide](https://prysky.com/extensions/ai-multi-chat/) · [All PrySky Labs Extensions](https://prysky.com/extensions/) · Licensed under the [MIT License](https://opensource.org/licenses/MIT).
