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

1. Acesse seu repositório no GitHub.
2. Vá em **Settings** > **Secrets and variables** > **Actions**.
3. Clique em **New repository secret** e adicione:
   - `GEMINI_API_KEY`
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`
4. Vá em **Settings** > **Actions** > **General** > **Workflow permissions**:
   - Selecione **"Read and write permissions"** (essencial para que o bot comite as atualizações do `seen_jobs.json` de volta ao repositório).
5. O workflow localizado em `.github/workflows/job_scraper.yml` já está ativo e pronto para uso.
