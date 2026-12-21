---
name: multi-chat
description: Bridge and orchestrate locally installed rival AI coding agents (Claude Code, OpenAI Codex, GitHub Copilot CLI, Google Gemini CLI, OpenCode CLI, DeepSeek Harness DSH, local Ollama, and OpenRouter/DeepSeek/Groq API keys) for read-only Cross-Review, second opinions, context handoffs, and parallel multi-agent comparisons. Use whenever the user asks to cross-review a plan or diff with another AI model, ask Codex/Claude/Copilot/Gemini/OpenCode/DSH/Ollama for a second opinion, or compare multiple agents side by side.
---

# Multi Chat Skill (by PrySky Labs)

Use the `Multi Chat` MCP tools (`io.modelcontextprotocol/skills`) to collaborate with other AI models installed on the user's computer using their existing subscriptions (`$0` markup, zero credential scraping):

1. **Discover Ready Local Guests (`multi_chat_list_agents`):**
   - Call `multi_chat_list_agents` first if you need to check which rival CLIs (`claude`, `codex`, `copilot`, `gemini`, `opencode`, `dsh`), local `ollama` models, or `custom` API keys (`OpenRouter`, `DeepSeek`, `Groq`) are ready on this machine.
2. **Independent Read-Only Second Opinion (`multi_chat_cross_review`):**
   - Call `multi_chat_cross_review` (`reviewer`, `proposalOrDiff`, optional `focus`) when the user wants another model to audit an architecture plan, code change, or git diff for logic bugs, race conditions, or edge cases without altering any files.
3. **Side-by-Side Council (`multi_chat_ask_parallel`):**
   - Call `multi_chat_ask_parallel` (`agents: [...]`, `prompt`) to query 2 or 3 rival agents simultaneously in read-only mode and present a concise comparison of their approaches.
4. **Targeted Handoff (`multi_chat_ask_agent`):**
   - Call `multi_chat_ask_agent` with `contextSummary` to pass a compact summary of the current task to a specific guest agent (`mode: "read"` by default; set `mode: "write"` only when the user explicitly asks that guest to edit files).
