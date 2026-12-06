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

import json
from pathlib import Path

CONFIG_PATH = Path(__file__).resolve().parent.parent / "job_config.json"
def load_job_config():
    if CONFIG_PATH.exists():
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {
        "disqualify_keywords": [
            "estágio", "estagio", "internship", "intern",
            "júnior", "junior", "jr", "trainee",
            "banco de talentos", "banco de currículos"
        ],
        "blocked_aggregators": ["jobbol", "banco de vagas", "jobrapido", "sine", "trabalha brasil"]
    }

_cfg = load_job_config()
DEFAULT_DISQUALIFY_KEYWORDS = _cfg.get("disqualify_keywords", [
    "estágio", "estagio", "internship", "intern",
    "júnior", "junior", "jr", "trainee",
    "banco de talentos", "banco de currículos"
])
BLOCKED_AGGREGATORS = [a.lower() for a in _cfg.get("blocked_aggregators", [])]



def strip_accents(text: str) -> str:
    """Remove diacríticos e acentos para padronização de busca."""
    if not text:
        return ""
    nfkd_form = unicodedata.normalize('NFKD', text)
    return "".join([c for c in nfkd_form if not unicodedata.combining(c)])


BUSINESS_TRAVEL_PATTERNS = [
    r"\bdisponibilidade\s+(?:para|de|a)\s+(?:viag(?:em|ens)|viajar)\b",
    r"\b(?:para\s+)?viajar\s+(?:a\s+negocios|a\s+trabalho|corporativamente|frequentemente|eventualmente|periodicamente|para\s+clientes?)\b",
    r"\bviag(?:em|ens)\s+(?:a\s+negocios|a\s+trabalho|corporativas?|frequentes?|eventuais?|esporadicas?|nacionais|internacionais|para\s+clientes?|para\s+sites?)\b",
    r"\bviag(?:em|ens)\s+(?:de\s+)?(?:ate\s+)?[1-9]\d?\s*%",
    r"\btravel\s+(?:up\s+to\s+|around\s+)?[1-9]\d?\s*%",
    r"\b(?:realizar|fazer|efetuar)\s+viag(?:em|ens)\b",
    r"\b(?:business\s+travel|travel\s+required|willing(?:ness)?\s+to\s+travel|ability\s+to\s+travel|open\s+to\s+travel|available\s+for\s+travel|frequent\s+travel)\b",
    r"\b(?:up\s+to\s+)?[1-9]\d?\s*%\s*(?:of\s+)?travel\b",
]

NEGATIVE_TRAVEL_PREFIX = re.compile(
    r"(?:sem\s+(?:necessidade\s+de\s+)?|nao\s+(?:exige|requer|ha)\s+|dispensa\s+|no\s+|without\s+|0%\s*)$"
)

CONVERSATIONAL_ENGLISH_PATTERNS = [
    r"\b(?:ingles|english)\s+(?:em\s+)?(?:nivel\s+|level\s+)?(?:cefr\s+)?(?:[bc][12]|b\s*/\s*c|b\s+ou\s+c|c\s+ou\s+b)\b",
    r"\b(?:ingles|english)\s+(?:nivel|level)\s+[bc]\b",
    r"\b(?:nivel|level)\s+[bc][12]?\s+(?:de\s+|em\s+|in\s+)?(?:ingles|english)\b",
    r"\b(?:nivel|level)\s+(?:de\s+)?(?:ingles|english)\s*[:\-]?\s*(?:[bc][12]|[bc])\b",
    r"\b(?:nivel|level|cefr)\s+[bc][12]\b(?=[^.\n]{0,45}\b(?:ingles|english|conversacao|speaking)\b)",
    r"\b(?:ingles|english)\b(?=[^.\n]{0,55}\b(?:b1|b2|c1|c2|conversac[a-z]*|falad[oa]|oral|verbal|reunioes|dailies|daily\s+meetings?|stakeholders|entrevista)\b)",
    r"\b(?:conversac[a-z]*\s+(?:tecnica\s+)?(?:em\s+)?(?:ingles|english)|ingles\s+(?:para|com)\s+conversac[a-z]*)\b",
    r"\b(?:ingles|english)\s+(?:fluente|avancado|conversacional|para\s+conversacao|falado|oral)\b",
    r"\b(?:ingles|english)\s+(?:intermediario|intermediate)(?!\s+(?:para\s+|em\s+|de\s+)?(?:leitura|escrita|documentacao|reading|writing))\b",
    r"\b(?:fluencia|fluent|conversational|advanced|proficient)\s+(?:em\s+|in\s+)?(?:ingles|english)\b",
    r"\b(?:escrita\s+e\s+fala|fala\s+e\s+escrita|speaking\s+and\s+writing|spoken\s+and\s+written)\b(?=[^.\n]{0,35}\b(?:ingles|english)\b)",
    r"\b(?:falar\s+ingles|speak\s+english|spoken\s+english|english\s+speaking|daily\s+(?:meetings?\s+)?(?:em|in)\s+ingles|reunioes\s+em\s+ingles)\b",
]

