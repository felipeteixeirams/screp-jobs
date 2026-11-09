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
from dotenv import load_dotenv

# Carrega variáveis do arquivo .env se presente
load_dotenv()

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
    from python_app.ai_evaluator import evaluate_job_with_gemini
    from python_app.telegram_bot import send_telegram_alert
except ImportError:
    from scraper import scrape_jobs_feed, DEFAULT_SEARCH_TERMS, DEFAULT_LOCATIONS
    from filters import check_fast_opt_out
    from ai_evaluator import evaluate_job_with_gemini
    from telegram_bot import send_telegram_alert

SEEN_JOBS_FILE = Path(__file__).resolve().parent.parent / "seen_jobs.json"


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
    Executa o fluxo completo de ponta a ponta.
    """
    start_time = datetime.now()
    logger.info("=== INICIANDO PIPELINE DE AUTOMAÇÃO DE VAGAS ===")

    # 1. Carrega histórico de persistência
    seen_jobs = load_seen_jobs(SEEN_JOBS_FILE)
    seen_keys = get_seen_identifiers(seen_jobs)

    # 2. Raspagem de Vagas (LinkedIn e Indeed)
    logger.info("Etapa 1: Raspando vagas no LinkedIn e Indeed...")
    raw_jobs = scrape_jobs_feed(
        search_terms=DEFAULT_SEARCH_TERMS,
        locations=DEFAULT_LOCATIONS,
        results_per_term=10
    )
    logger.info(f"Total de vagas capturadas pelos scrapers: {len(raw_jobs)}")

    # 3. Deduplicação com visto anteriormente
    unseen_jobs: List[Dict[str, Any]] = []
    for job in raw_jobs:
        job_id = str(job.get("id", "")).strip().lower()
        job_link = str(job.get("link", "")).strip().lower()

        if (job_id and job_id in seen_keys) or (job_link and job_link in seen_keys):
            logger.debug(f"Ignorando vaga já vista: {job.get('titulo')} - {job.get('empresa')}")
            continue

        unseen_jobs.append(job)

    logger.info(f"Etapa 2: Deduplicação concluída. Vagas inéditas para avaliar: {len(unseen_jobs)}")

    # 4. Pré-Filtro em Python (Opt-out Rápido)
    surviving_jobs: List[Dict[str, Any]] = []
    discarded_count = 0

    for job in unseen_jobs:
        should_discard, reason = check_fast_opt_out(job)
        if should_discard:
            discarded_count += 1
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

    logger.info(f"Etapa 3: Pré-filtro descartou {discarded_count} vagas indesejadas. Restantes para IA: {len(surviving_jobs)}")

    # Limita o número de avaliações por execução para respeitar cotas da API
    jobs_to_evaluate = surviving_jobs[:max_jobs_to_eval]
    approved_count = 0
    notifications_sent = 0

    # 5. Avaliação com Gemini API e Notificação Telegram
    logger.info(f"Etapa 4 & 5: Avaliando {len(jobs_to_evaluate)} vagas com Gemini 2.5 Flash...")

    for idx, job in enumerate(jobs_to_evaluate, start=1):
        logger.info(f"[{idx}/{len(jobs_to_evaluate)}] Avaliando: '{job.get('titulo')}' na empresa '{job.get('empresa')}'...")

        if dry_run:
            logger.info("Modo --dry-run ativo: simulando avaliação de IA.")
            evaluation = {
                "score": 85,
                "aprovado": True,
                "resumo_motivo": "Simulação dry-run: Vaga Full Stack Python & IA com alta compatibilidade.",
                "pontos_fortes": ["Python", "Docker", "Engenharia de IA"],
                "pontos_atencao": ["Modelo de teste"]
            }
        else:
            evaluation = evaluate_job_with_gemini(job)

        is_approved = evaluation.get("aprovado", False)
        score = evaluation.get("score", 0)

        if is_approved:
            approved_count += 1
            logger.info(f"🎯 Vaga APROVADA (Score {score})! Enviando notificação via Telegram...")
            if not dry_run:
                sent = send_telegram_alert(job, evaluation)
                if sent:
                    notifications_sent += 1
            else:
                logger.info("[Dry Run] Notificação Telegram não disparada fisicamente.")
                notifications_sent += 1

        # Registra a vaga como processada no seen_jobs
        seen_entry = {
            "id": job.get("id"),
            "link": job.get("link"),
            "titulo": job.get("titulo"),
            "empresa": job.get("empresa"),
            "data_processado": datetime.now().isoformat(),
            "score": score,
            "aprovado": is_approved,
            "resumo_motivo": evaluation.get("resumo_motivo", ""),
            "pontos_fortes": evaluation.get("pontos_fortes", []),
            "pontos_atencao": evaluation.get("pontos_atencao", []),
            "status": "Aprovada e notificada" if is_approved else "Reprovada na IA"
        }
        seen_jobs.append(seen_entry)
        if job.get("id"):
            seen_keys.add(str(job["id"]).strip().lower())
        if job.get("link"):
            seen_keys.add(str(job["link"]).strip().lower())

    # 6. Atualização do Histórico seen_jobs.json
    save_seen_jobs(SEEN_JOBS_FILE, seen_jobs)

    elapsed = (datetime.now() - start_time).total_seconds()
    logger.info(f"=== PIPELINE FINALIZADO EM {elapsed:.1f}s ===")
    logger.info(f"Vagas brutas: {len(raw_jobs)} | Novas: {len(unseen_jobs)} | Filtradas: {discarded_count} | Avaliadas: {len(jobs_to_evaluate)} | Aprovadas: {approved_count} | Alertas: {notifications_sent}")

    return {
        "raw_jobs": len(raw_jobs),
        "unseen_jobs": len(unseen_jobs),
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
