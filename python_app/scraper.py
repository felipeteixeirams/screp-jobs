"""
Módulo de Raspagem de Vagas (LinkedIn e Indeed).
Utiliza a biblioteca python-jobspy com normalização de dados e fallback defensivo.
"""

import re
import time
import random
import logging
from typing import List, Dict, Any, Tuple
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


def normalize_job_link(portal: str, raw_link: str, raw_id: str = "") -> Tuple[str, str]:
    """
    Normaliza o ID e o link da vaga para o formato canônico real:
    - LinkedIn: ID numérico de 8 a 12 dígitos (ex: 4482541880) e link https://www.linkedin.com/jobs/view/<id>/
    - Indeed: ID jk (ex: jk=102a9f8481c9b201) e link limpo sem lixo de tracking
    """
    portal_lower = (portal or "").lower()
    raw_str = f"{raw_link} {raw_id}"

    # LinkedIn: extrai ID de 8 a 12 dígitos (padrão 10 dígitos)
    if "linkedin" in portal_lower or "linkedin.com" in raw_link.lower():
        match = re.search(r"(\d{8,12})", raw_str)
        if match:
            clean_id = match.group(1)
            canonical_url = f"https://www.linkedin.com/jobs/view/{clean_id}/"
            return clean_id, canonical_url

        # Se não encontrou dígitos de 8-12, mas é um link de view, remove parâmetros de query (?refId=...)
        if "linkedin.com/jobs/view/" in raw_link:
            clean_url = raw_link.split("?")[0].rstrip("/") + "/"
            seg_match = re.search(r"/view/([^/?]+)", clean_url)
            clean_id = seg_match.group(1) if seg_match else (raw_id or "linkedin-job")
            return clean_id, clean_url

        clean_link = raw_link.split("?")[0] if raw_link else ""
        return (raw_id or clean_link), (clean_link or (f"https://www.linkedin.com/jobs/view/{raw_id}/" if raw_id else ""))

    # Indeed: extrai jk se presente
    if "indeed" in portal_lower or "indeed.com" in raw_link.lower():
        jk_match = re.search(r"jk=([a-zA-Z0-9]+)", raw_str)
        if jk_match:
            jk_id = jk_match.group(1)
            return jk_id, f"https://br.indeed.com/viewjob?jk={jk_id}"

    clean_link = raw_link.strip()
    if clean_link and not clean_link.startswith("http"):
        clean_link = f"https://{clean_link}"
    return (raw_id or clean_link), clean_link


def get_composite_job_key(job: Dict[str, Any]) -> str:
    """
    Gera uma chave composta robusta para deduplicação entre LinkedIn e Indeed,
    combinando ID, link canônico, título normalizado e empresa normalizada.
    """
    import hashlib
    raw_id = str(job.get("id") or "").strip().lower()
    raw_link = str(job.get("link") or "").strip().lower().split("?")[0]
    titulo = re.sub(r'[^a-z0-9]', '', str(job.get("titulo") or "").strip().lower())
    empresa = re.sub(r'[^a-z0-9]', '', str(job.get("empresa") or "").strip().lower())

    if raw_id and raw_id not in ["none", "null", ""]:
        return raw_id
    if raw_link and "http" in raw_link:
        return raw_link
    
    composite = f"{titulo}_{empresa}"
    return hashlib.md5(composite.encode("utf-8")).hexdigest()


