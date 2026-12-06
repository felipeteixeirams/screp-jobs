"""
Módulo de Avaliação de Vagas com Gemini API (google-genai SDK).
Utiliza o modelo gemini-3.1-flash-lite com resposta estruturada em JSON Schema.
"""

import os
import json
import logging
from pathlib import Path
from typing import Dict, Any, Optional
try:
    from pydantic import BaseModel, Field
except ImportError:
    class BaseModel:
        pass
    def Field(*args, **kwargs):
        return None

logger = logging.getLogger(__name__)

def _load_min_score(default: int = 85) -> int:
    cfg_path = Path(__file__).resolve().parent.parent / "job_config.json"
    if cfg_path.exists():
        try:
            with open(cfg_path, "r", encoding="utf-8") as f:
                val = json.load(f).get("min_score")
                if isinstance(val, (int, float)):
                    return int(val)
        except Exception:
            pass
    return default

MIN_SCORE = _load_min_score(85)

# Perfil do Candidato fornecido pelo usuário
CANDIDATE_PROFILE = """
PERFIL DO CANDIDATO ALVO:
- Especialidade: Desenvolvedor Full Stack e Engenheiro de IA
- Tecnologias Principais: Python, TypeScript, Node.js, C#, NestJS, LlamaIndex, RAG, Docker
- Stack Excluída: NÃO aceita vagas de Java ou frameworks/bibliotecas do ecossistema Java (Java EE, J2EE, Jakarta EE, Spring Boot, Spring Framework, Hibernate, JPA, Quarkus, Micronaut, JSF, JSP, Maven, etc.). JavaScript/TypeScript são aceitos normalmente.
- Modelo de Trabalho: 100% Remoto (Brasil), Híbrido, ou Presencial restrito a Campo Grande (MS) (ou aceitando candidatos de outras regiões/mudança de endereço).
- Viagens a Negócios: NÃO aceita vagas que exijam disponibilidade para viajar a negócios ou a trabalho (distinto de avaliar mudança de endereço/relocação).
- Idioma: Inglês técnico/instrumental apenas para leitura e escrita (documentação, issues e código). NÃO aceita vagas que exijam nível de inglês B (B1/B2), C (C1/C2), avançado/fluente ou conversação falada em inglês. Vagas que exigem apenas leitura/escrita NÃO devem ser tratadas como exigência de conversação.
- Nível de Experiência: Pleno e Sênior (excluindo vagas exclusivamente Júnior ou Estágio).
"""

