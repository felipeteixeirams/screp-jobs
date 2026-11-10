# Especificação Técnica de Evolução: AI Job Hunter & Automation System
**Versão:** 2.0.0  
**Data:** Novembro de 2026  
**Autor:** Engenharia de Automação & IA  
**Status:** Aprovado para Implementação  
**Repositório:** `felipeteixeirams/screp-jobs`

---

## 1. Visão Executiva & Diagnóstico do Problema

### 1.1. Contexto do Usuário
Profissionais de tecnologia frequentemente recebem dezenas de alertas diários no LinkedIn, Indeed e outras plataformas. No entanto, o processo manual de triagem é altamente ineficiente e desgastante:
1. **Falsos alertas e ruído:** Vagas cadastradas como "Remoto" que, na descrição interna, exigem modelo híbrido (ex.: "2 dias presenciais no escritório da Faria Lima").
2. **Incompatibilidade de senioridade/escopo:** Vagas que misturam requisitos júnior, estágios ou "bancos de talentos" vazios.
3. **Falta de transparência da empresa:** Ausência de dados claros sobre regime de contratação (PJ x CLT), cultura, reputação ou histórico de estabilidade.
4. **Volume excessivo:** Necessidade de abrir link por link para ler blocos densos de texto antes de decidir se vale a pena candidatar-se.

### 1.2. Objetivo da Automação
O **AI Job Hunter** atua como um headhunter técnico particular que:
- Executa a raspagem ampla em múltiplos portais.
- Realiza deduplicação estrita para nunca reavaliar vagas já processadas.
- Aplica um pré-filtro instantâneo em Python (descartando presencial, híbrido, júnior e estágio em frações de milissegundo).
- Submete apenas as vagas sobreviventes a uma análise profunda com **Google Gemini 2.5 Flash** (avaliando compatibilidade técnica, garantia de 100% remoto e idoneidade da empresa).
- Dispara um alerta estruturado e acionável no **Telegram** apenas para as oportunidades aprovadas com nota alta (Score ≥ 75).

---

## 2. Diagnóstico Quantitativo do Funil (Execução Real de Referência)

Na auditoria dos logs de produção do GitHub Actions (Runner `ubuntu-latest`), observou-se a seguinte volumetria:

```
[Métricas de Execução Real - 09/11/2026]
┌─────────────────────────────────────────────────────────────┐
│ 1. Raspagem Bruta Total:       141 vagas coletadas (100.0%) │
│    ├── Indeed (Brasil / Remote): 120 vagas (~85.1%)         │
│    └── LinkedIn (Direct View):    21 vagas (~14.9% - 429)   │
│                                                             │
│ 2. Deduplicação (seen_jobs):   135 vagas inéditas (95.7%)   │
│    └── 6 vagas já processadas em execuções anteriores       │
│                                                             │
│ 3. Pré-Filtro Python (Opt-out): 50 vagas sobreviventes      │
│    └── 85 vagas descartadas (62.9% de corte)                │
│        ├── Híbrido / Presencial:  48 vagas (56.5%)          │
│        ├── Júnior / Estágio:      24 vagas (28.2%)          │
│        └── Banco de Talentos:     13 vagas (15.3%)          │
│                                                             │
│ 4. Avaliação com IA (Gemini):   15 vagas avaliadas (quota)  │
│    ├── Vagas Reprovadas:          12 vagas (80.0%)          │
│    └── Vagas Aprovadas (≥ 75):     3 vagas (20.0%)          │
│                                                             │
│ 5. Alertas no Telegram:          3 notificações entregues   │
└─────────────────────────────────────────────────────────────┘
Tempo de Execução Total: ~18.5 segundos
Taxa de Conversão Final (Alerta / Bruto): 2.1%
```

**Insight Fundamental:** O sistema poupou a leitura manual de **138 vagas irrelevantes**, entregando as **3 melhores oportunidades** diretamente no celular em menos de 20 segundos.

---

## 3. Pilares da Especificação de Evolução (Roadmap v2.0 -> v3.0)