def scrape_jobs_feed(
    search_terms: List[str] = None,
    locations: List[str] = None,
    results_per_term: int = 15,
    sites: List[str] = None,
    metrics_collector: Dict[str, Any] = None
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

    # Inicializa coletor de métricas se fornecido
    if metrics_collector is not None:
        metrics_collector.setdefault("by_portal", {})
        metrics_collector.setdefault("by_query", {})
        metrics_collector.setdefault("health_notes", [])
        metrics_collector.setdefault("warnings", [])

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
                query_label = f"{term} - {loc}"
                logger.info(f"Buscando vagas no LinkedIn/Indeed: termo='{term}', local='{loc}'...")
                
                max_retries = 3
                jobs_df = None
                success = False

                for attempt in range(1, max_retries + 1):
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
                        success = True
                        break
                    except Exception as ex:
                        err_msg = str(ex)
                        is_rate_limit = "429" in err_msg or "blocked" in err_msg.lower() or "rate" in err_msg.lower()
                        sleep_time = (2 ** attempt) + random.uniform(1.5, 3.5)
                        
                        if attempt < max_retries:
                            logger.warning(
                                f"Tentativa {attempt}/{max_retries} falhou para '{query_label}': {err_msg}. "
                                f"Aguardando {sleep_time:.1f}s com backoff exponencial para nova tentativa..."
                            )
                            time.sleep(sleep_time)
                        else:
                            logger.error(f"Erro persistente após {max_retries} tentativas em '{query_label}': {err_msg}")
                            if metrics_collector is not None:
                                metrics_collector["warnings"].append(f"Erro na consulta '{query_label}': {err_msg}")
                                if is_rate_limit:
                                    metrics_collector["health_notes"].append(f"Bloqueio de IP detectado (HTTP 429) em '{query_label}'.")

                if success:
                    query_count = 0
                    if jobs_df is not None and not jobs_df.empty:
                        # Iterar sobre registros do DataFrame
                        records = jobs_df.to_dict(orient="records")
                        for row in records:
                            portal = str(row.get("site") or "LinkedIn")
                            portal_key = portal.lower()
                            raw_id = str(row.get("id") or "")
                            raw_link = str(row.get("job_url") or "")

                            # Normaliza ID e Link para o formato canônico real (ex: https://www.linkedin.com/jobs/view/4482541880/)
                            job_id, job_link = normalize_job_link(portal, raw_link, raw_id)
                            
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
                                "portal": portal
                            })
                            query_count += 1

                            if metrics_collector is not None:
                                p_count = metrics_collector["by_portal"].get(portal_key, 0)
                                metrics_collector["by_portal"][portal_key] = p_count + 1

                        logger.info(f"Encontradas {len(records)} vagas brutas ({query_count} únicas no lote) para '{term}' em '{loc}'.")
                    else:
                        logger.info(f"Nenhuma vaga retornada para '{term}' em '{loc}'.")

                    if metrics_collector is not None:
                        metrics_collector["by_query"][query_label] = query_count

    else:
        logger.info("Modo demonstração/fallback: gerando conjunto de vagas para validação do pipeline...")
        sample_batch = [
            {
                "id": "4482541880",
                "titulo": "Senior Full Stack & AI Engineer (Python / LlamaIndex / React)",
                "empresa": "NeuralFlow Labs",
                "descricao": "Vaga 100% Remota para Engenheiro Full Stack e IA. Stack: Python, TypeScript, NestJS, Docker e RAG com LlamaIndex.",
                "link": "https://www.linkedin.com/jobs/view/4482541880/",
                "data": datetime.now().strftime("%Y-%m-%d"),
                "portal": "LinkedIn"
            },
            {
                "id": "102a9f8481c9b201",
                "titulo": "Desenvolvedor Python & C# Sênior - Microsserviços e RAG",
                "empresa": "Vortex Data Solutions",
                "descricao": "100% Remoto no Brasil. Arquitetura distribuída com Python 3.11, Docker, C# e busca vetorial.",
                "link": "https://br.indeed.com/viewjob?jk=102a9f8481c9b201",
                "data": datetime.now().strftime("%Y-%m-%d"),
                "portal": "Indeed"
            },
            {
                "id": "4209184712",
                "titulo": "Desenvolvedor Full Stack Júnior (Presencial - São Paulo)",
                "empresa": "Tradicional Banco S.A.",
                "descricao": "Vaga Presencial na Faria Lima para nível júnior. Requisitos: JavaScript básico.",
                "link": "https://www.linkedin.com/jobs/view/4209184712/",
                "data": datetime.now().strftime("%Y-%m-%d"),
                "portal": "LinkedIn"
            },
            {
                "id": "104d88e72ba39c14",
                "titulo": "Estágio em Engenharia de Software e Machine Learning",
                "empresa": "InovaTech Startups",
                "descricao": "Vaga de Estágio / Internship em modelo híbrido 2x na semana.",
                "link": "https://br.indeed.com/viewjob?jk=104d88e72ba39c14",
                "data": datetime.now().strftime("%Y-%m-%d"),
                "portal": "Indeed"
            }
        ]
        normalized_jobs.extend(sample_batch)
        if metrics_collector is not None:
            metrics_collector["by_portal"] = {"linkedin": 2, "indeed": 2}
            metrics_collector["by_query"] = {"Fallback Test": 4}

    if metrics_collector is not None:
        metrics_collector["raw_scraped"] = len(normalized_jobs)

    return normalized_jobs


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    print("Testando módulo scraper...")
    jobs = scrape_jobs_feed(results_per_term=3)
    print(f"Total de vagas capturadas: {len(jobs)}")
