"""
Módulo de Raspagem de Vagas (LinkedIn e Indeed).
Utiliza a biblioteca python-jobspy com normalização de dados e fallback defensivo.
"""

import logging
from typing import List, Dict, Any
from datetime import datetime

logger = logging.getLogger(__name__)

# Termos de busca e localidades padrão
DEFAULT_SEARCH_TERMS = [
    "Full Stack",
    "AI Engineer",
    "Desenvolvedor Python",
    "Software Analyst"
]
DEFAULT_LOCATIONS = ["Remote", "Brasil"]


def scrape_jobs_feed(
    search_terms: List[str] = None,
    locations: List[str] = None,
    results_per_term: int = 15,
    sites: List[str] = None
) -> List[Dict[str, Any]]:
    """
    Executa a raspagem de vagas no LinkedIn e Indeed.

    Retorna uma lista de dicionários normalizados com:
    - id: str
    - titulo: str
    - empresa: str
    - descricao: str
    - link: str
    - data: str
    - portal: str
    """
    search_terms = search_terms or DEFAULT_SEARCH_TERMS
    locations = locations or DEFAULT_LOCATIONS
    sites = sites or ["linkedin", "indeed"]

    normalized_jobs: List[Dict[str, Any]] = []
    seen_in_batch = set()

    try:
        from jobspy import scrape_jobs
        has_jobspy = True
    except ImportError:
        logger.warning(
            "Biblioteca 'python-jobspy' não encontrada no ambiente atual. "
            "Certifique-se de instalar com: pip install python-jobspy"
        )
        has_jobspy = False

    if has_jobspy:
        for term in search_terms:
            for loc in locations:
                logger.info(f"Buscando vagas no LinkedIn/Indeed: termo='{term}', local='{loc}'...")
                try:
                    jobs_df = scrape_jobs(
                        site_name=sites,
                        search_term=term,
                        location=loc,
                        results_wanted=results_per_term,
                        hours_old=72,  # Vagas recentes dos últimos 3 dias
                        country_indeed="brazil" if "brasil" in loc.lower() or "brazil" in loc.lower() else "usa",
                        is_remote=True if "remote" in loc.lower() or "remoto" in loc.lower() else False
                    )

                    if jobs_df is not None and not jobs_df.empty:
                        # Iterar sobre registros do DataFrame
                        records = jobs_df.to_dict(orient="records")
                        for row in records:
                            job_id = str(row.get("id") or row.get("job_url") or "")
                            job_link = str(row.get("job_url") or "")
                            
                            # Deduplicação no lote corrente
                            batch_key = job_id or job_link
                            if not batch_key or batch_key in seen_in_batch:
                                continue
                            seen_in_batch.add(batch_key)

                            normalized_jobs.append({
                                "id": job_id,
                                "titulo": str(row.get("title") or "Título não informado").strip(),
                                "empresa": str(row.get("company") or "Empresa não informada").strip(),
                                "descricao": str(row.get("description") or "").strip(),
                                "link": job_link,
                                "data": str(row.get("date_posted") or datetime.now().strftime("%Y-%m-%d")),
                                "portal": str(row.get("site") or "Desconhecido")
                            })
                        logger.info(f"Encontradas {len(records)} vagas brutas para '{term}' em '{loc}'.")
                    else:
                        logger.info(f"Nenhuma vaga retornada para '{term}' em '{loc}'.")
                except Exception as ex:
                    logger.error(f"Erro ao buscar termo '{term}' em '{loc}': {ex}", exc_info=False)

    return normalized_jobs


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    print("Testando módulo scraper...")
    jobs = scrape_jobs_feed(results_per_term=3)
    print(f"Total de vagas capturadas: {len(jobs)}")
