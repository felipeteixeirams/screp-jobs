"""
Módulo de Notificação via Telegram Bot API.
Envia alertas formatados em HTML para vagas aprovadas (score >= 75).
"""

import os
import html
import logging
import requests
from typing import Dict, Any, Optional

logger = logging.getLogger(__name__)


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
    link = job.get("link", "")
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


def send_telegram_alert(
    job: Dict[str, Any],
    evaluation: Dict[str, Any],
    bot_token: Optional[str] = None,
    chat_id: Optional[str] = None
) -> bool:
    """
    Envia a notificação via Telegram Bot API (sendMessage com parse_mode=HTML).
    """
    token = bot_token or os.getenv("TELEGRAM_BOT_TOKEN")
    chat = chat_id or os.getenv("TELEGRAM_CHAT_ID")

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

    try:
        response = requests.post(url, json=payload, timeout=15)
        if response.status_code == 200:
            logger.info(f"Notificação Telegram enviada com sucesso para vaga '{job.get('titulo')}'.")
            return True
        else:
            logger.error(
                f"Erro na Telegram Bot API (HTTP {response.status_code}): {response.text}"
            )
            return False
    except requests.RequestException as ex:
        logger.error(f"Exceção ao conectar à Telegram Bot API: {ex}", exc_info=True)
        return False
