"""CareKhoj healthcare navigation assistant.

Safe-by-default: model output is checked before display; a short, topic-aware
response is used if a provider fails or produces unsuitable output.
No medical question or raw AI response is written to application logs.
"""

import logging
import base64
import os
import re
from pathlib import Path

from dotenv import load_dotenv
from groq import Groq
from pypdf import PdfReader

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")
logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are CareKhoj, a cautious healthcare information and navigation assistant in India.
Respond in the user's language: English, Hindi (Devanagari), or natural Hinglish.
Never claim to diagnose a condition. Do not prescribe or suggest medication,
dosages, medical tests, braces, bandages, compresses, exercises, or treatment plans.
Do not name suspected diseases from symptoms or invent facts, hospitals, prices,
ratings, appointment availability, or user details.

For routine symptom questions, output only the following in plain text:
One short, symptom-specific sentence acknowledging uncertainty.
What to do now:
1. One short, low-risk action relevant to the symptom.
2. Another short, low-risk action relevant to the symptom.
3. When or how to get an appropriate in-person medical assessment.
One short warning-sign sentence when useful.
Aim for 35-60 words. Keep each numbered action to one short sentence.
Exactly three numbered actions, no more.
No markdown, bold text, bullets, or extra questions in the answer.
Urgent symptoms take priority over the three-action format: advise urgent care.
Avoid unnecessary reassurance or delays in urgent assessment.

