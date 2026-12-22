# Changelog

All notable changes to **Multi Chat** are documented in this file.

## [1.1.23] - 2026-12-22
### Added
- **Claude Sonnet 5.6 & Opus 5.6 Support (`CLAUDE_MODELS` & `ANTHROPIC_API_KEY`):** Added `CLAUDE_MODELS` (`claude-sonnet-5-6`, `claude-opus-5-6`, `claude-haiku-4-5`), automatic `ANTHROPIC_API_KEY` endpoint pickup (`https://api.anthropic.com/v1/chat/completions`, default `claude-sonnet-5-6`) for `custom` API guests, and strict regex-validated `--model` flag forwarding for `claude` CLI invocations.

## [1.1.22] - 2026-12-20
### Added
- **DeepSeek Harness (`dsh`) CLI Guest Support:** Added local discovery (`~/.dsh/bin`, `$DSH_HOME/bin`, `PATH`, and Windows `dsh.cmd` direct Node script resolution) and headless non-interactive `stdin` streaming (`--profile headless` with ANSI stripping) across `multi_chat_list_agents`, `multi_chat_ask_agent`, `multi_chat_cross_review`, and `multi_chat_ask_parallel`.
- **Skills over MCP (`io.modelcontextprotocol/skills`, SEP-2640):** Upgraded the zero-dependency `stdio` MCP server for **Claude Code v2.1.353+** and MCP `2026-07-28` clients with `skills/list`, `skills/get`, `resources/list`, `resources/templates/list`, and `resources/read` (`skill://multi-chat/SKILL.md` with SHA-256 resource digests and 100% backwards compatibility).

## [1.1.19] - 2026-12-16
### Added
- **OpenCode CLI Guest Support:** Added local discovery (`~/.opencode/bin`, `~/.bun/bin`, `PATH`), non-interactive `OPENCODE_PERMISSION` Read/Write guardrails (zero TTY hangs), and JSONL streaming support for `opencode` across `multi_chat_list_agents`, `multi_chat_ask_agent`, `multi_chat_cross_review`, and `multi_chat_ask_parallel`.

## [1.1.12] - 2026-12-09
### Improved
- **Expanded Setup Documentation & FAQ:** Added multi-agent workflow comparison tables, step-by-step troubleshooting answers, and direct links to the product walkthrough guide at `prysky.com/extensions/ai-multi-chat/`.

## [1.1.11] - 2026-12-08
### Improved
- **Grok Build Shared Room Integration:** Streamlined workspace room compatibility, session handoff, and read-only `Cross-Review` routing inside `Grok Build` desktop and CLI environments.

## [1.1.10] - 2026-12-08
### Added
- **Grok Build & Kiro for VS Code Environment Support:** Added automatic host and companion discovery for desktop/CLI `Grok Build` (`appName`, local `Grok Build` / `Grok` paths, and `grok-code-fast-1` / `grok-4` / `grok-3` model family presets) and `Kiro for VS Code` (`kiro.kiro-for-vscode` / `kiro.kiroagent` `globalStorage` and workspace `.kiro` steering awareness).

### Improved
- **Editor CLI Shim Filtering & Onboarding Clarity:** Extended editor-shim filtering across `Grok Build`, `Kiro`, and `VS Code` storage folders and refined environment-specific agent discovery guidance.

## [1.1.9] - 2026-12-08
### Added
- **1-Click Custom API Provider Presets:** Direct provider selector on the full-width custom AI button with pre-configured HTTPS endpoints and default models for `OpenRouter`, `DeepSeek`, `Groq`, `xAI Grok`, and `Mistral / Codestral`.

### Improved
- **Updated Agent CLI & IDE Compatibility:** Verified streaming session handoff and read-only `Cross-Review` compatibility with `Claude Code v2.1.337+`, `GitHub Copilot CLI` (`Agent Plugins 1.0`), and `Cursor / Grok Build` workspace environments.

## [1.1.8] - 2026-12-06
### Added
- **1-Click `Cross-Review` & Author Fix Loop:** Ask a rival agent in the room to audit the previous plan or workspace diff in strict read-only mode, then send valid fixes back to the original author in 1 click (loop-capped to prevent runaway turns).
- **`Auto-Relay` on 5-Hour Plan Limits & `Ask Parallel`:** Seamless mid-task handoff with compact rolling context when an agent hits a usage window limit, plus side-by-side read-only comparison across 2–3 selected agents.
- **Zero-Dependency `stdio` MCP Server & Agent Skill:** Expose `multi_chat_list_agents`, `multi_chat_ask_agent`, `multi_chat_cross_review`, and `multi_chat_ask_parallel` across `Google Antigravity 2.0`, `Claude Code`, `Cursor`, `GitHub Copilot CLI`, and `Gemini CLI`.
