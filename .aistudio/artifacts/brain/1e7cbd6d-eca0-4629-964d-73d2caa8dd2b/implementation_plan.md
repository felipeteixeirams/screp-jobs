# Implementation Plan - GitHub Actions Environment Secrets & Scraper Backoff Fix

## User Requirements & Confirmed Choices
1. **GitHub Environment**: The secrets (`GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`) are stored as **Environment Secrets** in the GitHub environment named `automation_nova`. We must restore `environment: automation_nova` in `.github/workflows/job_scraper.yml`.
2. **AI Evaluation Failure Handling**: If `GEMINI_API_KEY` is missing in CI, **fail immediately** (no fallback simulation in production script).
3. **LinkedIn Scraper Resilience**: Add exponential backoff retry logic with request jitter and simulated header rotation/delay on LinkedIn 429 (rate-limit) errors in `python_app/scraper.py`.

---

## Proposed Changes

### 1. GitHub Actions Workflow (`.github/workflows/job_scraper.yml`)
- Add `environment: automation_nova` to the `scrape-and-notify` job so environment secrets (`GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`) are correctly loaded into runner environment variables.

### 2. Python Scraper Resilience (`python_app/scraper.py`)
- Wrap `scrape_jobs` calls with try/except and retry logic (up to 3 attempts with exponential backoff: 2s, 4s, 8s) when encountering HTTP 429 or network rate limits.
- Log clear warning messages and introduce randomized jitter.

---

## Verification Plan
- Run `python3 -m py_compile python_app/main.py python_app/scraper.py python_app/ai_evaluator.py` to ensure syntax correctness.
- Run `compile_applet` and `lint_applet` to ensure frontend build integrity.
