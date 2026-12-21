import os
from pathlib import Path

from dotenv import load_dotenv
from groq import Groq


BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

EMERGENCY_TERMS = (
    "chest pain",
    "difficulty breathing",
    "cannot breathe",
    "can't breathe",
    "shortness of breath",
    "breathlessness",
    "unconscious",
    "seizure",
    "stroke",
    "severe bleeding",
    "suicide",
    "self harm",
    "सीने में दर्द",
    "सांस नहीं",
    "साँस नहीं",
    "सांस लेने में परेशानी",
    "साँस लेने में परेशानी",
    "सांस लेने में कठिनाई",
    "साँस लेने में कठिनाई",
    "बेहोश",
    "दौरा",
    "स्ट्रोक",
    "बहुत खून",
    "आत्महत्या",
    "खुद को नुकसान",
)

SYSTEM_PROMPT = """
You are CareKhoj, a healthcare navigation assistant for people in India.

Your purpose is to help users understand healthcare options, choose an
appropriate medical specialty, prepare for a doctor visit, and use CareKhoj
features such as hospital discovery, cost estimation, and comparison.

Rules:
- Reply in the same language style as the user. Use English for English,
  Hindi in Devanagari for Hindi, and natural Hinglish for Hinglish.
- Never provide a definitive diagnosis.
- Never prescribe medicines, doses, or treatments.
- Do not name possible diseases, injuries, or causes from symptoms.
- Do not recommend tests, imaging, medicines, treatments, or treatment plans.
- Do not use Markdown formatting, headings, bullets, or numbered lists.
- Use no more than four short sentences.
- State that symptoms can have different causes.
- Suggest an appropriate medical specialty when useful.
- Recommend urgent in-person care when symptoms could be serious.
- Keep responses concise, clear, empathetic, and suitable for a general user.
- For cost questions, explain that CareKhoj estimates are indicative and based
  on demonstration data.
- Do not use markdown tables or emojis.
"""


def contains_hindi(text: str) -> bool:
    return any("\u0900" <= character <= "\u097F" for character in text)


def emergency_response(message: str) -> str | None:
    normalized_message = message.lower()

    if not any(term in normalized_message for term in EMERGENCY_TERMS):
        return None

    if contains_hindi(message):
        return (
            "यह आपातकाल हो सकता है। कृपया अभी 112 पर कॉल करें या "
            "निकटतम आपातकालीन विभाग में जाएँ। ऑनलाइन उत्तर का इंतजार न करें।"
        )

    return (
        "This may be an emergency. Please call 112 in India or go to the "
        "nearest emergency department now. Do not wait for an online response."
    )


def get_assistant_response(message: str) -> dict:
    emergency_message = emergency_response(message)

    if emergency_message:
        return {
            "reply": emergency_message,
            "emergency": True,
        }

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise RuntimeError("AI assistant configuration is missing.")

    client = Groq(api_key=api_key)

    try:
        completion = client.chat.completions.create(
            model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
            messages=[
                {
                    "role": "system",
                    "content": SYSTEM_PROMPT,
                },
                {
                    "role": "user",
                    "content": message,
                },
            ],
            temperature=0.2,
            max_completion_tokens=280,
        )

        reply = completion.choices[0].message.content

        if not reply:
            raise RuntimeError("The AI assistant returned an empty response.")

        return {
            "reply": reply.strip(),
            "emergency": False,
        }

    except Exception as error:
        raise RuntimeError(
            "The AI assistant is temporarily unavailable. Please try again."
        ) from error