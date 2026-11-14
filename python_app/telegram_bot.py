"""
Módulo de Notificação via Telegram Bot API.
Envia alertas formatados em HTML para vagas aprovadas (score >= 75)
com controle de taxa (throttling / rate-limiting) para respeitar os limites do Telegram.
"""

import os
import re
import json
import html
import time
import logging
import urllib.request
import urllib.error
from typing import Dict, Any, Optional

try:
    import requests
except ImportError:
    requests = None

logger = logging.getLogger(__name__)


def normalize_job_url(portal: str, raw_link: str, raw_id: str = "") -> str:
    """Garante link canônico no padrão do LinkedIn (10 dígitos) ou Indeed."""
    portal_lower = (portal or "").lower()
    raw_str = f"{raw_link} {raw_id}"

    if "linkedin" in portal_lower or "linkedin.com" in raw_link.lower():
        match = re.search(r"(\d{8,12})", raw_str)
        if match:
            return f"https://www.linkedin.com/jobs/view/{match.group(1)}/"
        if "linkedin.com/jobs/view/" in raw_link:
            return raw_link.split("?")[0].rstrip("/") + "/"
        clean = raw_link.split("?")[0] if raw_link else ""
        return clean or (f"https://www.linkedin.com/jobs/view/{raw_id}/" if raw_id else "")

    if "indeed" in portal_lower or "indeed.com" in raw_link.lower():
        jk_match = re.search(r"jk=([a-zA-Z0-9]+)", raw_str)
        if jk_match:
            return f"https://br.indeed.com/viewjob?jk={jk_match.group(1)}"

    return raw_link.strip() if raw_link.startswith("http") else (f"https://{raw_link.strip()}" if raw_link.strip() else "")


def format_telegram_html_message(
    job: Dict[str, Any],
    evaluation: Dict[str, Any]
) -> str:
    """
    Formata a mensagem em HTML compatível com a Telegram Bot API.
    Tags suportadas: <b>, <i>, <a>, <code>, <s>, <u>.
    """
    titulo = html.escape(str(job.get("titulo", "Vaga sem título")))
    empresa = html.escape(str(job.get("empresa", "Empresa não informada")))
    portal = html.escape(str(job.get("portal", "Portal")))
    raw_link = job.get("link", "")
    raw_id = str(job.get("id", ""))
    link = normalize_job_url(portal, raw_link, raw_id)
    score = evaluation.get("score", 0)
    resumo = html.escape(str(evaluation.get("resumo_motivo", "")))

    pontos_fortes = evaluation.get("pontos_fortes", [])
    pontos_atencao = evaluation.get("pontos_atencao", [])

    fortes_html = ""
    if pontos_fortes:
        fortes_html = "\n<b>Pontos Fortes:</b>\n" + "\n".join(
            [f"• {html.escape(str(p))}" for p in pontos_fortes]
        )

    atencao_html = ""
    if pontos_atencao:
        atencao_html = "\n<b>Pontos de Atenção:</b>\n" + "\n".join(
            [f"• {html.escape(str(p))}" for p in pontos_atencao]
        )

    # Emoji e badge conforme a nota
    badge = "🚀 EXCELENTE" if score >= 85 else "🎯 APROVADA"

    message = f"""
<b>{badge} | NOVA OPORTUNIDADE</b>
💼 <b>{titulo}</b>
🏢 <b>Empresa:</b> {empresa} (<i>{portal}</i>)
⭐ <b>Score IA:</b> <code>{score}/100</code>

📝 <b>Resumo da Avaliação:</b>
{resumo}
{fortes_html}
{atencao_html}

🔗 <a href="{link}">Clique aqui para ver a vaga e se candidatar</a>
""".strip()

    return message


DEFAULT_BOT_TOKEN = "9297509711:AAE4O0WBStpjHFKCnTukYOQrqm6CEAi-VKY"
DEFAULT_CHAT_ID = "939664615"


def send_telegram_alert(
    job: Dict[str, Any],
    evaluation: Dict[str, Any],
    bot_token: Optional[str] = None,
    chat_id: Optional[str] = None
) -> bool:
    """
    Envia a notificação via Telegram Bot API (sendMessage com parse_mode=HTML)
    com controle de taxa (throttling / rate-limiting) e suporte a retry em 429.
    """
    token = (
        bot_token
        or os.getenv("TELEGRAM_BOT_TOKEN")
        or DEFAULT_BOT_TOKEN
    )
    chat = (
        chat_id
        or os.getenv("TELEGRAM_CHAT_ID")
        or DEFAULT_CHAT_ID
    )

    if not token or not chat:
        logger.warning(
            "TELEGRAM_BOT_TOKEN ou TELEGRAM_CHAT_ID não definidos. Alerta não enviado."
        )
        return False

    url = f"https://api.telegram.org/bot{token}/sendMessage"
    text_content = format_telegram_html_message(job, evaluation)

    payload = {
        "chat_id": chat,
        "text": text_content,
        "parse_mode": "HTML",
        "disable_web_page_preview": False
    }

    # Pausa de throttling entre mensagens para respeitar os limites da Telegram Bot API (evita flood)
    time.sleep(1.5)

    max_retries = 2
    for attempt in range(max_retries + 1):
        try:
            if requests is not None:
                response = requests.post(url, json=payload, timeout=15)
                if response.status_code == 200:
                    logger.info(f"Notificação Telegram enviada com sucesso para vaga '{job.get('titulo')}'.")
                    return True
                elif response.status_code == 429:
                    retry_after = 5
                    try:
                        err_json = response.json()
                        retry_after = err_json.get("parameters", {}).get("retry_after", 5)
                    except Exception:
                        pass
                    logger.warning(f"Telegram rate limit (429) atingido. Aguardando {retry_after}s para retry...")
                    time.sleep(retry_after)
                    continue
                else:
                    logger.error(
                        f"Erro na Telegram Bot API (HTTP {response.status_code}): {response.text}"
                    )
                    return False
            else:
                req_data = json.dumps(payload).encode("utf-8")
                req = urllib.request.Request(
                    url,
                    data=req_data,
                    headers={"Content-Type": "application/json"},
                    method="POST"
                )
                with urllib.request.urlopen(req, timeout=15) as resp:
                    if resp.status == 200:
                        logger.info(f"Notificação Telegram enviada via urllib para vaga '{job.get('titulo')}'.")
                        return True
                    return False
        except Exception as ex:
            if attempt == max_retries:
                logger.error(f"Exceção ao conectar à Telegram Bot API após {max_retries} tentativas: {ex}", exc_info=True)
                return False
            time.sleep(3)

    return False
