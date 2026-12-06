# Regras de Domínio Canônicas - Sistema de Automação de Vagas

> **AVISO PARA AGENTES DE IA**: Este documento é a **FONTE DA VERDADE** para os critérios de domínio aprovados pelo usuário (Felipe Teixeira). **NÃO faça perguntas novamente** ao usuário sobre os tópicos documentados aqui. Qualquer alteração ou nova funcionalidade deve respeitar estritamente estas diretrizes.

---

## 1. Matriz de Decisão Canônica

### 1.1 Senioridade
- **Níveis Aprovados**: **Pleno**, **Sênior**, **Especialista** e **Tech Lead**.
- **Descarte Imediato (Opt-out no Pré-filtro)**:
  - `estágio`, `estagio`, `internship`, `intern`
  - `júnior`, `junior`, `jr`
  - `trainee`
  - `banco de talentos`, `banco de currículos`
- **Comportamento**: Vagas com esses termos no título ou na descrição são descartadas antes de qualquer requisição à API Gemini para poupar tokens e cota.

### 1.2 Localização, Modelo de Trabalho e Viagens
- **100% Remoto (Brasil)**: Aprovado com prioridade máxima.
- **Híbrido**: Aprovado.
- **Presencial (Regra Estrita)**:
  - Permitido **EXCLUSIVAMENTE** se o local da vaga for **Campo Grande (MS)**.
  - Ou se a descrição da vaga mencionar explicitamente que aceita candidatos de outras regiões / pacote de relocação (mudança de endereço).
  - Vagas presenciais em outras cidades (ex: São Paulo, Curitiba, Belo Horizonte) que exijam comparecimento físico obrigatório são **descartadas imediatamente**.
- **Disponibilidade para Viagens a Negócios (Descarte Imediato)**:
  - Vagas que exijam **disponibilidade para viajar a negócios/trabalho**, viagens eventuais/frequentes ou `business travel` são **descartadas imediatamente** no pré-filtro e na avaliação da IA.
  - **Importante**: Esta regra não se confunde com a avaliação de mudança de endereço/relocação, que continua sendo avaliada normalmente pelo critério presencial/localização.

### 1.3 Regime de Contratação
- **PJ (Pessoa Jurídica)**: Aprovado.
- **CLT**: Aprovado.
- **Diretriz**: Ambos os regimes são aceitos de forma indistinta. A IA não deve penalizar uma vaga por ser PJ ou por ser CLT, registrando a modalidade encontrada para informação do usuário.

### 1.4 Notificações e Limites do Telegram
- **Janela de Envio**: **24 horas por dia, 7 dias por semana (24/7)**, disparadas automaticamente após as rodadas do cron (a cada 6 horas no GitHub Actions).
- **Proteção contra Flood Limits (Rate Limiting)**:
  - Intervalo obrigatório de **1.5 segundos** entre o envio sequencial de mensagens (`time.sleep(1.5)`).
  - Tratamento automático de resposta HTTP `429 Too Many Requests` respeitando o tempo de espera retornado pelo Telegram (`retry_after`) ou pausa progressiva com retry.
- **Controle de Duplicidade de Notificação**:
  - Toda vaga enviada ao Telegram tem sua entrada atualizada em `seen_jobs.json` com `telegram_notified: true`.
  - Nenhuma vaga com `telegram_notified: true` pode ter mensagem disparada novamente ao Telegram.

### 1.5 Deduplicação e Persistência
- **Chave Composta**:
  - ID canônico do portal (ex: 10 dígitos do LinkedIn, chave `jk` do Indeed).
  - URL normalizada (sem parâmetros de rastreamento `utm_*` ou sessões).
  - Hash/Slug normalizado de `titulo` + `empresa`.
- **Histórico Global**: Persistido permanentemente em `seen_jobs.json`.
- **Driver de Merge Git**: Gerenciado por `python_app/merge_state.py` configurado via `.gitattributes` para evitar conflitos de merge durante execuções automáticas do GitHub Actions.

### 1.6 Fontes de Vagas Ativas
1. **LinkedIn** (JobSpy / endpoints públicos)
2. **Indeed Brasil** (JobSpy)
3. **Nerdin** (`https://www.nerdin.com.br/vagas`) - Portal focado em tecnologia no Brasil com parsing HTML e paginação estruturada.

