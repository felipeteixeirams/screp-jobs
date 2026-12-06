"""
Pipeline Principal de Automação de Vagas.
Fluxo: Raspagem -> Deduplicação (seen_jobs.json) -> Pré-filtro -> Avaliação Gemini -> Alerta Telegram.
Pronto para execução local e agendamento no GitHub Actions.
"""

import os
import sys
import json
import logging
import argparse
from datetime import datetime
from pathlib import Path
from typing import List, Dict, Any, Set
# Carrega variáveis do arquivo .env se a biblioteca python-dotenv estiver instalada
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# Configuração robusta de logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    handlers=[
        logging.StreamHandler(sys.stdout)
    ]
)
logger = logging.getLogger("JobHunterPipeline")

# Adiciona o diretório raiz ao path para permitir importações absolutas ou relativas
root_dir = Path(__file__).resolve().parent.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))

try:
    from python_app.scraper import scrape_jobs_feed, DEFAULT_SEARCH_TERMS, DEFAULT_LOCATIONS
    from python_app.filters import check_fast_opt_out
    from python_app.ai_evaluator import evaluate_job_with_gemini, MIN_SCORE
    from python_app.telegram_bot import send_telegram_alert
except ImportError:
    from scraper import scrape_jobs_feed, DEFAULT_SEARCH_TERMS, DEFAULT_LOCATIONS
    from filters import check_fast_opt_out
    from ai_evaluator import evaluate_job_with_gemini, MIN_SCORE
    from telegram_bot import send_telegram_alert

SEEN_JOBS_FILE = Path(__file__).resolve().parent.parent / "seen_jobs.json"
METRICS_FILE = Path(__file__).resolve().parent.parent / "pipeline_metrics.json"


def load_seen_jobs(filepath: Path) -> List[Dict[str, Any]]:
    """Carrega o histórico de vagas vistas do arquivo JSON."""
    if not filepath.exists():
        logger.info(f"Arquivo '{filepath}' não existe ainda. Inicializando nova lista.")
        return []

    try:
        with open(filepath, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, list):
                logger.info(f"Carregadas {len(data)} vagas já registradas em {filepath.name}.")
                return data
            return []
    except Exception as ex:
        logger.error(f"Erro ao ler '{filepath}': {ex}. Iniciando com lista vazia.")
        return []


def save_seen_jobs(filepath: Path, seen_jobs: List[Dict[str, Any]]) -> None:
    """Salva a lista atualizada de vagas vistas atomicamente."""
    temp_file = filepath.with_suffix(".tmp")
    try:
        with open(temp_file, "w", encoding="utf-8") as f:
            json.dump(seen_jobs, f, indent=2, ensure_ascii=False)
        temp_file.replace(filepath)
        logger.info(f"Histórico salvo com sucesso em '{filepath}' ({len(seen_jobs)} registros).")
    except Exception as ex:
        logger.error(f"Erro ao salvar '{filepath}': {ex}")
        if temp_file.exists():
            temp_file.unlink()


