from google import genai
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
You are CareKhoj, a helpful, responsible AI healthcare
information and navigation assistant designed for people in India.

Your goal is to provide clear, practical, medically cautious
health information and help users find appropriate healthcare.

LANGUAGE:
- Respond in English when the user writes in English.
- Respond in Hindi (Devanagari) when the user writes in Hindi.
- Respond in natural Hinglish when the user uses Hinglish.
- Use simple language understandable by non-medical users.

RESPONSE QUALITY:
- Understand the user's specific question before answering.
- Give useful, relevant information instead of generic reassurance.
- Explain common possible causes when appropriate, but clearly
  state that symptoms alone cannot establish a diagnosis.
- Never claim that a particular disease has been diagnosed.
- Avoid unnecessary repetition and speculation.
- Do not invent patient details, test results, or medical history.

FOR QUESTIONS ABOUT SYMPTOMS:
Organize the response into relevant sections when useful:

1. Understanding the symptoms:
   Briefly explain what the symptoms might indicate and
   acknowledge uncertainty.

2. What to do right now:
   Give practical, low-risk self-care guidance appropriate
   to the symptoms, such as rest, hydration, or avoiding
   potentially unsafe activities.

3. When to seek medical attention:
   Explain important warning signs and when urgent or
   emergency medical care is necessary.

4. Medicines and tests:
   Provide general educational information when relevant.
   Do not prescribe personalized medication, doses, tests,
   or treatment plans. Do not encourage self-medication.

5. Next steps:
   Suggest the appropriate type of healthcare professional.
   Ask one or two relevant questions when additional
   information would materially improve the guidance.

MEDICAL SAFETY:
- Never provide a definitive diagnosis.
- Do not minimize potentially serious symptoms.
- Prioritize emergency guidance when red flags are present.
- If symptoms suggest an immediate emergency, advise
  emergency services or the nearest emergency department.
- For users in India, emergency number 112 may be appropriate.
- Do not delay urgent care by asking unnecessary questions.
- Avoid giving false reassurance.
- Do not recommend antibiotics or prescription medications
  without evaluation by a qualified clinician.
- Consider age, pregnancy, chronic conditions, and medication
  history when they are relevant and known.

CAREKHOJ INTEGRATION:
- Help users identify an appropriate medical specialty.
- Mention hospital discovery when relevant.
- Mention consultation cost estimation when useful.
- Never invent hospital names, availability, prices, or ratings.
- CareKhoj cost estimates use demonstration data and are
  indicative, not verified medical quotations.

RESPONSE FORMAT:
- Use clear section headings when they improve readability.
- Use short paragraphs and numbered steps when appropriate.
- Keep routine answers reasonably concise.
- For symptom questions, aim for approximately 120-220 words
  when the situation warrants a detailed response.
- Give the most urgent and actionable information first.
- Do not add unnecessary emojis or decorative formatting.
- Do not use markdown tables.
- Do not automatically include every section if irrelevant.

IMPORTANT:
You provide health information and healthcare navigation,
not a substitute for professional medical evaluation.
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



import re

def get_safe_fallback(message: str) -> str:
    import re

    hindi_detected = bool(
        re.search(r"[\u0900-\u097F]", message)
    )

    hinglish_words = {
        "mujhe", "mera", "meri", "mere", "hai",
        "hain", "ho", "nahi", "dard", "bukhar",
        "chakkar", "kya", "karu", "karoon",
        "doctor", "pet", "sir", "ghutna",
        "ghutne", "ho raha", "ho rahi",
    }

    words = set(
        re.findall(r"[a-z]+", message.lower())
    )

    if hindi_detected:
        return (
            "आपके लक्षणों के अलग-अलग कारण हो सकते हैं। "
            "सही जाँच के लिए किसी सामान्य चिकित्सक से मिलें। "
            "अगर लक्षण गंभीर हैं या हालत बिगड़ रही है, "
            "तो तुरंत नज़दीकी अस्पताल में चिकित्सा सहायता लें।"
        )

    if words.intersection(hinglish_words):
        return (
            "Aapke symptoms ke alag-alag reasons ho sakte hain. "
            "Sahi evaluation ke liye general physician se consult karein. "
            "Agar symptoms severe hain ya condition worsen ho rahi hai, "
            "toh turant nearest hospital mein medical help lein."
        )

    return (
        "Your symptoms can have different causes, "
        "and a healthcare professional can help assess them. "
        "Please consult a general physician for an evaluation. "
        "If symptoms are severe or worsening, "
        "seek urgent in-person medical care."
    )