### 1.7 Stack Técnica e Proficiência Real por Ecossistema
- **Tecnologias Core (Pleno / Sênior)**: **Python**, **JavaScript**, **TypeScript**, **Node.js**, **NestJS**, **React/Next.js**, **LlamaIndex**, **RAG**, **Docker**.
- **Stack em Nível Júnior (< 1 ano — Reprovação para vagas dedicadas)**:
  - **C# e .NET** (`ASP.NET`, `Entity Framework`): O candidato possui **menos de 1 ano de experiência (nível júnior)** e não domina a configuração completa de ambiente nem os ritos de projetos .NET. Vagas dedicadas a .NET/C# (ex: *"Desenvolvedor .NET Pleno"*) são descartadas ou recebem forte redução de score (reprovadas).
- **Stack Eliminatória (Descarte Imediato - Java e Ecossistema)**:
  - Vagas que exigem **Java** ou frameworks/bibliotecas do ecossistema Java (**Java EE**, **J2EE**, **Jakarta EE**, **Spring Boot**, **Spring Framework**, **Spring MVC/Cloud/Data/Security/WebFlux**, **Hibernate**, **JPA**, **Quarkus**, **Micronaut**, **JSF**, **JSP**, **Servlets**, **Struts**, **PrimeFaces**, **JBoss**, **WildFly**, **Maven**, **JUnit**, **Mockito**, **Lombok**, **MyBatis**, etc.) são **descartadas imediatamente** no pré-filtro e reprovadas na IA.
  - **Nota**: `JavaScript` e `TypeScript` NÃO são afetados por essa regra (limites estritos de palavra `\bjava\b`).

### 1.8 Idioma (Inglês Nível A2) e Anti-Alucinação
- **Nível Real do Candidato**: **A2 (básico)** — capaz apenas de leitura e escrita técnica básica (código, documentação e pull requests).
- **Descarte Imediato (Qualquer Conversação ou Nível B/C)**:
  - Vagas que exigem **qualquer conversação em inglês** (mesmo *"conversação técnica"*, *"sem necessidade de fluência nativa"*, *"inglês intermediário"*, **nível B1/B2/C1/C2**, **inglês fluente/avançado**, reuniões, dailies ou calls com clientes/time global) são **descartadas imediatamente** no pré-filtro e reprovadas na IA (`aprovado = False`).
  - A IA **NUNCA** deve listar exigência de conversação em inglês como ponto forte.
- **Anti-Alucinação Mandatória para o Gemini**:
  - O avaliador **NUNCA** deve assumir ou deduzir que a vaga exige conversação em inglês para daily meetings se isso não estiver escrito **literalmente e explicitamente** na descrição.
  - Vagas que pedem apenas leitura e escrita técnica não devem ser penalizadas.

### 1.9 Modos de Operação na UI (Dashboard)
- **Modo Fresh Scrape**: Coleta ao vivo nas 3 fontes, filtragem, avaliação e persistência.
- **Modo Auditoria de Histórico**: Carrega e audita os dados já persistidos em `seen_jobs.json`, permitindo reavaliação de prompts e análise sem disparar novas raspagens externas ou interferir no GitHub Actions.

---

## 2. Mapeamento de Regras para Expansão Futura (Roadmap)

As seguintes regras foram identificadas e mapeadas para posterior ativação pelo usuário quando desejado:

1. **Janela de Data de Publicação**:
   - Possibilidade de descartar vagas com data de postagem superior a 30 dias (evitando vagas "fantasmas").
2. **Transparência e Piso Salarial**:
   - Adicionar marcador visual no Telegram para vagas que divulgam faixa salarial (ex: `💰 R$ 10.000+`).
3. **Blacklist / Whitelist de Empresas**:
   - Capacidade de silenciar consultorias específicas ou priorizar empresas de produto.
4. **Agrupamento Consolidado no Telegram**:
   - Opção de enviar resumo consolidado em mensagem única quando houver mais de 5 vagas aprovadas na mesma rodada, respeitando o limite de 4096 caracteres do Telegram.