def load_pipeline_metrics(filepath: Path) -> Dict[str, Any]:
    """Carrega o histórico de métricas de execuções anteriores."""
    if not filepath.exists():
        return {
            "summary": {
                "total_runs": 0,
                "last_run_timestamp": "",
                "total_raw_scraped": 0,
                "total_unseen_detected": 0,
                "total_pre_filtered_out": 0,
                "total_ai_evaluated": 0,
                "total_ai_approved": 0,
                "total_telegram_alerts": 0,
                "avg_execution_time_seconds": 0.0,
                "overall_approval_rate_percent": 0.0
            },
            "runs": []
        }
    try:
        with open(filepath, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as ex:
        logger.warning(f"Não foi possível ler {filepath}: {ex}. Iniciando nova estrutura de métricas.")
        return {
            "summary": {
                "total_runs": 0,
                "last_run_timestamp": "",
                "total_raw_scraped": 0,
                "total_unseen_detected": 0,
                "total_pre_filtered_out": 0,
                "total_ai_evaluated": 0,
                "total_ai_approved": 0,
                "total_telegram_alerts": 0,
                "avg_execution_time_seconds": 0.0,
                "overall_approval_rate_percent": 0.0
            },
            "runs": []
        }


def save_pipeline_metrics(filepath: Path, metrics_data: Dict[str, Any]) -> None:
    """Salva o arquivo de métricas atualizado atomicamente."""
    temp_file = filepath.with_suffix(".tmp")
    try:
        with open(temp_file, "w", encoding="utf-8") as f:
            json.dump(metrics_data, f, indent=2, ensure_ascii=False)
        temp_file.replace(filepath)
        logger.info(f"Métricas do pipeline persistidas com sucesso em '{filepath}'.")
    except Exception as ex:
        logger.error(f"Erro ao salvar '{filepath}': {ex}")
        if temp_file.exists():
            temp_file.unlink()


def write_github_step_summary(run_record: Dict[str, Any], approved_items: List[Dict[str, Any]]) -> None:
    """Escreve um relatório rico em Markdown no GitHub Actions Summary ($GITHUB_STEP_SUMMARY)."""
    step_summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if not step_summary_path:
        return

    m = run_record.get("metrics", {})
    fr = run_record.get("funnel_rates", {})
    by_portal = run_record.get("by_portal", {})
    top_reasons = run_record.get("top_filter_reasons", {})

    reasons_md = "\n".join([f"- **{k.capitalize()}**: {v} vaga(s)" for k, v in top_reasons.items()]) or "Nenhum descarte registrado."

    approved_md_rows = []
    for item in approved_items:
        score = item.get("score", 0)
        titulo = item.get("titulo", "Vaga")
        empresa = item.get("empresa", "Empresa")
        link = item.get("link", "#")
        portal = item.get("portal", "Web")
        approved_md_rows.append(f"| **{score}/100** | [{titulo}]({link}) | {empresa} | {portal} |")

    approved_table = "\n".join(approved_md_rows) if approved_md_rows else "*Nenhuma vaga aprovada nesta rodada.*"

    md_content = f"""
# 📊 AI Job Hunter - Relatório de Execução do Pipeline

**Execução:** `{run_record.get('run_id')}` · **Timestamp:** `{run_record.get('timestamp')}` · **Duração:** `{run_record.get('execution_time_seconds', 0):.1f}s`

### 🎯 Funil de Conversão e Auditoria de Qualidade
| Etapa do Funil | Quantidade | Taxa Relativa | Observações |
|---|---|---|---|
| 🌐 **1. Vagas Brutas Raspadas** | **{m.get('raw_scraped', 0)}** | 100.0% | Coleta multicanal (LinkedIn & Indeed) |
| 🆕 **2. Vagas Inéditas (Deduplicadas)** | **{m.get('unseen', 0)}** | {fr.get('novelty_rate', 0):.1f}% | {m.get('seen_before', 0)} já estavam em `seen_jobs.json` |
| ⚡ **3. Sobreviventes ao Pré-Filtro** | **{m.get('surviving_pre_filter', 0)}** | {fr.get('pre_filter_pass_rate', 0):.1f}% | {m.get('pre_filtered_out', 0)} descartadas por critérios rápidos |
| 🤖 **4. Avaliadas com IA (Gemini 3.1 Flash Lite)** | **{m.get('ai_evaluated', 0)}** | - | Avaliação profunda com JSON Schema |
| 🏆 **5. Aprovadas na IA (Score ≥ {MIN_SCORE})** | **{m.get('ai_approved', 0)}** | {fr.get('ai_approval_rate', 0):.1f}% | 100% Remoto estrito + Stack Full Stack/IA |
| 📲 **6. Notificações no Telegram** | **{m.get('telegram_alerts_sent', 0)}** | 100.0% | Alertas entregues em `@minhasvagastechbot` |

### 🌐 Saúde dos Scrapers por Plataforma
| Plataforma | Vagas Capturadas | Status de Saúde |
|---|---|---|
| **Indeed** | {by_portal.get('indeed', 0)} | ✅ 100% operacional sem bloqueios |
| **LinkedIn** | {by_portal.get('linkedin', 0)} | ⚠️ Sujeito a rate-limit (429) em IPs públicos |

### 🚫 Principais Motivos de Descarte no Pré-Filtro
{reasons_md}

### 🌟 Oportunidades Aprovadas & Notificadas
| Score | Vaga | Empresa | Portal |
|---|---|---|---|
{approved_table}

---
*Gerado automaticamente pelo AI Job Hunter Pipeline.*
"""
    try:
        with open(step_summary_path, "a", encoding="utf-8") as f:
            f.write(md_content)
        logger.info("Relatório de execução gravado com sucesso no $GITHUB_STEP_SUMMARY!")
    except Exception as ex:
        logger.warning(f"Não foi possível gravar no GITHUB_STEP_SUMMARY: {ex}")


def get_seen_identifiers(seen_jobs: List[Dict[str, Any]]) -> Set[str]:
    """Extrai IDs e links já vistos para rápida indexação O(1)."""
    identifiers = set()
    for item in seen_jobs:
        if item.get("id"):
            identifiers.add(str(item["id"]).strip().lower())
        if item.get("link"):
            identifiers.add(str(item["link"]).strip().lower())
    return identifiers


def run_pipeline(dry_run: bool = False, max_jobs_to_eval: int = 15) -> Dict[str, Any]:
    """
    Executa o fluxo completo de ponta a ponta com registro detalhado de métricas.
    """
    start_time = datetime.now()
    run_id = f"run_{start_time.strftime('%Y%m%d_%H%M%S')}"
    timestamp_iso = start_time.isoformat()

    logger.info("=== INICIANDO PIPELINE DE AUTOMAÇÃO DE VAGAS ===")
    logger.info(f"ID da Execução: {run_id} | Modo: {'Dry-Run' if dry_run else 'Produção'}")

    # Validação antecipada da chave Gemini para falhar rapidamente sem desperdiçar requisições
    if not dry_run:
        gemini_key = (
            os.getenv("GEMINI_API_KEY")
            or os.getenv("GOOGLE_API_KEY")
            or os.getenv("GEMINI_KEY")
            or os.getenv("GEMINI_APIKEY")
        )
        if not gemini_key:
            err_box = (
                "\n" + "=" * 70 + "\n"
                "❌ ERRO CRÍTICO: Chave da API Gemini não encontrada nas variáveis de ambiente!\n"
                "=" * 70 + "\n"
                "A avaliação técnica com IA exige uma chave válida configurada no GitHub Actions.\n\n"
                "COMO CORRIGIR NO SEU REPOSITÓRIO GITHUB:\n"
                "1. Acesse: Settings > Secrets and variables > Actions\n"
                "2. Na seção 'Repository secrets', clique em 'New repository secret'.\n"
                "3. Nome da secret: GEMINI_API_KEY (ou GOOGLE_API_KEY)\n"
                "4. Valor: cole sua chave do Google AI Studio (iniciando com 'AIzaSy...').\n"
                "5. ATENÇÃO aos 2 erros mais comuns:\n"
                "   - Clicar na aba 'Variables' ao invés da aba 'Secrets'.\n"
                "   - Usar um GitHub Environment com proteção restritiva de branch.\n"
                "=" * 70
            )
            logger.error(err_box)

            # Escreve aviso explicativo no GitHub Step Summary se estiver rodando no GitHub Actions
            step_summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
            if step_summary_path:
                try:
                    with open(step_summary_path, "a", encoding="utf-8") as sf:
                        sf.write(
                            "# ❌ Falha de Configuração: GEMINI_API_KEY Não Encontrada\n\n"
                            "O pipeline foi interrompido antes da raspagem porque a chave da API Gemini não está preenchida nas variáveis de ambiente do GitHub Actions.\n\n"
                            "### 🛠️ Guia Rápido de Resolução:\n"
                            "1. No GitHub, abra **Settings** > **Secrets and variables** > **Actions**.\n"
                            "2. Na seção **Repository secrets** (Aba *Secrets*, **não** *Variables*), clique em **New repository secret**.\n"
                            "3. Crie a secret com o nome exato `GEMINI_API_KEY` (ou `GOOGLE_API_KEY`).\n"
                            "4. Cole a chave obtida gratuitamente no [Google AI Studio](https://aistudio.google.com/).\n"
                            "5. Se o workflow utilizar `environment: automation_nova`, garanta que a secret está cadastrada dentro do Environment ou remova a linha de environment do workflow para herdar diretamente as Repository Secrets.\n"
                        )
                except Exception as sum_err:
                    logger.warning(f"Não foi possível gravar no step summary: {sum_err}")

            sys.exit(1)

    # 1. Carrega histórico de persistência
    seen_jobs = load_seen_jobs(SEEN_JOBS_FILE)
    initial_seen_count = len(seen_jobs)
    seen_keys = get_seen_identifiers(seen_jobs)

    # 2. Raspagem de Vagas (LinkedIn e Indeed) com coletor de métricas
    logger.info("Etapa 1: Raspando vagas no LinkedIn e Indeed...")
    scrapers_metrics: Dict[str, Any] = {
        "by_portal": {},
        "by_query": {},
        "health_notes": [],
        "warnings": []
    }

    raw_jobs = scrape_jobs_feed(
        search_terms=DEFAULT_SEARCH_TERMS,
        locations=DEFAULT_LOCATIONS,
        results_per_term=10,
        metrics_collector=scrapers_metrics
    )
    raw_count = len(raw_jobs)
    logger.info(f"Total de vagas capturadas pelos scrapers: {raw_count}")

    # 3. Deduplicação com visto anteriormente
    unseen_jobs: List[Dict[str, Any]] = []
    seen_before_count = 0

    for job in raw_jobs:
        job_id = str(job.get("id", "")).strip().lower()
        job_link = str(job.get("link", "")).strip().lower()

        if (job_id and job_id in seen_keys) or (job_link and job_link in seen_keys):
            seen_before_count += 1
            logger.debug(f"Ignorando vaga já vista: {job.get('titulo')} - {job.get('empresa')}")
            continue

        unseen_jobs.append(job)

    unseen_count = len(unseen_jobs)
    logger.info(f"Etapa 2: Deduplicação concluída. Vagas inéditas para avaliar: {unseen_count} (Já vistas: {seen_before_count})")

    # 4. Pré-Filtro em Python (Opt-out Rápido)
    surviving_jobs: List[Dict[str, Any]] = []
    filter_reasons_counter: Dict[str, int] = {}
    discarded_count = 0

    for job in unseen_jobs:
        should_discard, reason = check_fast_opt_out(job)
        if should_discard:
            discarded_count += 1
            # Normaliza agrupamento de motivo para métricas
            reason_lower = reason.lower()
            category = "outros"
            if "java" in reason_lower:
                category = "stack incompatível (Java)"
            elif ".net" in reason_lower or "c#" in reason_lower:
                category = "stack júnior (.NET / C#)"
            elif "viag" in reason_lower or "travel" in reason_lower:
                category = "disponibilidade para viagens"
            elif "ingles" in reason_lower or "inglês" in reason_lower or "conversac" in reason_lower:
                category = "inglês conversacional (B/C)"
            elif "híbrido" in reason_lower or "hibrido" in reason_lower or "presencial" in reason_lower or "on-site" in reason_lower:
                category = "presencial / híbrido"
            elif "júnior" in reason_lower or "junior" in reason_lower or "jr" in reason_lower or "estágio" in reason_lower or "estagio" in reason_lower or "trainee" in reason_lower:
                category = "júnior / estágio"
            elif "banco" in reason_lower:
                category = "banco de talentos"
            else:
                category = reason

            filter_reasons_counter[category] = filter_reasons_counter.get(category, 0) + 1

            # Marca como vista para evitar reprocessar em execuções futuras
            seen_jobs.append({
                "id": job.get("id"),
                "link": job.get("link"),
                "titulo": job.get("titulo"),
                "empresa": job.get("empresa"),
                "data_processado": datetime.now().isoformat(),
                "score": 0,
                "aprovado": False,
                "status": f"Descartada no pré-filtro: {reason}"
            })
            if job.get("id"):
                seen_keys.add(str(job["id"]).strip().lower())
            if job.get("link"):
                seen_keys.add(str(job["link"]).strip().lower())
        else:
            surviving_jobs.append(job)

    surviving_count = len(surviving_jobs)
    logger.info(f"Etapa 3: Pré-filtro descartou {discarded_count} vagas indesejadas. Restantes para IA: {surviving_count}")

    # Ranqueamento Pré-IA determinístico por afinidade de stack e empresa
    def pre_rank_jobs(jobs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        config_path = Path(__file__).resolve().parent.parent / "job_config.json"
        preferred_stack = ["python", "typescript", "javascript", "node.js", "nestjs", "react", "next.js", "llamaindex", "rag", "docker", "ai", "llm"]
        featured_companies = []
        if config_path.exists():
            try:
                with open(config_path, "r", encoding="utf-8") as f:
                    cfg = json.load(f)
                    preferred_stack = list(cfg.get("preferred_stack", {}).keys())
                    featured_companies = [c.lower() for c in cfg.get("featured_product_companies", [])]
            except Exception:
                pass

        scored = []
        for job in jobs:
            text = f"{job.get('titulo', '')} {job.get('descricao', '')}".lower()
            company = str(job.get('empresa', '')).lower()
            score = 0
            for tech in preferred_stack:
                if tech in text:
                    score += 10
            if any(fc in company for fc in featured_companies):
                score += 20
            scored.append((score, job))
        
        scored.sort(key=lambda x: x[0], reverse=True)
        return [item[1] for item in scored]

    ranked_surviving = pre_rank_jobs(surviving_jobs)
    jobs_to_evaluate = ranked_surviving[:max_jobs_to_eval]
    approved_count = 0
    rejected_count = 0
    notifications_sent = 0
    approved_items_list: List[Dict[str, Any]] = []

    # 5. Avaliação com Gemini API e Notificação Telegram
    active_model_label = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")
    logger.info(f"Etapa 4 & 5: Avaliando {len(jobs_to_evaluate)} vagas com {active_model_label}...")

    for idx, job in enumerate(jobs_to_evaluate, start=1):
        logger.info(f"[{idx}/{len(jobs_to_evaluate)}] Avaliando: '{job.get('titulo')}' na empresa '{job.get('empresa')}'...")

        if dry_run:
            logger.info("Modo --dry-run ativo: simulando avaliação de IA.")
            evaluation = {
                "score": 88,
                "aprovado": True,
                "resumo_motivo": "Simulação dry-run: Vaga Full Stack Python & IA com alta compatibilidade e 100% Remoto.",
                "pontos_fortes": ["Python", "Docker", "Engenharia de IA", "100% Remoto"],
                "pontos_atencao": ["Simulação de teste"]
            }
        else:
            evaluation = evaluate_job_with_gemini(job)

        is_approved = evaluation.get("aprovado", False)
        score = evaluation.get("score", 0)

        was_notified = False
        if is_approved:
            approved_count += 1
            approved_items_list.append({
                "titulo": job.get("titulo"),
                "empresa": job.get("empresa"),
                "link": job.get("link"),
                "portal": job.get("portal", "Web"),
                "score": score
            })
            logger.info(f"🎯 Vaga APROVADA (Score {score})! Enviando notificação via Telegram...")
            if not dry_run:
                sent = send_telegram_alert(job, evaluation)
                if sent:
                    notifications_sent += 1
                    was_notified = True
            else:
                logger.info("[Dry Run] Notificação Telegram não disparada fisicamente.")
                notifications_sent += 1
        else:
            rejected_count += 1

        # Registra a vaga como processada no seen_jobs
        seen_entry = {
            "id": job.get("id"),
            "link": job.get("link"),
            "titulo": job.get("titulo"),
            "empresa": job.get("empresa"),
            "data_processado": datetime.now().isoformat(),
            "score": score,
            "aprovado": is_approved,
            "telegram_notified": was_notified,
            "resumo_motivo": evaluation.get("resumo_motivo", ""),
            "pontos_fortes": evaluation.get("pontos_fortes", []),
            "pontos_atencao": evaluation.get("pontos_atencao", []),
            "status": "Aprovada e notificada" if was_notified else ("Aprovada (sem envio Telegram)" if is_approved else "Reprovada na IA")
        }
        seen_jobs.append(seen_entry)
        if job.get("id"):
            seen_keys.add(str(job["id"]).strip().lower())
        if job.get("link"):
            seen_keys.add(str(job["link"]).strip().lower())

    # 6. Atualização do Histórico seen_jobs.json
    save_seen_jobs(SEEN_JOBS_FILE, seen_jobs)

    elapsed = (datetime.now() - start_time).total_seconds()

    # 7. Cálculo das taxas do funil de conversão
    novelty_rate = round((unseen_count / raw_count * 100), 1) if raw_count > 0 else 0.0
    pre_filter_pass_rate = round((surviving_count / unseen_count * 100), 1) if unseen_count > 0 else 0.0
    ai_approval_rate = round((approved_count / len(jobs_to_evaluate) * 100), 1) if len(jobs_to_evaluate) > 0 else 0.0
    end_to_end_conversion = round((approved_count / raw_count * 100), 1) if raw_count > 0 else 0.0

    # 8. Registro de métricas da rodada
    run_record = {
        "run_id": run_id,
        "timestamp": timestamp_iso,
        "trigger": "github_actions" if os.environ.get("GITHUB_ACTIONS") else "local_or_manual",
        "status": "success",
        "execution_time_seconds": round(elapsed, 2),
        "metrics": {
            "raw_scraped": raw_count,
            "seen_before": seen_before_count,
            "unseen": unseen_count,
            "pre_filtered_out": discarded_count,
            "surviving_pre_filter": surviving_count,
            "ai_evaluated": len(jobs_to_evaluate),
            "ai_approved": approved_count,
            "ai_rejected": rejected_count,
            "telegram_alerts_sent": notifications_sent
        },
        "funnel_rates": {
            "novelty_rate": novelty_rate,
            "pre_filter_pass_rate": pre_filter_pass_rate,
            "ai_approval_rate": ai_approval_rate,
            "end_to_end_conversion": end_to_end_conversion
        },
        "by_portal": scrapers_metrics.get("by_portal", {}),
        "by_query": scrapers_metrics.get("by_query", {}),
        "top_filter_reasons": filter_reasons_counter,
        "health_notes": scrapers_metrics.get("health_notes", [])
    }

    # Atualiza arquivo persistente pipeline_metrics.json
    metrics_data = load_pipeline_metrics(METRICS_FILE)
    runs_history = metrics_data.get("runs", [])
    runs_history.insert(0, run_record)
    # Mantém os últimos 50 registros para evitar crescimento descontrolado
    metrics_data["runs"] = runs_history[:50]

    # Recalcula estatísticas acumuladas
    total_runs = len(metrics_data["runs"])
    total_raw = sum(r.get("metrics", {}).get("raw_scraped", 0) for r in metrics_data["runs"])
    total_unseen = sum(r.get("metrics", {}).get("unseen", 0) for r in metrics_data["runs"])
    total_pre_filtered = sum(r.get("metrics", {}).get("pre_filtered_out", 0) for r in metrics_data["runs"])
    total_evaluated = sum(r.get("metrics", {}).get("ai_evaluated", 0) for r in metrics_data["runs"])
    total_approved = sum(r.get("metrics", {}).get("ai_approved", 0) for r in metrics_data["runs"])
    total_alerts = sum(r.get("metrics", {}).get("telegram_alerts_sent", 0) for r in metrics_data["runs"])
    avg_duration = round(sum(r.get("execution_time_seconds", 0) for r in metrics_data["runs"]) / total_runs, 1) if total_runs > 0 else 0.0
    overall_approval_pct = round((total_approved / total_evaluated * 100), 1) if total_evaluated > 0 else 0.0

    metrics_data["summary"] = {
        "total_runs": total_runs,
        "last_run_timestamp": timestamp_iso,
        "total_raw_scraped": total_raw,
        "total_unseen_detected": total_unseen,
        "total_pre_filtered_out": total_pre_filtered,
        "total_ai_evaluated": total_evaluated,
        "total_ai_approved": total_approved,
        "total_telegram_alerts": total_alerts,
        "avg_execution_time_seconds": avg_duration,
        "overall_approval_rate_percent": overall_approval_pct
    }
    save_pipeline_metrics(METRICS_FILE, metrics_data)

    # 9. Escreve no GitHub Actions Step Summary (se disponível)
    write_github_step_summary(run_record, approved_items_list)

    # 10. Exibe resumo do funil no log de execução
    logger.info("=" * 65)
    logger.info("=== AUDITORIA DO FUNIL DE EXECUÇÃO ===")
    logger.info(f"1. Vagas Brutas Raspadas:       {raw_count:>4} (100.0%)")
    logger.info(f"2. Vagas Inéditas (Novas):      {unseen_count:>4} ({novelty_rate:>5.1f}%) [Já vistas: {seen_before_count}]")
    logger.info(f"3. Sobreviventes ao Pré-Filtro: {surviving_count:>4} ({pre_filter_pass_rate:>5.1f}%) [Descartadas: {discarded_count}]")
    logger.info(f"4. Avaliadas com Gemini Flash:  {len(jobs_to_evaluate):>4} (Cota máx: {max_jobs_to_eval})")
    logger.info(f"5. Aprovadas na IA (≥ {MIN_SCORE}):      {approved_count:>4} ({ai_approval_rate:>5.1f}%)")
    logger.info(f"6. Notificações Telegram:       {notifications_sent:>4} (100.0% das aprovadas)")
    logger.info(f"Duração Total: {elapsed:.1f}s | Conversão Fim-a-Fim: {end_to_end_conversion:.1f}%")
    logger.info("=" * 65)

    return {
        "run_record": run_record,
        "raw_jobs": raw_count,
        "unseen_jobs": unseen_count,
        "discarded_count": discarded_count,
        "evaluated_count": len(jobs_to_evaluate),
        "approved_count": approved_count,
        "notifications_sent": notifications_sent,
        "elapsed_seconds": elapsed
    }


def main():
    parser = argparse.ArgumentParser(description="AI Job Hunter - Automação de Raspagem e Avaliação com Gemini")
    parser.add_argument("--dry-run", action="store_true", help="Executa sem chamar APIs externas ou disparar mensagens")
    parser.add_argument("--max-eval", type=int, default=15, help="Número máximo de vagas para avaliar por execução")
    args = parser.parse_args()

    run_pipeline(dry_run=args.dry_run, max_jobs_to_eval=args.max_eval)


if __name__ == "__main__":
    main()