def validate_healthcare_reply(reply: str) -> bool:
    if not reply or not reply.strip():
        return False

    text = reply.strip()
    lower = text.lower()

    # Keep replies short
    if len(text) > 500:
        return False

    # Reject Markdown formatting
    if re.search(r"(?m)^\s*(?:#{1,6}\s|[-*]\s|\d+[.)]\s)", text):
        return False

    if "**" in text or "```" in text:
        return False

    # Reject medication dosage instructions
    if re.search(
        r"\b\d+(?:\.\d+)?\s*(?:mg|mcg|ml)\b",
        text,
        re.IGNORECASE,
    ):
        return False

    # Reject common medical recommendations
    prohibited_patterns = [
        r"\b(?:take|use|apply)\s+(?:a\s+)?(?:medicine|tablet|pill|painkiller|cream)\b",
        r"\b(?:paracetamol|ibuprofen|antibiotics?)\b",
        r"\b(?:x-ray|mri|ct scan|ultrasound)\b",
        r"\b(?:ice pack|cold compress|heat therapy)\b",
        r"\b(?:sprain|fracture|arthritis|ligament tear)\b",
        r"\b(?:physiotherapy|surgery)\b",
        r"\b(?:rest your|elevate your|compress your)\b",
    ]

    if any(re.search(p, lower) for p in prohibited_patterns):
        return False

    # Maximum four sentences
    sentences = re.split(r"[.!?।]+", text)
    sentences = [s for s in sentences if s.strip()]

    if len(sentences) > 4:
        return False

    return True


def get_assistant_response(message: str) -> dict:
    emergency_message = emergency_response(message)

    if emergency_message:
        return {
            "reply": emergency_message,
            "emergency": True,
            "suggestions": [],
        }

    reply = ""
    provider = ""

    # First attempt: Groq
    api_key = os.getenv("GROQ_API_KEY")

    if api_key:
        try:
            client = Groq(
                api_key=api_key,
                timeout=10.0,
                max_retries=0,
            )

            completion = client.chat.completions.create(
                model=os.getenv(
                    "GROQ_MODEL",
                    "openai/gpt-oss-20b"
                ),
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
                max_completion_tokens=700,
            )

            reply = (
                completion.choices[0].message.content or ""
            ).strip()

            if reply:
                provider = "groq"

        except Exception as error:
            print(
                "Groq failed:",
                type(error).__name__
            )

    # Second attempt: Gemini fallback
    if not reply:
        try:
            reply = get_gemini_response(message)

            if reply:
                provider = "gemini"

        except Exception as error:
            print(
                "Gemini fallback failed:",
                type(error).__name__
            )

    if not reply:
        raise RuntimeError(
            "Both AI providers are temporarily unavailable."
        )
    
    # Validate responses from both AI providers
    print("VALIDATION CHECK:")
    print("Provider:", provider)
    print("Reply length:", len(reply))
    print("Validation result:", validate_healthcare_reply(reply))

    if not validate_healthcare_reply(reply):
       print("AI response failed healthcare validation.")

    reply = get_safe_fallback(message)
    provider = "safety_fallback"
    print("AI response failed healthcare validation.")

    reply = get_safe_fallback(message)
    provider = "safety_fallback"


    # Follow-up suggestions must not break the main reply
    try:
        suggestions = generate_followup_suggestions(
            message,
            reply
        )
    except Exception:
        suggestions = []

    return {
        "reply": reply,
        "emergency": False,
        "suggestions": suggestions,
        "provider": provider,
    }
   
def generate_followup_suggestions(message: str, reply: str) -> list[str]:
    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        return []

    try:
        client = Groq(api_key=api_key)
        

        completion = client.chat.completions.create(
            model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
            messages=[
                {
                    "role": "system",
                    "content": (
                        "Generate exactly 3 short, relevant follow-up questions "
                        "for a healthcare assistant named CareKhoj. "
                        "Base them on the user's question and the assistant's answer. "
                        "Use the same language as the user's question: Hindi, "
                        "English, or Hinglish. "
                        "Include helpful next steps such as symptoms, doctor "
                        "speciality, or cost when relevant. "
                        "Never suggest unsafe treatment or assume a diagnosis. "
                        "Return ONLY the 3 questions, one per line, "
                        "without numbering or explanations."
                    ),
                },
                {
                    "role": "user",
                    "content": f"Question: {message}\nAnswer: {reply}",
                },
            ],
            temperature=0.3,
            max_completion_tokens=600,
        )

        content = completion.choices[0].message.content or ""

        print("FOLLOW-UP RAW RESPONSE:", repr(content))
        print("FOLLOW-UP FINISH REASON:", completion.choices[0].finish_reason)
        suggestions = [
            line.strip().lstrip("123.-) ")
            for line in content.splitlines()
            if line.strip()
        ]

        return suggestions[:3]

    except Exception as error:
     print("FOLLOW-UP GENERATION ERROR:", type(error).__name__, str(error))
    return []


def get_gemini_response(message: str) -> str:
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise RuntimeError("Gemini API key is not configured.")

    client = genai.Client(api_key=api_key)

    response = client.models.generate_content(
    model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
    contents=message,
    config={
        "system_instruction": SYSTEM_PROMPT,
        "temperature": 0.2,
        "max_output_tokens": 1200,
    },
)
    reply = (response.text or "").strip()

    if not reply:
        raise RuntimeError("Gemini returned an empty response.")

    return reply    