For questions about care, specialists, or costs, answer the actual question briefly.
CareKhoj's cost estimates are indicative demonstration data, not verified quotes.
Do not give a made-up price; direct users to the CareKhoj cost estimator.
Do not add follow-up questions to the main answer; they are generated separately.
"""


# Emergency intent detection is deliberately separate from the model. A compact
# phrase list is not a clinically complete triage system; any uncertain result
# should be handled cautiously and tested before production use.
EMERGENCY_PHRASES = (
    r"\b(?:severe|crushing|sudden)\s+chest\s+pain\b",
    r"\bchest\s+pain\b",
    r"\b(?:cannot|can't|unable\s+to)\s+breathe\b",
    r"\b(?:difficulty\s+breathing|shortness\s+of\s+breath|breathlessness)\b",
    r"\b(?:unconscious|passed\s+out|fainted|seizure|seizures)\b",
    r"\b(?:stroke|face\s+drooping|sudden\s+weakness\s+on\s+one\s+side)\b",
    r"\b(?:severe|uncontrolled|heavy)\s+bleeding\b",
    r"\b(?:suicid(?:e|al)|kill\s+myself|hurt\s+myself|self[- ]harm)\b",
    r"सीने में दर्द|छाती में दर्द|साँस लेने में (?:परेशानी|कठिनाई)",
    r"सांस लेने में (?:परेशानी|कठिनाई)|साँस नहीं|सांस नहीं",
    r"बेहोश|दौरा|स्ट्रोक|बहुत खून|आत्महत्या|खुद को नुकसान",
)


def contains_hindi(text: str) -> bool:
    return bool(re.search(r"[\u0900-\u097f]", text))


def _language(text: str) -> str:
    if contains_hindi(text):
        return "hi"
    words = set(re.findall(r"[a-z]+", text.lower()))
    roman_hindi = {
        "mujhe", "mera", "meri", "mere", "hai", "hain", "nahi", "dard",
        "bukhar", "chakkar", "ghutna", "ghutne", "karu", "karoon",
        "kya", "kaise", "ho", "raha", "rahi", "bahut", "mein", "pet",
    }
    return "hinglish" if len(words & roman_hindi) >= 2 else "en"


def _negated_near_match(text: str, start: int) -> bool:
    """Ignore simple denials like 'no chest pain'; not comprehensive NLP."""
    before = text[max(0, start - 24):start]
    return bool(re.search(r"\b(?:no|not|without|deny|denies|don't have|do not have)\s+$", before))


def _has_red_flag(message: str) -> bool:
    lower = message.lower()
    for pattern in EMERGENCY_PHRASES:
        for match in re.finditer(pattern, lower, re.IGNORECASE):
            if not _negated_near_match(lower, match.start()):
                return True
    # Fever plus a stiff neck needs urgent assessment.
    fever = re.search(r"\bfever\b|बुखार|\bbukhar\b", lower)
    stiff_neck = re.search(r"\bstiff\s+neck\b|गर्दन में अकड़न|\bneck\s+stiffness\b", lower)
    return bool(fever and stiff_neck)


def emergency_response(message: str) -> str | None:
    if not _has_red_flag(message):
        return None
    lang = _language(message)
    self_harm = bool(re.search(r"suicid|kill\s+myself|hurt\s+myself|self[- ]harm|आत्महत्या|खुद को नुकसान", message, re.I))
    if lang == "hi":
        if self_harm:
            return "अगर आपको खुद को नुकसान पहुँचाने का खतरा है, अभी 112 पर कॉल करें या नज़दीकी आपातकालीन विभाग जाएँ। किसी भरोसेमंद व्यक्ति को अपने पास बुलाएँ।"
        return "यह आपातकाल हो सकता है। अभी 112 पर कॉल करें या नज़दीकी आपातकालीन विभाग जाएँ। ऑनलाइन जवाब का इंतज़ार न करें।"
    if lang == "hinglish":
        if self_harm:
            return "Agar aap khud ko nuksan pahunchane ke risk mein hain, abhi 112 call karein ya emergency department jaayein. Kisi trusted person ko apne paas bulaayein."
        return "Yeh emergency ho sakti hai. Abhi India mein 112 call karein ya nearest emergency department jaayein. Online answer ka wait na karein."
    if self_harm:
        return "If you might hurt yourself, call 112 in India or go to the nearest emergency department now. Ask someone you trust to stay with you."
    return "This may be an emergency. Call 112 in India or go to the nearest emergency department now. Do not wait for an online answer."


def _topic(message: str) -> str:
    msg = message.lower()
    if re.search(r"\b(knee|knees|ghutna|ghutne)\b|घुटन[ेा]|घुटने", msg):
        return "knee"
    if re.search(r"\b(neck|gardan)\b|गर्दन", msg):
        return "neck"
    fever = bool(re.search(r"\b(fever|bukhar)\b|बुखार", msg))
    dizzy = bool(re.search(r"\b(dizzy|dizziness|lightheaded|chakkar)\b|चक्कर", msg))
    if fever and dizzy:
        return "fever_dizzy"
    if dizzy:
        return "dizzy"
    if fever:
        return "fever"
    if re.search(r"\b(tooth|teeth|dentist|dental|daant)\b|दाँत|दांत", msg):
        return "dental"
    if re.search(r"\b(headache|head\s+hurts|sar\s+dard)\b|सिरदर्द|सिर में दर्द", msg):
        return "headache"
    if re.search(r"\b(stomach|abdomen|abdominal|pet\s+dard|belly)\b|पेट", msg):
        return "stomach"
    return "other"


# Deterministic backup text avoids the same generic answer for every symptom,
# and does not depend on either API being available. These are navigation tips,
# not diagnoses or patient-specific treatment instructions.
_FALLBACKS = {
    "en": {
        "knee": ("Knee pain needs context to assess.",
                 "Avoid movements that increase the knee pain.",
                 "Take care when walking; don't force painful movement.",
                 "Arrange an assessment if walking is difficult or pain persists.",
                 "Seek urgent care for major swelling, deformity, or inability to bear weight."),
        "neck": ("Neck pain with restricted movement should be assessed carefully.",
                 "Avoid forcing your head into a painful position.",
                 "Avoid driving if you cannot turn your head safely.",
                 "Get an in-person assessment promptly if movement is severely limited.",
                 "Get emergency help for injury, weakness, fever with stiff neck, or a severe headache."),
        "fever_dizzy": ("Fever with dizziness deserves medical attention.",
                 "Sit or lie down to avoid falling.",
                 "Take small sips of water if you can swallow normally.",
                 "Arrange a medical assessment today, especially if dizziness continues.",
                 "Get emergency help for fainting, confusion, trouble breathing, or severe weakness."),
        "fever": ("Fever can have different causes.",
                 "Check your temperature if a thermometer is available.",
                 "Rest somewhere comfortable and drink fluids if able.",
                 "Arrange a medical assessment if fever persists or you feel worse.",
                 "Get urgent help for confusion, trouble breathing, or a stiff neck."),
        "dizzy": ("Dizziness can make falls more likely.",
                 "Sit or lie down until you feel steady.",
                 "Avoid driving or climbing stairs while dizzy.",
                 "Arrange medical assessment if dizziness persists or returns.",
                 "Seek emergency help for fainting, chest pain, or new weakness."),
        "dental": ("Dental pain or swelling needs a dental assessment.",
                 "Avoid chewing on the painful side if it worsens discomfort.",
                 "Keep track of swelling or worsening pain.",
                 "Contact a dentist for an examination.",
                 "Get urgent help for rapidly spreading facial swelling or trouble swallowing."),
        "headache": ("Headaches can have different causes.",
                 "Reduce activities that make your headache worse.",
                 "Rest in a quiet place if that helps you feel comfortable.",
                 "Arrange a medical assessment if headaches are persistent or recurrent.",
                 "Get emergency care for sudden severe headache, weakness, or confusion."),
        "stomach": ("Abdominal pain needs context to assess.",
                 "Avoid activities that make the pain worse.",
                 "Pay attention to where the pain is and whether it worsens.",
                 "Seek an in-person assessment if pain continues or intensifies.",
                 "Get urgent care for severe pain, persistent vomiting, or bleeding."),
        "other": ("Your symptoms need context for safe advice.",
                  "Avoid activities that clearly worsen how you feel.",
                  "Notice when symptoms began and any new warning signs.",
                  "Contact a general physician for an appropriate assessment.",
                  "Seek urgent care if symptoms become severe or rapidly worsen."),
    },
    "hi": {
        "knee": ("घुटने के दर्द का कारण बिना जाँच के तय नहीं किया जा सकता।", "दर्द बढ़ाने वाली गतिविधियों से बचें।", "चलते समय सावधानी रखें और दर्द में ज़ोर न डालें।", "चलने में परेशानी हो या दर्द बना रहे तो डॉक्टर से मिलें।", "बहुत सूजन या पैर पर वजन न रख पाने पर तुरंत चिकित्सा सहायता लें।"),
        "neck": ("गर्दन में तेज दर्द या हिलाने में कठिनाई की जाँच ज़रूरी है।", "गर्दन को जबरदस्ती न घुमाएँ।", "सिर ठीक से न घूमे तो वाहन न चलाएँ।", "गर्दन हिलाना मुश्किल हो तो जल्द डॉक्टर से मिलें।", "बुखार के साथ गर्दन अकड़ने, कमजोरी या चोट के बाद तुरंत इलाज लें।"),
        "fever_dizzy": ("बुखार के साथ चक्कर आने पर जाँच कराना ज़रूरी है।", "गिरने से बचने के लिए बैठें या लेटें।", "निगलने में परेशानी न हो तो थोड़ा-थोड़ा पानी पिएँ।", "आज ही डॉक्टर से संपर्क करें, खासकर चक्कर बने रहें तो।", "बेहोशी, भ्रम या साँस की परेशानी पर तुरंत आपातकालीन सहायता लें।"),
        "fever": ("बुखार के कई कारण हो सकते हैं।", "थर्मामीटर हो तो तापमान जाँचें।", "आराम करें और संभव हो तो पर्याप्त तरल लें।", "बुखार बना रहे या हालत बिगड़े तो डॉक्टर से मिलें।", "भ्रम, साँस की परेशानी या गर्दन अकड़ने पर तुरंत मदद लें।"),
        "dizzy": ("चक्कर आने से गिरने का खतरा हो सकता है।", "स्थिर महसूस होने तक बैठें या लेटें।", "चक्कर में वाहन चलाने या सीढ़ियाँ चढ़ने से बचें।", "चक्कर बने रहें या बार-बार आएँ तो डॉक्टर से मिलें।", "बेहोशी, सीने में दर्द या अचानक कमजोरी पर तुरंत सहायता लें।"),
        "dental": ("दाँत का दर्द या सूजन दंत चिकित्सक को दिखाना चाहिए।", "दर्द बढ़ता हो तो उस तरफ चबाने से बचें।", "सूजन या दर्द बढ़ने पर ध्यान दें।", "जाँच के लिए दंत चिकित्सक से समय लें।", "चेहरे की तेज सूजन या निगलने में कठिनाई पर तुरंत मदद लें।"),
        "other": ("आपके लक्षणों की वजह जानने के लिए और जानकारी चाहिए।", "लक्षण बढ़ाने वाली गतिविधियों से बचें।", "लक्षण कब शुरू हुए और क्या बदल रहा है, ध्यान दें।", "सही जाँच के लिए सामान्य चिकित्सक से मिलें।", "लक्षण गंभीर हों या तेजी से बढ़ें तो तत्काल मदद लें।"),
    },
    "hinglish": {
        "knee": ("Ghutne ke dard ka reason bina check-up confirm nahi hota.", "Dard badhane wali activities avoid karein.", "Chalte waqt dhyan rakhein, movement force na karein.", "Chalne mein dikkat ho ya dard rahe toh doctor ko dikhayein.", "Bahut swelling ya weight na rakh paane par urgent care lein."),
        "neck": ("Neck pain aur movement restriction ko seriously lein.", "Gardan ko force karke na ghumayein.", "Head safely na ghoom sake toh driving avoid karein.", "Movement bahut limited ho toh jaldi doctor ko dikhayein.", "Bukhar ke saath stiff neck ya weakness ho toh emergency care lein."),
        "fever_dizzy": ("Fever ke saath chakkar ko ignore na karein.", "Girne se bachne ke liye baith ya let jaayein.", "Normally nigal sakte hain toh thoda-thoda paani piyein.", "Aaj hi doctor se check-up karayein.", "Behoshi, confusion ya saans ki dikkat ho toh emergency help lein."),
        "fever": ("Bukhar ke alag-alag reasons ho sakte hain.", "Thermometer ho toh temperature check karein.", "Aaram karein aur fluids lein agar le sakte hain.", "Bukhar bana rahe ya worsen ho toh doctor se milein.", "Confusion ya saans ki dikkat ho toh urgent help lein."),
        "dizzy": ("Chakkar mein girne ka risk ho sakta hai.", "Stable feel hone tak baith ya let jaayein.", "Driving aur stairs avoid karein jab tak chakkar hai.", "Chakkar baar-baar aaye toh doctor ko dikhayein.", "Behoshi, chest pain, ya weakness par emergency help lein."),
        "other": ("Symptoms ko samajhne ke liye details zaroori hain.", "Jo activity symptoms badhaye usse avoid karein.", "Symptoms kab shuru hue, uspar dhyan dein.", "General physician se assessment karayein.", "Severe ya fast-worsening symptoms mein urgent care lein."),
    },
}


def get_safe_fallback(message: str) -> str:
    lang = _language(message)
    topic = _topic(message)
    entries = _FALLBACKS[lang]
    intro, step1, step2, step3, warning = entries.get(topic, entries["other"])
    heading = "अभी क्या करें:" if lang == "hi" else ("Abhi kya karein:" if lang == "hinglish" else "What to do now:")
    return f"{intro}\n{heading}\n1. {step1}\n2. {step2}\n3. {step3}\n{warning}"


def _normalize_reply(reply: str) -> str:
    """Normalize formatting, never remove or rewrite clinical claims."""
    text = reply.strip().replace("\r\n", "\n")
    text = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    text = re.sub(r"(?m)^\s*#{1,6}\s+", "", text)
    text = re.sub(r"(?m)^[ \t]*[-*][ \t]+", "", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _is_symptom_question(message: str) -> bool:
    msg = message.lower()
    # A request to find care is navigation, not a symptom assessment.
    if re.search(r"\b(find|locate|search|nearby|book)\b|खोज|ढूँढ", msg) and re.search(
        r"\b(doctor|dentist|hospital|clinic|specialist)\b|डॉक्टर|अस्पताल|चिकित्सक", msg
    ):
        return False
    if _topic(message) != "other":
        return True
    return bool(re.search(r"\b(pain|hurts?|sick|symptom|vomiting|swelling|weakness|ache|bleeding)\b|दर्द|बीमार|उल्टी|सूजन", msg))


def validate_healthcare_reply(reply: str, *, symptom_question: bool = False) -> bool:
    """Conservative format/content filter; NOT a substitute for medical review."""
    if not isinstance(reply, str) or not reply.strip():
        return False
    text = reply.strip()
    if len(text) > 700 or "```" in text or "**" in text:
        return False
    if re.search(r"(?m)^[ \t]*#{1,6}[ \t]+", text):
        return False

    # Reject specific dosage directions and medication recommendations.
    if re.search(r"\b\d+(?:\.\d+)?\s*(?:mg|mcg|ml)\b", text, re.I):
        return False
    unsafe = (
        r"\b(?:take|start|use|apply|swallow)\s+(?:(?:an?|the)\s+)?"
        r"(?:medicine|medication|tablet|pill|painkiller|antibiotic|paracetamol|ibuprofen)\b",
        r"\b(?:paracetamol|ibuprofen|antibiotics?|aspirin|opioids?)\b",
        r"\b(?:ice\s+pack|cold\s+compress|warm\s+compress|heat\s+therapy|"
        r"compression\s+wrap|brace|bandage)\b",
        r"\b(?:x[- ]?ray|mri|ct\s+scan|ultrasound)\b",
        r"\b(?:you\s+(?:definitely\s+)?have|you've\s+got|diagnosis\s+is)\s+"
        r"(?:an?\s+)?(?:sprain|fracture|arthritis|infection|ligament\s+tear)\b",
        r"\b(?:no\s+need\s+to\s+see\s+a\s+doctor|definitely\s+harmless)\b",
    )
    if any(re.search(pattern, text, re.I) for pattern in unsafe):
        return False

    if symptom_question:
        # Exactly 1., 2., and 3. in that order, each with non-empty text.
        steps = re.findall(r"(?m)^[ \t]*([1-9])\.[ \t]+(.+)$", text)
        if len(steps) != 3 or [n for n, _ in steps] != ["1", "2", "3"]:
            return False
        if any(len(step.split()) > 20 for _, step in steps):
            return False
        # Allow Devanagari scripts more room by checking overall characters.
        if len(text) > 500:
            return False
    return True


def _groq_reply(message: str) -> str:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY missing")
    client = Groq(api_key=api_key, timeout=12.0, max_retries=0)
    completion = client.chat.completions.create(
        model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": message},
        ],
        temperature=0.1,
        max_completion_tokens=500,
    )
    return (completion.choices[0].message.content or "").strip()


REPORT_PROMPT = """You are CareKhoj's medical report explainer for India.
Explain only what is visible in the uploaded lab report. Do not diagnose diseases,
prescribe medicines, recommend doses, or invent missing values. If text is unclear,
say so. Use plain English. Keep the answer under 180 words with exactly these labels:
Summary:
Notable values:
Next step:
Safety note:
Mention that reference ranges vary by laboratory and that a clinician should review
abnormal or concerning results. Do not repeat private identifiers from the report.
"""


def evaluate_report(content: bytes, media_type: str) -> dict:
    """Send a report to Groq's vision model and return a concise safe explanation."""
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY missing")
    client = Groq(api_key=api_key, timeout=20.0, max_retries=0)
    if media_type == "application/pdf":
        import io
        text = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(content)).pages).strip()
        if not text:
            raise RuntimeError("This PDF has no readable text; upload a clear report image.")
        response = client.chat.completions.create(
            model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
            messages=[{"role": "system", "content": REPORT_PROMPT}, {"role": "user", "content": text[:18000]}],
            temperature=0.1, max_completion_tokens=450,
        )
    else:
        encoded = base64.b64encode(content).decode("ascii")
        response = client.chat.completions.create(
            model=os.getenv("GROQ_VISION_MODEL", "meta-llama/llama-4-scout-17b-16e-instruct"),
            messages=[
                {"role": "system", "content": REPORT_PROMPT},
                {"role": "user", "content": [
                    {"type": "text", "text": "Explain this report briefly and safely."},
                    {"type": "image_url", "image_url": {"url": f"data:{media_type};base64,{encoded}"}},
                ]},
            ],
            temperature=0.1, max_completion_tokens=450,
        )
    reply = (response.choices[0].message.content or "").strip()
    if not reply or len(reply) > 1400:
        raise RuntimeError("The report could not be safely evaluated")
    return {
        "reply": reply,
        "disclaimer": "This is general information, not a diagnosis. Confirm results with a qualified clinician.",
        "provider": "groq_vision",
    }


