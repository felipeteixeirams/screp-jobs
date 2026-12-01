# 🤖 AI Job Hunter & Automation System

Pipeline profissional e modular em **Python** projetado para rodar localmente ou de forma agendada no **GitHub Actions**. Ele automatiza a busca de vagas no **LinkedIn**, **Indeed** e **Nerdin**, elimina vagas repetidas via deduplicação robusta com chave composta em `seen_jobs.json`, descarta vagas indesejadas com pré-filtro rápido, avalia a compatibilidade usando o modelo **Gemini 3.1 Flash Lite** (`google-genai` com resposta estruturada em JSON) e dispara notificações instantâneas no **Telegram** com rate limiting para evitar flood.

> 📖 **Regras Canônicas do Sistema**: Consulte [`/docs/domain_rules.md`](docs/domain_rules.md) para a especificação completa e imutável de todas as regras de domínio aprovadas (senioridade, localização/Campo Grande MS, CLT/PJ, Telegram e deduplicação).

---

## 🚀 Fluxo de Execução

```
[GitHub Actions Cron (a cada 6h)]
             │
             ▼
1. Raspagem Multi-portal (LinkedIn, Indeed & Nerdin)
   Termos: "Full Stack", "AI Engineer", "Desenvolvedor Python", "Software Analyst"
   Local: "Remote", "Brasil"
             │
             ▼
2. Deduplicação Composta via `seen_jobs.json`
   (ID canônico, URL normalizada e Hash Título + Empresa)
             │
             ▼
3. Pré-Filtro em Python (Opt-out Rápido)
   (Descarta "Estágio", "Júnior", "Trainee" e Presencial fora de Campo Grande MS)
             │
             ▼
4. Avaliação com IA (Gemini 3.1 Flash Lite)
   (Compara com perfil Full Stack + AI Engineer e retorna JSON Schema)
             │
             ▼
5. Decisão de Aprovação (Score >= 75)
   ├─ Se Aprovado: Envia alerta em HTML no Telegram (com throttling de 1.5s)
   └─ Grava status `telegram_notified: true` em `seen_jobs.json` e comita de volta
```

---

## 🛠️ Configuração de Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto (ou configure os Secrets no GitHub):

```env
# Chave da API do Google Gemini
GEMINI_API_KEY="AIzaSy..."

# Token do Bot do Telegram gerado pelo @BotFather
TELEGRAM_BOT_TOKEN="123456789:ABCdefGhIJKlmNoPQRstuVWXyz"

# Seu ID de usuário ou de canal/grupo no Telegram
TELEGRAM_CHAT_ID="987654321"
```

### 📱 Como Obter as Chaves do Telegram:
1. **TELEGRAM_BOT_TOKEN**:
   - Abra o Telegram e procure por `@BotFather`.
   - Envie o comando `/newbot` e siga as instruções para escolher nome e username.
   - O BotFather fornecerá o token de acesso da HTTP API.
2. **TELEGRAM_CHAT_ID**:
   - Envie uma mensagem qualquer para o seu novo bot recém-criado.
   - Procure pelo bot `@userinfobot` ou `@getmyid_bot` no Telegram e clique em Start para ver o seu `Id`.
   - Alternativamente, abra no navegador: `https://api.telegram.org/bot<SEU_TOKEN>/getUpdates` e encontre o `"chat":{"id": 123456789}`.

### 🔑 Como Obter a GEMINI_API_KEY:
- Acesse o [Google AI Studio](https://aistudio.google.com/) e crie uma nova chave de API gratuita.

---

## 💻 Execução Local

```bash
# 1. Crie e ative um ambiente virtual
python -m venv venv
source venv/bin/activate  # No Linux/Mac
# venv\Scripts\activate   # No Windows

# 2. Instale as dependências
pip install -r requirements.txt

# 3. Teste em modo Dry-Run (sem enviar mensagens reais)
python python_app/main.py --dry-run

# 4. Execução real completa
python python_app/main.py --max-eval 15
```

---

## ⚙️ Configuração no GitHub Actions

1. No seu repositório no GitHub, vá em **Settings** > **Secrets and variables** > **Actions**.
2. Clique em **New repository secret** e cadastre:
   - `GEMINI_API_KEY`
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`
3. Vá em **Settings** > **Actions** > **General** > **Workflow permissions**:
   - Selecione **"Read and write permissions"** (necessário para que o workflow salve as atualizações do `seen_jobs.json` de volta no repositório).
4. O workflow `.github/workflows/job_scraper.yml` já está configurado:
   - Roda a cada 6 horas automaticamente via cron (`0 */6 * * *`).
   - Permite execução manual a qualquer momento via botão **"Run workflow"** na aba **Actions**.

---

## 📦 Estrutura de Arquivos

```
├── .github/
│   └── workflows/
│       └── job_scraper.yml   # Workflow CI/CD de agendamento automático
├── python_app/
│   ├── scraper.py            # Coleta no LinkedIn e Indeed (JobSpy)
│   ├── filters.py            # Pré-filtro de descarte rápido
│   ├── ai_evaluator.py       # Integração com Gemini 3.1 Flash Lite & JSON Schema
│   ├── telegram_bot.py       # Formatação HTML e envio Telegram
│   └── main.py               # Orquestrador do pipeline
├── seen_jobs.json            # Histórico persistido de vagas processadas
├── requirements.txt          # Dependências Python
└── README.md                 # Documentação completa
```
