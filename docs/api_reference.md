# Referência de API e Módulos - AI Job Hunter

Este documento lista as funções, classes e endpoints disponíveis tanto no backend Python quanto no servidor Express de suporte ao dashboard web.

---

## 1. Módulos Python (`python_app/`)

### `python_app/scraper.py`
- **`normalize_job_link(portal: str, raw_link: str, raw_id: str = "") -> Tuple[str, str]`**
  - Normaliza o ID e URL da vaga para o padrão canônico real do LinkedIn (ID de 10 dígitos: `https://www.linkedin.com/jobs/view/4482541880/`) e Indeed, expurgando parâmetros excessivos de rastreamento (`?trackingId=...&refId=...`).
- **`scrape_jobs_feed(search_terms=None, locations=None, results_per_term=15, sites=None) -> List[Dict[str, Any]]`**
  - Executa a raspagem nos portais informados (padrão: `linkedin`, `indeed`) utilizando `python-jobspy`.
  - Retorna uma lista de dicionários contendo `id`, `titulo`, `empresa`, `descricao`, `link`, `data` e `portal`.

### `python_app/filters.py`
- **`check_fast_opt_out(job: Dict[str, Any], disqualify_keywords=None) -> Tuple[bool, str]`**
  - Analisa o título e a descrição da vaga contra uma lista de palavras-chave indesejadas (presencial, estágio, júnior, etc.).
  - Retorna `(should_discard, reason)`.

### `python_app/ai_evaluator.py`
- **`evaluate_job_with_gemini(job: Dict[str, Any], api_key=None, model_name="gemini-3.1-flash-lite") -> Dict[str, Any]`**
  - Conecta com a Gemini API usando o modelo `gemini-3.1-flash-lite`.
  - Retorna o dicionário validado pelo schema Pydantic `JobEvaluation` (`score`, `aprovado`, `resumo_motivo`, `pontos_fortes`, `pontos_atencao`).

### `python_app/telegram_bot.py`
- **`format_telegram_html_message(job: Dict[str, Any], evaluation: Dict[str, Any]) -> str`**
  - Formata o payload em HTML compatível com a Telegram Bot API.
- **`send_telegram_alert(job: Dict[str, Any], evaluation: Dict[str, Any], bot_token=None, chat_id=None) -> bool`**
  - Dispara a requisição HTTP POST para a API do Telegram e retorna `True` em caso de sucesso.

---

## 2. Endpoints da API Web (`server.ts`)

O servidor Express integrado fornece rotas para teste e gerenciamento visual no dashboard:

- **`GET /api/seen_jobs`**
  - Retorna o histórico atual de vagas gravadas em `seen_jobs.json`.
- **`POST /api/seen_jobs`**
  - Permite limpar o histórico (`{ action: "clear" }`) ou substituir a lista de vagas vistas.
- **`POST /api/evaluate_job`**
  - Avalia uma vaga avulsa enviada pelo sandbox da interface utilizando o Gemini 3.1 Flash Lite.
  - Parâmetros aceitos no body: `job`, `disqualifyKeywords` (lista opcional), `minScore` (padrão: 75), `candidateProfile` (perfil técnico opcional).
- **`POST /api/simulate_pipeline`**
  - Executa uma rodada simulada completa do pipeline (Scraping, Deduplicação, Pré-filtro, IA e Telegram) retornando logs detalhados e estatísticas.
  - Parâmetros parametrizáveis no body:
    - `disqualifyKeywords`: array de palavras indesejadas para descarte rápido (ex: `['presencial', 'híbrido', 'estágio', 'júnior']`).
    - `minScore`: nota de corte mínima de 0 a 100 para aprovação e disparo de notificação no Telegram (padrão: 75).
    - `searchTerms`: array de cargos para raspagem (ex: `['Full Stack', 'AI Engineer', 'Python']`).
    - `candidateProfile`: string detalhando a stack do candidato para avaliação pelo Gemini 3.1 Flash Lite.
    - `maxJobsToEval`: número máximo de vagas avaliadas na rodada.
    - `telegramBotToken` e `telegramChatId`: credenciais de destino do alerta.
- **`POST /api/test_telegram`**
  - Envia uma notificação de teste para o bot do Telegram configurado.
- **`GET /api/python_files`**
  - Retorna o conteúdo de todos os scripts Python e arquivos de configuração para visualização no Code Hub.
