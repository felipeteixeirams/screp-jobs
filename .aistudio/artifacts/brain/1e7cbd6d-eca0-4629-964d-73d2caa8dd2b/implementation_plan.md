# Plano de Evolução: Visibilidade de Filtros e Gestão em Tempo Real na UI

Implementar melhorias na interface web para permitir a inspeção detalhada de vagas filtradas/rejeitadas, visualização de cronologia e gestão instantânea de parâmetros de automação diretamente no painel.

---

## 1. Visão Geral e Escopo
- **Objetivo**: Fornecer total transparência sobre quais vagas foram descartadas pelo pré-filtro ou pela IA, o motivo exato e o timestamp, permitindo ao usuário ajustar filtros e termos de opt-out em tempo real na UI.
- **Abordagem**: Aprimorar a aba **Histórico** e **Monitor** com filtros dedicados por status (Aprovada, Reprovada na IA, Descartada no Pré-Filtro) e busca por termo/empresa.

---

## 2. Experiência do Usuário & Visual Design
- **Aba Histórico (`seen_jobs.json`)**:
  - Filtros rápidos por status: *Todas*, *Aprovadas*, *Descartadas no Pré-Filtro*, *Reprovadas na IA*.
  - Exibição clara do motivo do descarte (ex: *"Contém termo indesejado: 'presencial'"* ou *"Score < 75"*).
  - Cronologia e data de processamento de cada vaga.
- **Gestão de Parâmetros**:
  - Inclusão e remoção instantânea de palavras-chave de opt-out e termos de busca na UI com salvamento no LocalStorage e sincronização com o backend.

---

## 3. Decisões Técnicas
- **Persistência Local e Sincronização**: O painel web gerencia os estados e os envia para o backend Express (`server.ts`), que persiste em `seen_jobs.json`.
- **Filtros no Frontend**: Busca e filtragem instantânea em memória sobre a lista completa de vagas vistas.

---

## 4. Arquitetura e Componentes
```
[ Painel Web React (Histórico & Filtros) ] 
            │ (API REST /api/seen_jobs)
            ▼
[ Servidor Express (server.ts) ] 
            │ (Leitura / Escrita)
            ▼
[ seen_jobs.json & pipeline_metrics.json ]
```
