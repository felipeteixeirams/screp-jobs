# Especificação de Melhorias e Evolução - AI Job Hunter

## 1. Visão Geral
Este documento define as especificações técnicas para correções e evoluções identificadas na automação do **AI Job Hunter**. O objetivo é aumentar a precisão do pré-filtro, melhorar a resiliência do pipeline CI/CD e otimizar a busca de vagas remotas.

---

## 2. Oportunidades Identificadas & Especificação Técnica

### 2.1. Tratamento Unicode no Pré-filtro de Palavras-chave
- **Módulo**: `python_app/filters.py`
- **Problema**: A utilização de `\b` em expressões regulares do Python pode falhar ao tratar limites de palavras (*word boundaries*) com caracteres acentuados (ex: `júnior`, `estágio`).
- **Especificação de Correção**:
  - Utilizar a flag `re.UNICODE` ou refatorar o padrão de busca para considerar delimitadores de pontuação e espaços em branco explicativos `(?:^|\W)` e `(?=$|\W)` em vez de apenas `\b`.
  - Normalizar strings removendo acentos antes da verificação (utilizando `unicodedata.normalize`).

### 2.2. Resiliência a Concorrência no Git Push (CI/CD)
- **Módulo**: `.github/workflows/job_scraper.yml`
- **Problema**: Em execuções simultâneas ou envios de commits manuais durante a execução da Action, o `git push` pode falhar por não estar sincronizado com a branch remota.
- **Especificação de Correção**:
  - Adicionar o comando `git pull --rebase origin main` antes do `git push` na etapa de commit das atualizações do `seen_jobs.json`.

### 2.3. Otimização de Busca de Vagas Remotas Brasil
- **Módulo**: `python_app/scraper.py`
- **Problema**: O parâmetro `is_remote` forçado como `False` ao buscar a localidade `"Brasil"` reduz o alcance de vagas remotas nacionais no Indeed.
- **Especificação de Correção**:
  - Ajustar a lógica de envio de parâmetros para consultar vagas remotas no Brasil mantendo `is_remote=True` combinado com `country_indeed="brazil"`.

---

## 3. Critérios de Aceite
1. O pré-filtro deve desqualificar vagas contendo palavras acentuadas (ex: `júnior`) de forma determinística independente do limite de palavras.
2. O workflow do GitHub Actions deve concluir o commit sem falhas mesmo quando houver novos commits na branch principal.
3. Todas as alterações devem passar nos testes e validações de build.
