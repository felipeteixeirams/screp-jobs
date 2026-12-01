# AGENTS.md - AI Agent Entry Point

Welcome, AI Agent, to the **AI Job Hunter & Automation System** repository. This document serves as your authoritative reference for navigating the codebase, understanding architectural patterns, and performing modifications safely.

---

## ⚠️ Mandatory First Step: Consult Documentation Base
**Before reading or modifying any source code files**, you **MUST** review the project documentation located in the `/docs/` directory to fully understand the system architecture, setup guides, and module specifications:
1. **`/docs/domain_rules.md`**: **CRITICAL CANONICAL RULES**. User-approved domain rules (Seniority Plena/Sênior, Location/Campo Grande MS, CLT/PJ, Telegram 24/7 rate-limiting, deduplication, language criteria). **NEVER re-ask questions about rules already documented here.**
2. **`/docs/architecture.md`**: System architecture diagram, flow of execution, and modular responsibilities.
3. **`/docs/setup_guide.md`**: Local installation, environment variables, Telegram bot setup, and GitHub Actions Secrets guide.
4. **`/docs/api_reference.md`**: Detailed signatures and behaviors of Python modules (`scraper.py`, `filters.py`, `ai_evaluator.py`, `telegram_bot.py`) and Express API endpoints (`server.ts`).

---

## 1. Project Overview & Scope
- **Purpose**: Modular Python automation system for scraping remote/Brazil job listings (LinkedIn, Indeed & Nerdin), deduplicating via local state (`seen_jobs.json`), filtering unwanted roles in Python, evaluating candidate fit using Google Gemini 3.1 Flash Lite (`google-genai` SDK with JSON Schema), and notifying via Telegram.
- **Companion UI**: Full-stack React + Tailwind dashboard running on Express (`server.ts`) to manage search parameters, test evaluation prompts, preview mock/real feeds, audit history, and inspect code.
- **CI/CD**: Scheduled cron workflow via GitHub Actions (`.github/workflows/job_scraper.yml`).

---

## 2. Directory Structure & Key Files

```
├── .github/
│   └── workflows/
│       └── job_scraper.yml    # GitHub Actions cron workflow (every 6h)
├── docs/                      # Project documentation (CONSULT FIRST)
│   ├── architecture.md        # System architecture diagram & flow
│   ├── setup_guide.md         # Local setup & Telegram/GitHub secrets guide
│   └── api_reference.md       # Python modules & API endpoints reference
├── python_app/
│   ├── scraper.py             # LinkedIn & Indeed scraping engine (JobSpy)
│   ├── filters.py             # Fast Python opt-out pre-filter
│   ├── ai_evaluator.py        # Gemini 3.1 Flash Lite structured JSON evaluation
│   ├── telegram_bot.py        # Telegram Bot API HTML notifications
│   └── main.py                # Main orchestrator pipeline
├── src/
│   ├── App.tsx                # Interactive React web dashboard
│   ├── index.css              # Tailwind v4 styles & custom fonts
│   └── main.tsx               # React mount point
├── server.ts                  # Express server + Gemini proxy routes
├── seen_jobs.json             # Persistent state for deduplication
├── requirements.txt           # Python dependencies
├── metadata.json              # App capabilities and metadata
└── README.md                  # User-facing documentation
```

---

## 3. Engineering Guidelines for AI Agents

1. **Gemini API SDK Standards (`@google/genai` & `google-genai`)**:
   - Always use the modern `@google/genai` TypeScript SDK on the server (`server.ts`) and `google-genai` in Python (`python_app/ai_evaluator.py`).
   - Use `gemini-3.1-flash-lite` (or `gemini-4-hydrogen`) for structured evaluation tasks with `responseSchema`.
   - Never expose API keys to the browser.

2. **Python Modular Architecture**:
   - Keep scraper, filters, evaluator, and telegram modules decoupled in `python_app/`.
   - Ensure exceptions are caught gracefully so that one failing job does not crash the entire pipeline.

3. **Frontend Design (`frontend-design` / SaaS Dashboard)**:
   - When modifying UI components in `src/App.tsx`, maintain the neutral slate canvas (`#0F172A` / `#FFFFFF`), tabular numerals (`tabular-nums` / `font-mono`), and zero-pill discipline (clean unboxed text with `·` separators).
   - Ensure dark mode compatibility (`dark:*`).

4. **Verification**:
   - Run `compile_applet` and `lint_applet` after making modifications to verify the build state.
