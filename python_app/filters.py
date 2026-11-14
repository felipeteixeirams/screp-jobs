"""
Módulo de Pré-filtro em Python (Opt-out Rápido).
Descarta vagas indesejadas antes de consumir tokens na API Gemini.
Inclui normalização Unicode para robustez contra acentos (ex: júnior, estágio).
"""

import re
import logging
import unicodedata
from typing import Dict, Any, Tuple, List

logger = logging.getLogger(__name__)

# Palavras-chave que desqualificam imediatamente a vaga (Estágio, Júnior, Trainee)
DEFAULT_DISQUALIFY_KEYWORDS = [
    "estágio",
    "estagio",
    "internship",
    "intern",
    "júnior",
    "junior",
    "jr",
    "trainee",
    "banco de talentos",
    "banco de currículos"
]


def strip_accents(text: str) -> str:
    """Remove diacríticos e acentos para padronização de busca."""
    if not text:
        return ""
    nfkd_form = unicodedata.normalize('NFKD', text)
    return "".join([c for c in nfkd_form if not unicodedata.combining(c)])


def check_fast_opt_out(
    job: Dict[str, Any],
    disqualify_keywords: List[str] = None
) -> Tuple[bool, str]:
    """
    Verifica se a vaga deve ser descartada antes da análise de IA.
    Retorna:
    - should_discard (bool): True se a vaga for indesejada.
    - reason (str): Motivo do descarte caso descartada.
    """
    keywords = disqualify_keywords or DEFAULT_DISQUALIFY_KEYWORDS
    titulo = str(job.get("titulo") or "")
    descricao = str(job.get("descricao") or "")
    local = str(job.get("local") or "")

    # Normaliza o texto removendo acentos e convertendo para minúsculas
    raw_text = f"{titulo} \n {descricao} \n {local}"
    text_to_check = strip_accents(raw_text).lower()

    for kw in keywords:
        norm_kw = strip_accents(kw).lower()
        # Usa limites estritos de palavra para evitar falsos positivos
        pattern = r"(?:^|[\s,.;:!?/\\-])" + re.escape(norm_kw) + r"(?=$|[\s,.;:!?/\\-])"
        if re.search(pattern, text_to_check):
            reason = f"Contém palavra-chave indesejada ou nível incompatível: '{kw}'"
            logger.debug(f"Vaga '{job.get('titulo')}' descartada: {reason}")
            return True, reason

    # Regra de localização presencial estrita: se for presencial puro, exige Campo Grande (MS)
    is_presencial = any(w in text_to_check for w in ["presencial", "on-site", "escritorio"])
    is_remoto = any(w in text_to_check for w in ["remoto", "remote", "anywhere", "home office"])
    is_hibrido = any(w in text_to_check for w in ["hibrido", "hybrid"])

    if is_presencial and not is_remoto and not is_hibrido:
        has_cg_ms = "campo grande" in text_to_check or "ms" in text_to_check or "m.s." in text_to_check
        if not has_cg_ms:
            reason = "Vaga presencial fora de Campo Grande (MS)."
            logger.debug(f"Vaga '{job.get('titulo')}' descartada por local: {reason}")
            return True, reason

    return False, ""