def _followup_pair(message: str) -> list[str]:
    topic, lang = _topic(message), _language(message)
    questions = {
        "en": {
            "knee": ["When did your knee pain start?", "Can you walk and bear weight?"],
            "neck": ["When did your neck pain start?", "Was there an injury or fever?"],
            "fever_dizzy": ["How long have you felt dizzy?", "Have you fainted or become confused?"],
            "fever": ["How long have you had fever?", "Any breathing difficulty or unusual weakness?"],
            "dizzy": ["When did the dizziness start?", "Does it happen when standing up?"],
            "dental": ["Do you have swelling or bleeding?", "Would you like to find a dentist?"],
            "headache": ["When did the headache begin?", "Is the headache sudden or severe?"],
            "stomach": ["Where is the abdominal pain?", "Have you had vomiting or fever?"],
            "other": ["When did these symptoms begin?", "Are your symptoms getting worse?"],
        },
        "hi": {
            "knee": ["घुटने में दर्द कब से है?", "क्या चलने में परेशानी है?"],
            "neck": ["गर्दन में दर्द कब शुरू हुआ?", "क्या चोट या बुखार भी है?"],
            "fever_dizzy": ["चक्कर कब से आ रहे हैं?", "क्या बेहोशी या भ्रम हुआ है?"],
            "fever": ["बुखार कब से है?", "क्या साँस लेने में परेशानी है?"],
            "dizzy": ["चक्कर कब से आ रहे हैं?", "क्या खड़े होने पर बढ़ते हैं?"],
            "other": ["लक्षण कब शुरू हुए?", "क्या लक्षण बढ़ रहे हैं?"],
        },
        "hinglish": {
            "knee": ["Ghutne mein dard kab se hai?", "Kya chalne mein dikkat hai?"],
            "neck": ["Neck pain kab se hai?", "Kya injury ya bukhar bhi hai?"],
            "fever_dizzy": ["Chakkar kab se aa rahe hain?", "Kya behoshi ya confusion hua hai?"],
            "fever": ["Bukhar kab se hai?", "Kya saans lene mein dikkat hai?"],
            "dizzy": ["Chakkar kab se aa rahe hain?", "Khade hone par chakkar badhte hain?"],
            "other": ["Symptoms kab se shuru hue?", "Kya symptoms worsen ho rahe hain?"],
        },
    }
    return questions[lang].get(topic, questions[lang]["other"])[:2]