A evolução do sistema é dividida em 5 pilares estratégicos:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        ARQUITETURA DE EVOLUÇÃO                         │
├───────────────┬────────────────┬───────────────┬──────────────┬────────┤
│   PILAR 1     │    PILAR 2     │    PILAR 3    │   PILAR 4    │PILAR 5 │
│ Telemetria &  │ Resiliência &  │ Validação de  │ Active       │Gestão &│
│ Observabilidade│ Amplitude Scrap│ Empresa & IA  │ Learning     │ Kanban │
└───────────────┴────────────────┴───────────────┴──────────────┴────────┘
```

### 3.1. Pilar 1: Telemetria, Métricas Persistentes e Observabilidade do Funil
**Necessidade:** O usuário não sabia que 141 vagas eram raspadas por rodada, nem como o funil se comportava.

**Especificação Técnica:**
1. **Arquivo de Persistência `pipeline_metrics.json`:**
   - Armazena metadados de cada execução: `timestamp`, `trigger` (cron/dispatch/simulation), `raw_scraped`, `seen_before`, `unseen`, `pre_filtered_out`, `ai_evaluated`, `ai_approved`, `telegram_sent`, `duration_seconds` e taxas de conversão.
   - Mantém histórico rotativo das últimas 50 execuções.
   - Atualiza métricas agregadas acumuladas (total de vagas mineradas, média de aprovação).
2. **GitHub Actions Job Summary (`$GITHUB_STEP_SUMMARY`):**
   - Na execução do workflow, o `python_app/main.py` injeta automaticamente uma tabela Markdown com o status de saúde dos scrapers, o funil completo e os motivos de descarte.
   - Permite inspecionar a qualidade da rodada diretamente na aba Summary do GitHub Actions sem ter que abrir logs brutos.
3. **Painel de Auditoria no Companion UI:**
   - Visualizador de funil interativo na interface web.
   - Gráfico de barras com motivos de descarte.
   - Histórico clicável das últimas execuções.

### 3.2. Pilar 2: Resiliência de Scraping e Amplitude de Fontes
**Problema:** O LinkedIn bloqueia IPs de datacenter do GitHub Actions com HTTP 429 (`blocked: use a proxy`).

**Especificação Técnica:**
1. **Adição de Múltiplos Portais no `python-jobspy`:**
   - Configurar `site_name=["indeed", "linkedin", "glassdoor", "google"]`.
   - Google Jobs e Glassdoor possuem baixa taxa de bloqueio em runners em nuvem.
2. **Integração de Feeds de Vagas 100% Remotas via API/RSS:**
   - Inclusão de fontes públicas sem bloqueio de IP:
     - **Remotive API** (`https://remotive.com/api/remote-jobs`): Filtro de tecnologia com JSON direto.
     - **RemoteOK RSS/API** (`https://remoteok.com/api`): 100% remoto garantido na origem.
     - **Arbeitnow API** (`https://www.arbeitnow.com/api/job-board-api`): Suporte a tags `remote` e `visa_sponsorship`.
3. **Tratamento Suave de 429 e Jitter:**
   - Quando o LinkedIn responder com 429, capturar como aviso sem interromper a coleta dos outros portais.
   - Registrar no relatório: `LinkedIn: Bloqueio de IP detectado (429) · Indeed/Google Jobs: 100% funcional`.

### 3.3. Pilar 3: Validação Aprofundada da Empresa e Cultura via IA
**Problema:** Vagas muitas vezes não esclarecem se a empresa tem boa reputação, se atrasa pagamentos PJ ou se é apenas uma consultoria repassando vagas.

**Especificação Técnica:**
1. **Instrução de Análise Corporativa no Prompt do Gemini 2.5 Flash:**
   - Exigir que o modelo avalie:
     - Clareza do modelo de negócio da empresa.
     - Transparência do anúncio (salário/faixa, stack real, expectativas de entrega).
     - Identificação de red flags: exigência de exclusividade em contrato PJ sem benefícios, horas extras não remuneradas disfarçadas de "senso de dono", turnover evidente.
2. **Ativação Opcional de Gemini Search Grounding:**
   - Habilitar pesquisa em tempo real pelo nome da empresa para buscar avaliações no Glassdoor/ReclameAqui e notícias recentes de aportes ou lay-offs quando a empresa for anônima ou desconhecida.