SYSTEM_INSTRUCTION = f"""
Você é um avaliador técnico sênior e headhunter especializado em contratações de tecnologia.
Sua missão é realizar uma análise preliminar rigorosa da vaga de emprego para o seguinte perfil profissional:

{CANDIDATE_PROFILE}

CRITÉRIOS DE AVALIAÇÃO E PONTUAÇÃO (0 a 100):
1. MODELO DE TRABALHO, LOCALIZAÇÃO E VIAGENS: 
   - Vagas 100% Remotas ou Híbridas são altamente aceitas.
   - Vagas Presenciais só devem ser aprovadas se forem estritamente localizadas em Campo Grande (MS) ou aceitarem relocalização/mudança de endereço. Caso contrário, reprovar (Score < {MIN_SCORE}).
   - VIAGENS A NEGÓCIOS: Se a vaga exigir disponibilidade para viagens a negócios/trabalho (ex: "disponibilidade para viajar", "viagens eventuais/frequentes", "business travel"), REPROVAR IMEDIATAMENTE (Score < {MIN_SCORE}, aprovado = False). Não confundir viagem a trabalho com mudança de endereço/relocação.
2. SENIORIDADE: Foco em Pleno e Sênior. Reprovar vagas Júnior ou Estágio.
3. ADERÊNCIA TÉCNICA E EXCLUSÃO DE JAVA:
   - Sinergia forte com Python, TypeScript, Node.js, C#, NestJS, LlamaIndex, RAG ou Docker.
   - JAVA E ECOSSISTEMA JAVA: Se a vaga for para Java ou exigir frameworks/libs Java (Java EE, Jakarta EE, Spring Boot, Hibernate, JPA, Quarkus, Micronaut, JSF, JSP, Struts, etc.), REPROVAR IMEDIATAMENTE (Score < {MIN_SCORE}, aprovado = False). Não confundir Java com JavaScript.
4. VALIDAÇÃO DA EMPRESA E CULTURA: Analise informações disponíveis sobre a empresa na descrição (porte, reputação, modelo de contratação PJ/CLT e transparência). Destaque em 'pontos_atencao' eventuais bandeiras vermelhas ou ambiguidades sobre a cultura e estabilidade.
5. IDIOMA (INGLÊS B/C OU CONVERSAÇÃO) E ANTI-ALUCINAÇÃO:
   - Se a vaga exigir EXPLICITAMENTE nível de inglês B (B1/B2), C (C1/C2), avançado/fluente ou conversação em inglês (ex: reuniões/dailies faladas em inglês), REPROVAR IMEDIATAMENTE (Score < {MIN_SCORE}, aprovado = False).
   - NUNCA assuma ou invente que a vaga exige "inglês fluente para daily meetings / reuniões diárias" se isso não estiver EXPLICITAMENTE escrito na descrição da vaga.
   - Se a vaga requerer inglês apenas para leitura, escrita ou documentação técnica, não penalizar e registrar com precisão como "Inglês técnico para leitura/escrita de documentação".

- Score >= {MIN_SCORE}: Vaga aprovada (aprovado = True).
- Score < {MIN_SCORE}: Vaga reprovada (aprovado = False).
- Resumo_motivo: Explicação concisa (2-3 frases) cobrindo a decisão, senioridade, aderência técnica, validação de local/remoto e empresa.
- Pontos_fortes: Tecnologias compatíveis e diferenciais positivos da empresa.
- Pontos_atencao: Lacunas técnicas, ambiguidades contratuais ou riscos na cultura/empresa (apenas o comprovado no texto).
"""


class JobEvaluation(BaseModel):
    """Schema estrito para a resposta de avaliação da vaga."""
    score: int = Field(
        ...,
        description="Nota de aderência técnica e aderência ao modelo de trabalho de 0 a 100"
    )
    aprovado: bool = Field(
        ...,
        description=f"True se o score for maior ou igual a {MIN_SCORE} e alinhado ao perfil"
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
    Usa gemini-3.1-flash-lite por padrão para máxima economia de cota gratuita.
    Retorna o dicionário com a avaliação validada pelo schema:
    {
      "score": int,
      "aprovado": bool,
      "resumo_motivo": str,
      "pontos_fortes": list[str],
      "pontos_atencao": list[str]
    }
    """
    raw_model = (model_name or os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")).strip()
    if raw_model in ("gemini-2.5-flash", "gemini-2.5-pro", "gemini-flash-latest", "gemini-1.5-flash", "gemini-2.0-flash"):
        selected_model = "gemini-3.1-flash-lite"
    else:
        selected_model = raw_model or "gemini-3.1-flash-lite"

    gemini_key = (
        api_key
        or os.getenv("GEMINI_API_KEY")
        or os.getenv("GOOGLE_API_KEY")
        or os.getenv("GEMINI_KEY")
        or os.getenv("GEMINI_APIKEY")
    )
    if not gemini_key:
        error_msg = (
            "GEMINI_API_KEY não encontrada nas variáveis de ambiente.\n"
            "Verifique se a secret foi criada no repositório GitHub:\n"
            "1. Acesse: Settings > Secrets and variables > Actions > Secrets (Aba 'Secrets', NÃO 'Variables').\n"
            "2. Crie ou verifique a secret com nome 'GEMINI_API_KEY' ou 'GOOGLE_API_KEY'.\n"
            "3. Se você utiliza GitHub Environment, certifique-se de que a secret está presente no Environment."
        )
        logger.error(error_msg)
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
                response_schema=JobEvaluation
            )
        )

        response_text = response.text or "{}"
        parsed_data = json.loads(response_text)

        # Garante a coerência do campo aprovado com a regra de score >= MIN_SCORE
        score = int(parsed_data.get("score", 0))
        aprovado = bool(parsed_data.get("aprovado", False))
        if score >= MIN_SCORE and not aprovado:
            aprovado = True
        elif score < MIN_SCORE and aprovado:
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
