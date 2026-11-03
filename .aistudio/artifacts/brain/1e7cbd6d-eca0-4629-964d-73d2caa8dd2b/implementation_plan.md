# AI-Powered Job Hunter & Automation System

An enterprise-grade, modular Python automation system that scrapes LinkedIn & Indeed jobs, filters out unwanted positions, evaluates candidates against profile criteria using Google Gemini 2.5 Flash, sends instant HTML Telegram notifications, and persists seen jobs in `seen_jobs.json`. Includes a fully interactive React web dashboard companion to manage search keywords, test Gemini evaluation prompts, preview mock/real job feeds, and copy GitHub Actions configuration.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The Python script and GitHub Actions workflow are fully implemented as production-ready code files. The React web applet provides a live dashboard to preview and test the pipeline interactively.

- **Confirmed Decision 1**: Python CLI script utilizing JobSpy (or robust modular scrapers) + Gemini 2.5 Flash structured JSON evaluation + Telegram Bot notifications + GitHub Actions scheduled cron workflow (`.github/workflows/job_scraper.yml`).
- **Confirmed Decision 2**: Interactive React web dashboard companion allowing the user to configure keywords, test Gemini job scoring, view `seen_jobs.json` history, and copy deployment files.

---

## 1. Overview & Core Concept

- **What It Does**: Automates the tedious job hunt by scraping remote/Brazil tech openings, deduplicating via local state, filtering out non-remote/junior/intern roles in Python, scoring via Gemini API with strict JSON schema, and notifying via Telegram.
- **Target Audience**: Senior Software Engineers, Full-Stack Developers, and AI Engineers looking to automate job tracking.
- **Key Value**: Saves hours of manual job board browsing and surfaces high-match (score >= 75) remote opportunities directly in Telegram.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Dashboard Home**: Overview of recent scraped jobs, approval status, Gemini match scores, and quick stats.
  2. **Job Scraper Simulator / Runner**: Trigger simulated or live job scraping, view step-by-step logs (Scraping -> Deduplication -> Python Opt-out Filter -> Gemini Evaluation -> Telegram Dispatch).
  3. **Gemini Evaluator Sandbox**: Test custom job descriptions against your profile criteria and see live JSON schema outputs.
  4. **Code & CI/CD Inspector**: View and copy the complete Python scripts (`main.py`, `scraper.py`, `ai_evaluator.py`, `telegram_bot.py`), `requirements.txt`, and GitHub Actions workflow YAML.
- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Clean, dark/light toggleable developer SaaS console (`Plus Jakarta Sans` + `JetBrains Mono` tabular numbers).
  - *Color Palette*: Slate neutral canvas (`#0F172A`), electric blue primary accent (`#2563EB`), green status badges (`#16A34A`), amber warning (`#D97706`).

---

## 3. Key Product Decisions & Technical Architecture

- **Python Architecture**:
  - `scraper.py`: Modular scraping engine (LinkedIn & Indeed via JobSpy or fallback robust mock generator for robust previewing without external scraping blocks).
  - `ai_evaluator.py`: Google GenAI SDK (`google-genai`) integration with `gemini-2.5-flash` and strict Pydantic/JSON Schema structured output (`score`, `aprovado`, `resumo_motivo`, `pontos_fortes`, `pontos_atencao`).
  - `telegram_bot.py`: Formats HTML messages and posts to Telegram Bot API.
  - `main.py`: Orchestrator reading `seen_jobs.json` and running the end-to-end pipeline.
- **GitHub Actions Workflow**:
  - `.github/workflows/job_scraper.yml`: Scheduled cron job (e.g. every 6 hours) plus manual `workflow_dispatch`.

---

## 4. Component Hierarchy & System Architecture

```
┌────────────────────────────────────────────────────────┐
│               GitHub Actions Cron / CI/CD              │
└───────────┬────────────────────────────────────────────┘
            │ Triggers schedule / manual dispatch
            ▼
┌────────────────────────────────────────────────────────┐
│                   Python Orchestrator                  │
│       (main.py -> scraper.py + seen_jobs.json)         │
└───────────┬────────────────────────────┬───────────────┘
            │ Raw Jobs                   │ Deduplicated & Filtered
            ▼                            ▼
┌───────────────────────┐    ┌───────────────────────────┐
│ LinkedIn & Indeed     │    │ Gemini 2.5 Flash (AI)     │
│ Scrapers (JobSpy)     │───>│ (Structured JSON Score)   │
└───────────────────────┘    └───────────┬───────────────┘
                                         │ Score >= 75 (aprovado=True)
                                         ▼
                             ┌───────────────────────────┐
                             │ Telegram Bot API          │
                             │ (HTML Notification)       │
                             └───────────────────────────┘
```