### 3.4. Pilar 4: Active Learning & Feedback Loop no Telegram
**Problema:** Às vezes o usuário recebe uma vaga aprovada mas não tem interesse real no nicho específico daquela empresa.

**Especificação Técnica:**
1. **Inline Keyboard no Telegram:**
   - Cada notificação passa a conter botões interativos:
     - `[👍 Aprovada / Tenho Interesse]`
     - `[👎 Rejeitar / Muito Específica]`
     - `[🏢 Bloquear Empresa]`
2. **Ajuste Dinâmico de Pesos:**
   - As reações gravam preferências em `user_feedback.json` que são injetadas no prompt de avaliação do Gemini, ensinando o bot a refinar seu critério com base nas decisões reais do candidato.

### 3.5. Pilar 5: Gestão de Candidaturas & Sincronização
**Especificação Técnica:**
1. Salvar vagas aprovadas em um formato pronto para kanban (Notion Database via webhook ou Google Sheets via API).
2. Exportação de relatório em CSV/JSON diretamente pela interface do dashboard.

---

## 4. Estrutura de Dados das Métricas (`pipeline_metrics.json`)

```json
{
  "summary": {
    "total_runs": 12,
    "last_run_timestamp": "2026-11-09T01:49:48Z",
    "total_raw_scraped": 1692,
    "total_unseen_detected": 1420,
    "total_pre_filtered_out": 890,
    "total_ai_evaluated": 180,
    "total_ai_approved": 38,
    "total_telegram_alerts": 38,
    "avg_execution_time_seconds": 19.2,
    "overall_approval_rate_percent": 21.1
  },
  "runs": [
    {
      "run_id": "run_20261109_014948",
      "timestamp": "2026-11-09T01:49:48Z",
      "trigger": "github_actions",
      "status": "success",
      "execution_time_seconds": 18.5,
      "metrics": {
        "raw_scraped": 141,
        "seen_before": 6,
        "unseen": 135,
        "pre_filtered_out": 85,
        "surviving_pre_filter": 50,
        "ai_evaluated": 15,
        "ai_approved": 3,
        "ai_rejected": 12,
        "telegram_alerts_sent": 3
      },
      "funnel_rates": {
        "novelty_rate": 95.7,
        "pre_filter_pass_rate": 37.0,
        "ai_approval_rate": 20.0,
        "end_to_end_conversion": 2.1
      },
      "by_portal": {
        "indeed": 120,
        "linkedin": 21
      },
      "by_query": {
        "Full Stack - Remote": 20,
        "Full Stack - Brasil": 20,
        "AI Engineer - Remote": 20,
        "AI Engineer - Brasil": 20,
        "Desenvolvedor Python - Remote": 20,
        "Desenvolvedor Python - Brasil": 20,
        "Software Analyst - Remote": 11,
        "Software Analyst - Brasil": 10
      },
      "top_filter_reasons": {
        "presencial": 32,
        "híbrido": 16,
        "júnior": 18,
        "estágio": 6,
        "banco de talentos": 13
      },
      "health_notes": [
        "LinkedIn retornou código 429 em 1 requisição (bloqueio de IP de nuvem).",
        "Indeed respondeu com 100% de sucesso sem bloqueios."
      ]
    }
  ]
}
```

---

## 5. Cronograma e Fases de Entrega

| Fase | Escopo | Status |
|---|---|---|
| **Fase 1** | Registro de métricas no pipeline Python + persistência em `pipeline_metrics.json` | 🚀 Em Implementação |
| **Fase 1.1** | Geração automática do `$GITHUB_STEP_SUMMARY` com tabela no GitHub Actions | 🚀 Em Implementação |
| **Fase 1.2** | Visualizador de Auditoria, Funil e Métricas no Companion Dashboard | 🚀 Em Implementação |
| **Fase 2** | Inclusão de Glassdoor e Google Jobs no `scraper.py` com fallback resiliente | 📋 Especificado |
| **Fase 3** | Avaliação aprofundada de empresa no prompt do Gemini 2.5 Flash | ✅ Concluído no v2.0 |
| **Fase 4** | Botões interativos de feedback no Telegram com Active Learning | 📋 Próximo Ciclo |