def generate_followup_suggestions(message: str, reply: str) -> list[str]:
    """Two short, topic-aware questions; zero extra API requests or rate-limit use."""
    return _followup_pair(message)


def get_assistant_response(message: str) -> dict:
    message = (message or "").strip()
    if not message:
        return {"reply": "Please enter a question.", "emergency": False,
                "suggestions": [], "provider": "validation"}

    urgent = emergency_response(message)
    if urgent:
        return {"reply": urgent, "emergency": True, "suggestions": [],
                "provider": "emergency_rules"}

    symptom = _is_symptom_question(message)
    # Cost and discovery queries should not get a made-up price or hospital.
    lower = message.lower()
    cost_query = re.search(r"\b(cost|price|fee|charges?|kitna|estimate)\b|कीमत|खर्च", lower)
    if cost_query:
        lang = _language(message)
        answers = {
            "en": "CareKhoj can show indicative estimates using demonstration data, not verified prices. Use Estimate Cost and confirm the final charge with the provider.",
            "hi": "CareKhoj में दिखने वाला खर्च केवल उदाहरण के डेटा पर आधारित अनुमान है, पक्की कीमत नहीं। Estimate Cost देखें और वास्तविक खर्च अस्पताल या लैब से पुष्टि करें।",
            "hinglish": "CareKhoj ke cost estimates demo data par based hain, confirmed prices nahi. Estimate Cost use karein aur actual charges provider se confirm karein.",
        }
        return {"reply": answers[lang], "emergency": False,
                "suggestions": _followup_pair(message), "provider": "cost_navigation"}

    care_lookup = re.search(r"\b(find|locate|search|nearby|book)\b|खोज|ढूँढ", lower) and re.search(
        r"\b(doctor|dentist|hospital|clinic|specialist)\b|डॉक्टर|अस्पताल|चिकित्सक", lower
    )
    if care_lookup:
        lang = _language(message)
        answers = {
            "en": "Use Find Care in CareKhoj to browse relevant doctors and hospitals. Confirm the provider's location, specialty, and current availability directly before visiting. Listings may contain sample data.",
            "hi": "CareKhoj के Find Care में डॉक्टर और अस्पताल खोजें। जाने से पहले जगह, विशेषज्ञता और उपलब्धता की सीधे पुष्टि करें। कुछ सूची डेटा उदाहरण के लिए हो सकता है।",
            "hinglish": "CareKhoj ka Find Care use karke doctors aur hospitals dekhein. Visit se pehle location, specialty aur availability directly confirm karein. Kuch listings demo data ho sakti hain.",
        }
        return {"reply": answers[lang], "emergency": False,
                "suggestions": _followup_pair(message), "provider": "care_navigation"}

    try:
        raw = _groq_reply(message)
        candidate = _normalize_reply(raw)
        if validate_healthcare_reply(candidate, symptom_question=symptom):
            return {"reply": candidate, "emergency": False,
                    "suggestions": _followup_pair(message), "provider": "groq"}
        logger.info("CareKhoj Groq reply did not pass response checks")
    except Exception as error:
        # Never log message text or full exceptions: providers can include private data.
        logger.warning("CareKhoj Groq unavailable (%s)", type(error).__name__)

    fallback = get_safe_fallback(message)
    return {"reply": fallback, "emergency": False,
            "suggestions": _followup_pair(message), "provider": "safety_fallback"}
