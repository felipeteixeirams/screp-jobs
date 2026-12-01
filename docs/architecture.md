# Arquitetura do Sistema - AI Job Hunter & Automation System

Este documento detalha a arquitetura de engenharia, o fluxo de dados e os componentes do **AI Job Hunter**, um sistema modular em Python projetado para raspagem inteligente de vagas, triagem com IA e automação via GitHub Actions.

---

## 1. Visão Geral da Arquitetura

O sistema é dividido em módulos independentes e coesos, garantindo manutenibilidade, testabilidade e resiliência a falhas:

```
┌────────────────────────────────────────────────────────┐
│               GitHub Actions Cron (0 */6 * * *         │
└───────────┬────────────────────────────────────────────┘
            │ Dispara agendamento / manual
            ▼
┌────────────────────────────────────────────────────────┐
│                   Orquestrador (main.py)               │
└───────────┬────────────────────────────┬───────────────┘
            │                            │
            ▼                            ▼
┌───────────────────────┐    ┌───────────────────────────┐
│ Raspagem (scraper.py) │    │ Leitura de seen_jobs.json │
│ - LinkedIn & Indeed   │    │ (Deduplicação estrita)    │
│ - python-jobspy       │    └─────────────┬─────────────┘
└───────────┬───────────┘                  │
            │ Vagas Brutas                 │ Filtro O(1)
            └───────────────┬──────────────┘
                            ▼
                    ┌───────────────────┐
                    │  Vagas Inéditas   │
                    └───────┬───────────┘
                            │
                            ▼
                    ┌───────────────────────────┐
                    │ Pré-Filtro (filters.py)   │
                    │ - Descarta "Presencial"   │
                    │ - Descarta "Estágio"      │
                    │ - Descarta "Júnior"       │
                    └───────┬───────────────────┘
                            │ Vagas Aprovadas no Pré-Filtro
                            ▼
                    ┌───────────────────────────┐
                    │ Avaliação AI (ai_evaluater│
                    │ - Gemini 3.1 Flash Lite   │
                    │ - JSON Schema estrito     │
                    └───────┬───────────────────┘
                            │ Score >= 75 (aprovado = True)
                            ▼
                    ┌───────────────────────────┐
                    │ Telegram Bot (telegram.py)│
                    │ - Alerta formatado HTML   │
                    └─────────────┬─────────────┘
                                  │
                                  ▼
                    ┌───────────────────────────┐
                    │ Persistência Atomica      │
                    │ - Atualiza seen_jobs.json │
                    │ - Commit automático Git   │
                    └───────────────────────────┘
```

---

## 2. Detalhes dos Módulos

### A. Módulo de Raspagem (`python_app/scraper.py`)
- **Biblioteca Base**: Utiliza `python-jobspy` para varrer os portais **LinkedIn** e **Indeed**.
- **Parâmetros**: Termos de busca focados em Full Stack e IA (`"Full Stack"`, `"AI Engineer"`, `"Desenvolvedor Python"`, `"Software Analyst"`), localidade `"Remote"` / `"Brasil"`.
- **Normalização**: Padroniza os campos de retorno (`id`, `titulo`, `empresa`, `descricao`, `link`, `data`, `portal`) para evitar inconsistências estruturais entre diferentes portais de vagas.

### B. Módulo de Deduplicação (`seen_jobs.json`)
- **Estratégia**: Mantém um histórico persistido localmente (`seen_jobs.json`).
- **Complexidade**: Carrega o arquivo na inicialização e constrói um índice `Set` com os identificadores (`id` ou `link`) para busca em tempo `O(1)`, evitando requisições repetidas e custos desnecessários com a API Gemini.

### C. Módulo de Pré-Filtro Rápido (`python_app/filters.py`)
- **Objetivo**: Economizar tokens e tempo de processamento da LLM.
- **Lógica**: Realiza checagem de palavras-chave indesejadas (regex case-insensitive com limites estritos de palavra) no título e na descrição.
- **Termos Bloqueados Padrão**: `"presencial"`, `"on-site"`, `"estágio"`, `"internship"`, `"júnior"`, `"junior"`, `"jr"`, `"trainee"`, `"banco de talentos"`.
- **Parametrização**: A lista de termos pode ser customizada dinamicamente na aba "Parâmetros & Filtros" do dashboard web ou passada via parâmetro de função em Python (`disqualify_keywords`).

### D. Módulo de Avaliação com Gemini API (`python_app/ai_evaluator.py`)
- **Modelo Utilizado**: `gemini-3.1-flash-lite` via SDK moderna `@google/genai` (`google-genai` em Python).
- **Perfil Alvo Padrão**: Desenvolvedor Full Stack & Engenheiro de IA (Python, TypeScript, Node.js, C#, NestJS, LlamaIndex, RAG, Docker, 100% Remoto), editável pela UI.
- **Score de Corte Configurável**: Padrão $\ge 75$, ajustável de 50 a 95 no painel web para definir a régua de aprovação no Telegram.
- **Structured Output**: Utiliza `responseSchema` com schema Pydantic garantindo tipagem estrita para `score` (0 a 100), `aprovado` (boolean), `resumo_motivo`, `pontos_fortes` e `pontos_atencao`.

### E. Módulo de Notificação Telegram (`python_app/telegram_bot.py`)
- **API**: Telegram Bot API (`POST /bot<TOKEN>/sendMessage`).
- **Formatação**: Mensagens formatadas em **HTML** (`<b>`, `<i>`, `<code>`, `<a>`) com emojis indicativos de aderência e link direto para a vaga.

### F. Orquestrador (`python_app/main.py`)
- Coordena o fluxo sequencial com tratamento robusto de erros, suporte ao parâmetro `--dry-run` para simulações seguras e controle de limite de avaliações por execução (`--max-eval`).

---

## 3. Automação CI/CD (`.github/workflows/job_scraper.yml`)
- **Trigger de Agendamento**: Cron expression `0 */6 * * *` (executa a cada 6 horas).
- **Trigger Manual**: Botão `workflow_dispatch` com entradas customizáveis para `max_eval` e `dry_run`.
- **Permissões**: `contents: write` para permitir que o bot comite as atualizações do `seen_jobs.json` diretamente de volta no repositório.
