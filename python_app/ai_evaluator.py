"""
Módulo de Avaliação de Vagas com Gemini API (google-genai SDK).
Utiliza o modelo gemini-2.5-flash com resposta estruturada em JSON Schema.
"""

import os
import json
import logging
from typing import Dict, Any, Optional
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

# Perfil do Candidato fornecido pelo usuário
CANDIDATE_PROFILE = """
PERFIL DO CANDIDATO ALVO:
- Especialidade: Desenvolvedor Full Stack e Engenheiro de IA
- Tecnologias Principais: Python, TypeScript, Node.js, C#, NestJS, LlamaIndex, RAG, Docker
- Modelo de Trabalho: Preferência 100% Remoto (PJ ou CLT)
- Nível de Experiência: Pleno/Sênior/Especialista (vagas júnior ou estágio já foram filtradas)
"""

SYSTEM_INSTRUCTION = f"""
Você é um avaliador técnico sênior e headhunter especializado em contratações de tecnologia.
Sua missão é avaliar a aderência de uma vaga de emprego para o seguinte perfil profissional:

{CANDIDATE_PROFILE}

DIRETRIZES DE PONTUAÇÃO (score de 0 a 100):
- Score >= 75: Vaga aprovada (aprovado = True). Requer alta sinergia com Python, TypeScript, Node/NestJS, IA/RAG ou C#, e ser 100% Remota.
- Score < 75: Vaga reprovada (aprovado = False). Vagas que exigem tecnologias muito fora do escopo (ex: PHP legado, Cobol, Java legado estrito) ou com formato não alinhado.
- Resumo_motivo deve ser conciso (2-3 frases explicativas).
- Pontos_fortes: liste tecnologias e requisitos da vaga onde o perfil se destaca.
- Pontos_atencao: liste pontos de atenção (ex: tecnologia secundária não dominada, exigência de inglês fluente, etc.).
"""


class JobEvaluation(BaseModel):
    """Schema estrito para a resposta de avaliação da vaga."""
    score: int = Field(
        ...,
        description="Nota de aderência técnica e aderência ao modelo de trabalho de 0 a 100"
    )
    aprovado: bool = Field(
        ...,
        description="True se o score for maior ou igual a 75 e alinhado ao perfil"
    )
    resumo_motivo: str = Field(
        ...,
        description="Resumo conciso justificando a decisão e a nota atribuída"
    )
    pontos_fortes: list[str] = Field(
        default_factory=list,
        description="Tecnologias e aspectos da vaga com alta compatibilidade"
    )
    pontos_atencao: list[str] = Field(
        default_factory=list,
        description="Pontos de atenção, eventuais lacunas ou requisitos adicionais"
    )


def evaluate_job_with_gemini(
    job: Dict[str, Any],
    api_key: Optional[str] = None,
    model_name: Optional[str] = None
) -> Dict[str, Any]:
    """
    Envia a descrição da vaga para o modelo Gemini via SDK google-genai.
    Suporta gemini-2.5-flash (padrão com cota gratuita generosa) ou gemini-2.0-flash-lite.
    """
    selected_model = model_name or os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    Retorna o dicionário com a avaliação validada pelo schema:
    {
      "score": int,
      "aprovado": bool,
      "resumo_motivo": str,
      "pontos_fortes": list[str],
      "pontos_atencao": list[str]
    }
    """
    gemini_key = api_key or os.getenv("GEMINI_API_KEY")
    if not gemini_key:
        logger.error("GEMINI_API_KEY não encontrada nas variáveis de ambiente.")
        raise ValueError("GEMINI_API_KEY obrigatória para avaliação com IA.")

    from google import genai
    from google.genai import types

    # Inicializa cliente do Google GenAI SDK moderno
    client = genai.Client(api_key=gemini_key)

    titulo = job.get("titulo", "Título não informado")
    empresa = job.get("empresa", "Empresa não informada")
    portal = job.get("portal", "Portal")
    link = job.get("link", "")
    descricao = job.get("descricao", "Sem descrição disponível.")

    # Limita o tamanho da descrição se for excessivamente longa para economizar tokens
    trimmed_desc = descricao[:8000] if len(descricao) > 8000 else descricao

    user_prompt = f"""
Analise a seguinte vaga:
TÍTULO: {titulo}
EMPRESA: {empresa}
PORTAL: {portal}
LINK: {link}

DESCRIÇÃO DA VAGA:
{trimmed_desc}
"""

    logger.info(f"Enviando vaga '{titulo}' ({empresa}) para avaliação no Gemini ({selected_model})...")

    try:
        response = client.models.generate_content(
            model=selected_model,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                response_mime_type="application/json",
                response_schema=JobEvaluation,
                temperature=0.2
            )
        )

        response_text = response.text or "{}"
        parsed_data = json.loads(response_text)

        # Garante a coerência do campo aprovado com a regra de score >= 75
        score = int(parsed_data.get("score", 0))
        aprovado = bool(parsed_data.get("aprovado", False))
        if score >= 75 and not aprovado:
            aprovado = True
        elif score < 75 and aprovado:
            aprovado = False

        result = {
            "score": score,
            "aprovado": aprovado,
            "resumo_motivo": str(parsed_data.get("resumo_motivo", "")),
            "pontos_fortes": list(parsed_data.get("pontos_fortes", [])),
            "pontos_atencao": list(parsed_data.get("pontos_atencao", []))
        }

        logger.info(f"Resultado Gemini para '{titulo}': Score={result['score']} | Aprovado={result['aprovado']}")
        return result

    except Exception as ex:
        logger.error(f"Erro ao avaliar vaga '{titulo}' no Gemini: {ex}", exc_info=True)
        # Retorna resultado seguro em caso de falha de conexão/cota
        return {
            "score": 0,
            "aprovado": False,
            "resumo_motivo": f"Falha na chamada à API Gemini: {str(ex)}",
            "pontos_fortes": [],
            "pontos_atencao": ["Erro no processamento da IA"]
        }
