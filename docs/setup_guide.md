# Guia de Configuração e Instalação - AI Job Hunter

Este guia orienta sobre como configurar o ambiente de desenvolvimento local, criar seu Bot no Telegram e configurar o GitHub Actions para execução automatizada.

---

## 1. Pré-requisitos
- **Python 3.11+** instalado no sistema.
- Chave da API do Google Gemini (`GEMINI_API_KEY`) obtida no [Google AI Studio](https://aistudio.google.com/).
- Conta no Telegram para configurar o Bot de notificações.

---

## 2. Configuração do Ambiente Local

1. **Clone o repositório ou acesse o projeto**:
   ```bash
   cd seu-projeto-ai-job-hunter
   ```

2. **Crie e ative um ambiente virtual Python**:
   ```bash
   python -m venv venv
   source venv/bin/activate  # No Linux / macOS
   # venv\Scripts\activate   # No Windows (PowerShell / CMD)
   ```

3. **Instale as dependências**:
   ```bash
   pip install --upgrade pip
   pip install -r requirements.txt
   ```

4. **Configure as variáveis de ambiente**:
   Crie um arquivo `.env` na raiz do projeto com o seguinte conteúdo:
   ```env
   GEMINI_API_KEY="AIzaSy...sua_chave_aqui..."
   TELEGRAM_BOT_TOKEN="123456789:ABCdefGhIJKlmNoPQRstuVWXyz"
   TELEGRAM_CHAT_ID="987654321"
   ```

---

## 3. Como Obter Credenciais do Telegram

### A. Criando o Bot (`TELEGRAM_BOT_TOKEN`)
1. No Telegram, busque pelo usuário oficial **`@BotFather`**.
2. Envie o comando `/newbot`.
3. Escolha um nome para o seu bot (ex: `Meu Job Hunter Bot`).
4. Escolha um username único terminando em `bot` (ex: `meubot_jobs_bot`).
5. O BotFather fornecerá o token de acesso (ex: `123456789:ABCdefGhIJKlmNoPQRstuVWXyz`). Copie esse token.

### B. Obtendo o seu Chat ID (`TELEGRAM_CHAT_ID`)
1. Inicie uma conversa com o bot recém-criado enviando uma mensagem (ex: `/start`).
2. Busque no Telegram por **`@userinfobot`** ou **`@getmyid_bot`** e clique em Iniciar.
3. O bot responderá com o seu ID numérico de usuário (ex: `987654321`). Copie esse ID.

---

## 4. Testando o Pipeline Localmente

- **Execução em Modo Dry-Run (Simulação sem envio de mensagens reais)**:
  ```bash
  python python_app/main.py --dry-run
  ```

- **Execução Completa (Com chamadas reais à API Gemini e Telegram)**:
  ```bash
  python python_app/main.py --max-eval 10
  ```

---

## 5. Configuração no GitHub Actions (CI/CD)

Para que o pipeline rode automaticamente na nuvem a cada 6 horas:

1. Acesse seu repositório no GitHub: `https://github.com/felipeteixeirams/screp-jobs`.
2. Vá em **Settings** > **Secrets and variables** > **Actions**.
3. **MUITO IMPORTANTE (Aba Secrets vs Variables)**:
   - Certifique-se de que está na aba **Secrets** (e **não** na aba *Variables*).
   - Clique no botão verde **New repository secret**.
4. Adicione as seguintes secrets:
   - `GEMINI_API_KEY`: sua chave do [Google AI Studio](https://aistudio.google.com/) (inicia com `AIzaSy...`).
   - `TELEGRAM_BOT_TOKEN`: `9297509711:AAE4O0WBStpjHFKCnTukYOQrqm6CEAi-VKY`
   - `TELEGRAM_CHAT_ID`: `939664615`
5. **Se utilizar GitHub Environment (`automation_nova`)**:
   - Se o seu workflow possui a linha `environment: automation_nova`, vá em **Settings** > **Environments** > **automation_nova**.
   - Em **Environment secrets**, certifique-se de cadastrar `GEMINI_API_KEY` também dentro desse ambiente.
   - Em **Deployment branches**, defina como **"No restriction"** (ou garanta que a branch `main` ou `master` onde o workflow executa está incluída).
6. Vá em **Settings** > **Actions** > **General** > **Workflow permissions**:
   - Selecione **"Read and write permissions"** (essencial para que o bot comite as atualizações do `seen_jobs.json` e `pipeline_metrics.json` de volta ao repositório).
7. O workflow localizado em `.github/workflows/job_scraper.yml` já está ativo com diagnósticos automáticos e pronto para uso.

---

## 6. Solução de Problemas Frequentes (Troubleshooting)

### A. Erro: `ValueError: GEMINI_API_KEY obrigatória para avaliação com IA`
- **Causa**: O runner do GitHub Actions não encontrou a chave da API Gemini nas variáveis de ambiente injetadas.
- **Diagnóstico Rápido**:
  1. No log do GitHub Actions, expanda o step **"Pre-Flight Secrets & Environment Verification"**.
  2. Ele indicará explicitamente se a chave foi encontrada ou se está vazia.
- **Como corrigir**:
  - Verifique se a secret foi cadastrada na aba **Secrets** (e não por engano na aba **Variables**).
  - Se o job tiver `environment: automation_nova`, adicione a secret dentro do ambiente `automation_nova` ou remova a linha de `environment` no workflow para que o runner herde diretamente as Repository Secrets.
  - O pipeline suporta tanto o nome `GEMINI_API_KEY` quanto `GOOGLE_API_KEY`.

