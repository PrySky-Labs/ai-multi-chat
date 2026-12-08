**Multi Chat** — unite Claude Code, OpenAI Codex, GitHub Copilot, Gemini, Ollama & custom API keys in one shared workflow with 1-click Cross-Review.

![6 AI Guests](https://img.shields.io/badge/6_AI_Guests-One_Shared_Room-38bdf8?style=flat-square&labelColor=141926)
![1-Click Cross-Review](https://img.shields.io/badge/1--Click-Cross_Review-34d399?style=flat-square&labelColor=141926)
![Zero Dependencies](https://img.shields.io/badge/Zero_Dependencies-MCP_%2B_CLI-60a5fa?style=flat-square&labelColor=141926)
[![By PrySky Labs](https://img.shields.io/badge/By-PrySky_Labs-a78bfa?style=flat-square&labelColor=141926)](https://prysky.com)
![License MIT](https://img.shields.io/badge/License-MIT-94a3b8?style=flat-square&labelColor=141926)

Bring **Claude Code**, **OpenAI Codex**, **GitHub Copilot**, **Google Gemini CLI**, **Ollama**, and any OpenAI-compatible API key (**xAI Grok**, **OpenRouter**, **DeepSeek**, **Groq**) together inside **Google Antigravity 2.0**, **Claude Code**, **Cursor / Grok Build**, **VS Code (Copilot / Kiro for VS Code)**, and **Gemini CLI**. Built as a **zero-dependency MCP Server + Agent Skill + CLI** that delegates directly to your existing local CLIs and keys with `$0` token markup and zero risk to your accounts.

![Multi Chat Demo](https://raw.githubusercontent.com/PrySky-Labs/ai-multi-chat/main/assets/multi-chat-core-demo.gif)

*[Step-by-step screens & full product overview at **prysky.com**](https://prysky.com)*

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

### 4. Google Gemini CLI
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

## What You Can Ask Directly in Chat (MCP Tools + Skill)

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

## When You Need This

| Your Situation | What You Get |
| :--- | :--- |
| **Wanting a second opinion before shipping:** One model writes confident code, and you want an independent rival check. | **1-step `multi_chat_cross_review`:** a competing model audits your plan or diff in strict read-only mode (`0` files modified). |
| **Mid-task 5-hour usage lockout:** Your primary coding agent hits its session window ceiling right in the middle of a feature. | **Instant Handoff:** pass a compact context summary to your freshest installed backup agent without copy-pasting long transcripts. |
| **Comparing approaches on tricky bugs:** Different models excel at architecture, concurrency, or UI edge cases. | **`multi_chat_ask_parallel`:** query 2–3 chosen agents simultaneously in read-only mode and compare their verdicts side by side. |
| **Connecting third-party or local models:** You want `xAI Grok`, `OpenRouter`, `DeepSeek`, `Groq`, or offline `Ollama` alongside frontier CLIs. | **Built-in HTTP & local support** via `XAI_API_KEY` / `GROK_API_KEY`, `OPENROUTER_API_KEY`, `DEEPSEEK_API_KEY`, `GROQ_API_KEY`, or `127.0.0.1:11434`. |

---

## What It Does Not Do (By Design)

- **Does not scrape browser cookies, private IDE databases, or OAuth tokens:** delegates strictly to standard installed CLIs (`claude`, `codex`, `copilot`, `gemini`), local `Ollama`, or API keys you explicitly provide.
- **Does not bundle or resell AI subscriptions:** uses your own plans and keys directly with zero middleman proxy and `$0` markup.
- **Read-only by default:** `multi_chat_cross_review` and `multi_chat_ask_parallel` always run in read-only mode, and unsafe bypass flags (`--yolo`, `bypassPermissions`) are hard-blocked in code.

---

## More Developer Tools by [PrySky Labs](https://prysky.com)

- **[Agent Remote](https://github.com/PrySky-Labs/agent-remote)** — Zero-knowledge E2EE mobile remote control, lock-screen sound alerts & voice replies for AI coding agents via 15s camera QR.
- **[Usage Quota](https://github.com/PrySky-Labs/token-limits-monitor)** — 100% local 5-hour session reset timers, AI credits, subscription ROI & per-project spend across 5 AI ecosystems.
- **Full catalog & documentation:** **[https://prysky.com](https://prysky.com)**

*Built by **[PrySky Labs](https://prysky.com)**. Independent open-source wrapper (`MIT`); not affiliated with or endorsed by Anthropic, OpenAI, Google, Anysphere, or GitHub.*