NEGATIVE_ENGLISH_PREFIX = re.compile(
    r"(?:nao\s+(?:exige|requer|necessita(?:\s+de)?|e\s+necessario)\s+|sem\s+(?:exigencia\s+de\s+|necessidade\s+de\s+|conversacao)?|dispensa\s+|not\s+require[sd]?\s+|no\s+)$"
)

JAVA_ECOSYSTEM_PATTERNS = [
    r"\bjava(?:\s*(?:ee|se|me|fx|\d{1,2}))?\b",
    r"\bj2ee\b",
    r"\bjakarta\s+ee\b",
    r"\bspring\s*(?:boot|framework|mvc|cloud|security|data|batch|webflux|integration)\b",
    r"\b(?:hibernate|jpa|quarkus|micronaut|dropwizard|vert\.?x|javaserver\s+faces|jsf|jsp|servlets?|struts|primefaces|richfaces|jboss|wildfly|weblogic|glassfish|payara|mybatis|lombok|junit|mockito|maven)\b",
]

NEGATIVE_JAVA_PREFIX = re.compile(
    r"(?:nao\s+(?:exige|requer|utiliza|usa)\s+|sem\s+(?:exigencia\s+de\s+|necessidade\s+de\s+)?|diferente\s+de\s+|not\s+require[sd]?\s+|no\s+)$"
)

DEDICATED_DOTNET_TITLE_PATTERN = re.compile(
    r"(?:^|[\s,.;:!?/(\\-])(?:\.?net|dotnet|c#|csharp|asp\.net)(?=$|[\s,.;:!?/)\\-])"
)
PRIMARY_CORE_TITLE_PATTERN = re.compile(
    r"\b(?:python|typescript|javascript|node(?:\.?js)?|nestjs|ia|ai|llm|rag)\b"
)


def _has_positive_match(patterns: List[str], neg_prefix_re: re.Pattern, text: str) -> bool:
    for pat in patterns:
        for match in re.finditer(pat, text):
            prefix = text[max(0, match.start() - 45):match.start()]
            if not neg_prefix_re.search(prefix):
                return True
    return False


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
    empresa = str(job.get("empresa") or "")
    descricao = str(job.get("descricao") or "")
    local = str(job.get("local") or "")

    # Checagem de agregadores bloqueados
    company_lower = empresa.lower()
    for agg in BLOCKED_AGGREGATORS:
        if agg in company_lower:
            reason = f"Empresa agregadora / republicadora bloqueada: '{empresa}'"
            return True, reason

    # Normaliza o texto removendo acentos e convertendo para minúsculas
    title_norm = strip_accents(titulo).lower()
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

    # Regra de stack incompatível: Java e frameworks/libs do ecossistema Java (não afeta JavaScript)
    if _has_positive_match(JAVA_ECOSYSTEM_PATTERNS, NEGATIVE_JAVA_PREFIX, text_to_check):
        reason = "Exige Java ou framework/biblioteca do ecossistema Java (ex: Java EE, Spring Boot, Hibernate)."
        logger.debug(f"Vaga '{job.get('titulo')}' descartada por Java: {reason}")
        return True, reason

    # Regra de vaga dedicada a .NET / C# no título (candidato possui < 1 ano / nível júnior em .NET)
    if DEDICATED_DOTNET_TITLE_PATTERN.search(title_norm) and not PRIMARY_CORE_TITLE_PATTERN.search(title_norm):
        reason = "Vaga dedicada a .NET/C# (candidato possui nível júnior com menos de 1 ano nesta stack)."
        logger.debug(f"Vaga '{job.get('titulo')}' descartada por foco em .NET/C#: {reason}")
        return True, reason

    # Regra de viagens a negócios (não confunde com mudança de endereço / relocação)
    if _has_positive_match(BUSINESS_TRAVEL_PATTERNS, NEGATIVE_TRAVEL_PREFIX, text_to_check):
        reason = "Exige disponibilidade para viagens a negócios/trabalho (não confundir com mudança de endereço)."
        logger.debug(f"Vaga '{job.get('titulo')}' descartada por viagens: {reason}")
        return True, reason

    # Regra de inglês conversacional / nível CEFR B ou C (candidato está no nível A2)
    if _has_positive_match(CONVERSATIONAL_ENGLISH_PATTERNS, NEGATIVE_ENGLISH_PREFIX, text_to_check):
        reason = "Exige nível de inglês B/C ou conversação em inglês (nível atual A2)."
        logger.debug(f"Vaga '{job.get('titulo')}' descartada por inglês conversacional: {reason}")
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

