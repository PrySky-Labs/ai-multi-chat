# Multi Chat (by PrySky Labs) — Agent Context & Guidelines

This plugin connects locally installed AI coding agents (**Claude Code**, **OpenAI Codex**, **GitHub Copilot CLI**, **Google Gemini CLI**, **OpenCode CLI**, **DeepSeek Harness (DSH)**), local **Ollama**, and user-provided OpenAI-compatible API keys (**OpenRouter**, **DeepSeek**, **Groq**) for cross-model collaboration using the user's own plans with zero credential scraping.

## Available MCP Tools
- `multi_chat_list_agents`: Detect which local AI CLIs, Ollama models, and API keys are ready on this machine.
- `multi_chat_cross_review`: Ask a rival AI model to audit a plan, implementation, or diff in strict read-only mode (`0` files modified).
- `multi_chat_ask_agent`: Delegate a question or hand off context to another installed agent (`mode: "read"` by default).
- `multi_chat_ask_parallel`: Compare 2–3 chosen agents side by side in read-only mode on the same architectural or debugging problem.

## Safety Rules
- Default to `mode: "read"` whenever requesting a second opinion, architecture audit, or parallel comparison.
- Only request `mode: "write"` when the user explicitly asks a guest agent to edit workspace files.
