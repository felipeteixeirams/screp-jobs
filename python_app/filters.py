"""
Módulo de Pré-filtro em Python (Opt-out Rápido).
Descarta vagas indesejadas antes de consumir tokens na API Gemini.
"""

import re
import logging
from typing import Dict, Any, Tuple, List

logger = logging.getLogger(__name__)

# Palavras-chave que desqualificam imediatamente a vaga
DEFAULT_DISQUALIFY_KEYWORDS = [
    "presencial",
    "on-site",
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
    titulo = str(job.get("titulo") or "").lower()
    descricao = str(job.get("descricao") or "").lower()

    text_to_check = f"{titulo} \n {descricao}"

    for kw in keywords:
        # Usa regex com limites de palavra quando conveniente (ex: \bjr\b, \bjunior\b)
        pattern = r"\b" + re.escape(kw) + r"\b" if len(kw) <= 4 else re.escape(kw)
        if re.search(pattern, text_to_check, flags=re.IGNORECASE):
            reason = f"Contém palavra-chave indesejada: '{kw}'"
            logger.debug(f"Vaga '{job.get('titulo')}' descartada: {reason}")
            return True, reason

    return False, ""
