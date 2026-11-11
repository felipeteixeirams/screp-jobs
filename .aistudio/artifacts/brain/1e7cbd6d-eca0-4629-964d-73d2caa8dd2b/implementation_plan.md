# Plano de Evolução: Deduplicação Avançada e Prevenção de Notificações Redundantes

Aprimorar os mecanismos de deduplicação e controle de notificações no pipeline Python e no servidor Express para garantir chave composta inteligente e rastreamento rigoroso de alertas enviados ao Telegram (`telegram_notified: true`).

---

## 1. Visão Geral e Escopo
- **Deduplicação Inteligente (Chave Composta)**: Além do ID nativo, utiliza uma chave robusta combinando URL canônica normalizada, título da vaga (normalizado em minúsculas e sem pontuação) e nome da empresa.
- **Rastreamento de Notificação (`telegram_notified: true`)**: Garante que nenhuma vaga já notificada volte a disparar alertas no Telegram, mesmo que seja reprocessada ou reavaliada em lotes futuros.
- **Persistência Global Permanente**: Atualização dos registros em `seen_jobs.json` mantendo histórico perpétuo.

---

## 2. Arquitetura da Solução

```
[ Coleta / Scraper (LinkedIn & Indeed) ]
                  │
                  ▼
[ Deduplicação por Chave Composta ] (ID + Link Canônico + Hash Normalizado Título/Empresa)
                  │
                  ▼
[ Pré-Filtro Python ] (Opt-out de termos indesejados)
                  │
                  ▼
[ Avaliação Gemini 2.5 Flash ]
                  │
                  ▼
[ Verificação de telegram_notified ] ──(Se já true)──> [ Salva sem reenviar alerta ]
                  │
              (Se false / nova)
                  │
                  ▼
[ Disparo no Telegram & telegram_notified: true ]
```

---

## 3. Principais Mudanças em Código
1. **Python (`python_app/scraper.py` & `main.py`)**:
   - Implementar função de geração de chave composta `get_composite_job_key(job)`.
   - Verificar chave composta contra `seen_jobs.json`.
   - Adicionar checagem estrita de `telegram_notified == True` antes de efetuar novo disparo na API do Telegram.
2. **Node.js (`server.ts`)**:
   - Atualizar simulações e rotas em `server.ts` para aplicar a mesma chave composta de deduplicação e o campo `telegram_notified: true`.
