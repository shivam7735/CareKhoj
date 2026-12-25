"use client";

import Image from "next/image";
import CostEstimator from "../components/CostEstimator";
import HospitalComparison from "../components/HospitalComparison";
import MyPlan from "../components/MyPlan";
import ReportEvaluator from "../components/ReportEvaluator";
import { useState, useEffect } from "react";
import {
  Sparkles,
  Languages,
  Mic,
  ArrowUp,
  HeartPulse,
  MapPin,
  ChevronDown,
  UserRound,
    Stethoscope,
  Calculator,
  Scale,
  ClipboardList,
  ArrowRight,
    Hospital,
  Star,
  Navigation,
  Clock,
  Heart,
} from "lucide-react";
type HospitalRecord = {
  id: number;
  name: string;
  name_hi: string;
  city: string;
  is_government?: boolean;
  accepts_ayushman?: boolean;
  type: string;
  type_hi: string;
  rating: number;
  distance_km: number;
  min_fee: number;
  max_fee: number;
  is_open: boolean;
  specialities: string[];
  source: string;
};
export default function Home() {
  const [isHindi, setIsHindi] = useState(false);
  const [showEstimator, setShowEstimator] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const [showMyPlan, setShowMyPlan] = useState(false);
  const [query, setQuery] = useState("");
  const [assistantReply, setAssistantReply] = useState("");
  const [assistantSuggestions, setAssistantSuggestions] = useState<string[]>([]);
const [assistantEmergency, setAssistantEmergency] = useState(false);
const [assistantLoading, setAssistantLoading] = useState(false);
const [isListening, setIsListening] = useState(false);
const [assistantError, setAssistantError] = useState("");
  const [selectedSpeciality, setSelectedSpeciality] = useState("");
  const [openNow, setOpenNow] = useState(false);
  const [governmentOnly, setGovernmentOnly] = useState(false);
  const [hospitalSearch, setHospitalSearch] = useState("");
  const [sortBy, setSortBy] = useState("nearest");
  const [selectedHospital, setSelectedHospital] = useState<{
  id: number;
  name: string;
  type: string;
  rating: number;
  distance: string;
  price: string;
  isOpen: boolean;
  color: string;
} | null>(null);
const [estimatorHospitalId, setEstimatorHospitalId] =
  useState<number | undefined>(undefined);
const [savedHospitalIds, setSavedHospitalIds] = useState<number[]>([]);
const [savedHospitalsLoaded, setSavedHospitalsLoaded] = useState(false);
useEffect(() => {
  const timer = window.setTimeout(() => {
    try {
      const stored = localStorage.getItem("carekhoj-favourites");
      const parsed: unknown = stored ? JSON.parse(stored) : [];

      const validIds = Array.isArray(parsed)
        ? parsed.filter(
            (id): id is number =>
              typeof id === "number" && Number.isInteger(id)
          )
        : [];

      setSavedHospitalIds(validIds);
    } catch {
      setSavedHospitalIds([]);
    } finally {
      setSavedHospitalsLoaded(true);
    }
  }, 0);

  return () => window.clearTimeout(timer);
}, []);
useEffect(() => {
  if (!savedHospitalsLoaded) return;

  try {
    localStorage.setItem(
      "carekhoj-favourites",
      JSON.stringify(savedHospitalIds)
    );
  } catch {
    console.warn("Unable to save favourites in this browser.");
  }
}, [savedHospitalIds, savedHospitalsLoaded]);

const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [backendStatus, setBackendStatus] = useState("checking");
  const [hospitals, setHospitals] = useState<HospitalRecord[]>([]);
const [loadingHospitals, setLoadingHospitals] = useState(true);
const [hospitalError, setHospitalError] = useState(false);

useEffect(() => {
  const fetchHospitals = async () => {
    setLoadingHospitals(true);
setHospitalError(false);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/hospitals?speciality=${encodeURIComponent(selectedSpeciality)}&open_now=${openNow}&government_only=${governmentOnly}`,
        { signal: controller.signal }
      );

      if (!response.ok) {
        throw new Error("Failed to fetch hospitals");
      }

      const data = await response.json();

      if (!data.success || !Array.isArray(data.hospitals)) {
        throw new Error("Invalid hospital data");
      }

      setHospitals(data.hospitals);
    } catch {
      setHospitalError(true);
    } finally {
      window.clearTimeout(timeout);
      setLoadingHospitals(false);
    }
  };

  fetchHospitals();
}, [selectedSpeciality, openNow, governmentOnly]);

useEffect(() => {
  const checkBackend = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/health`
      );

      if (!response.ok) {
        throw new Error("Backend unavailable");
      }

      const data = await response.json();

      setBackendStatus(
        data.status === "healthy" ? "connected" : "disconnected"
      );
    } catch {
      setBackendStatus("disconnected");
    }
  };

  checkBackend();
}, [selectedSpeciality]);

const suggestions = isHindi
  ? ["घुटने में दर्द है", "CBC टेस्ट की कीमत", "दंत चिकित्सक खोजें"]
  : ["My knee hurts", "Cost of a CBC test", "Find a dentist"];
const handleMicClick = () => {
  type SpeechResult = {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  };

  type SpeechRecognizer = {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    start: () => void;
    stop: () => void;
    onresult: ((event: SpeechResult) => void) | null;
    onerror: ((event: { error: string }) => void) | null;
    onend: (() => void) | null;
  };

  const browser = window as typeof window & {
    SpeechRecognition?: new () => SpeechRecognizer;
    webkitSpeechRecognition?: new () => SpeechRecognizer;
  };

  const Recognition =
    browser.SpeechRecognition || browser.webkitSpeechRecognition;

  if (!Recognition) {
    setAssistantError("Speech recognition is not supported in this browser.");
    return;
  }

  const recognition = new Recognition();

  recognition.lang = isHindi ? "hi-IN" : "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onresult = (event) => {
  const transcript = event.results[0][0].transcript;

  setQuery(transcript);
  setIsListening(false);
  recognition.stop();
};
  recognition.onerror = (event) => {
  setIsListening(false);

  if (event.error === "aborted") {
    return;
  }

  if (event.error === "no-speech") {
    setAssistantError("No speech detected. Please try again.");
  } else if (event.error === "not-allowed") {
    setAssistantError("Microphone access denied. Please allow microphone permissions.");
  } else {
    setAssistantError(`Microphone error: ${event.error}`);
  }
};

  recognition.onend = () => {
    setIsListening(false);
  };

  setAssistantError("");
  setIsListening(true);
  recognition.start();
};
const handleSearch = async (suggestedMessage?: string) => {
  const message = (suggestedMessage ?? query).trim();

  if (!message || assistantLoading) return;

  setAssistantLoading(true);
  setAssistantError("");
  setAssistantReply("");
  setAssistantEmergency(false);
  setAssistantSuggestions([]);

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/assistant`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({ message }),
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success || !data.reply) {
      throw new Error("Assistant request failed");
    }

    setAssistantReply(data.reply);
setAssistantEmergency(Boolean(data.emergency));

setAssistantSuggestions(
  Array.isArray(data.suggestions)
    ? data.suggestions.filter(
        (item: unknown): item is string =>
          typeof item === "string" && item.trim().length > 0
      )
    : []
);
  } catch {
    setAssistantError(
      isHindi
        ? "सहायक से उत्तर प्राप्त नहीं हुआ। कृपया दोबारा प्रयास करें।"
        : "Unable to get a response from the assistant. Please try again."
    );
  } finally {
    window.clearTimeout(timeout);
    setAssistantLoading(false);
  }
};

  return (
    <main className="min-h-screen bg-[#f7f9f7] px-5 py-8">
      {/* Navigation Bar */}
<header className="mx-auto mb-8 flex max-w-[1180px] flex-wrap items-center justify-between gap-4">

  {/* Logo */}
  <div className="flex items-center gap-2">
    <HeartPulse size={32} className="text-[#006d5c]" />

    <span className="text-2xl font-bold tracking-tight text-[#143431]">
      Care<span className="text-[#008574]">Khoj</span>
    </span>
  </div>

  {/* Navigation Links */}
  <nav className="order-last flex w-full gap-6 overflow-x-auto whitespace-nowrap text-sm font-medium text-[#526663] lg:order-none lg:w-auto lg:gap-8">
    <span className="font-semibold text-[#006d5c]">
      {isHindi ? "होम" : "Home"}
    </span>

    <span
  onClick={() => document.getElementById("care-in-bhopal")?.scrollIntoView({ behavior: "smooth", block: "start" })}
  className="cursor-pointer"
>
  {isHindi ? "इलाज खोजें" : "Find Care"}
</span>
    <span
  onClick={() => setShowEstimator(true)}
  className="cursor-pointer"
>
  {isHindi ? "खर्च का अनुमान" : "Estimate"}
</span>

    <span
  onClick={() => setShowComparison(true)}
  className="cursor-pointer"
>
  {isHindi ? "तुलना करें" : "Compare"}
</span>

    <span
  onClick={() => setShowMyPlan(true)}
  className="cursor-pointer"
>
  {isHindi ? "मेरी योजना" : "My Plan"}
</span>
  </nav>

  {/* Location and Profile */}
  <div className="flex items-center gap-5">
    <div className="flex items-center gap-1 text-sm font-medium text-[#143431]">
      <MapPin size={18} className="text-[#006d5c]" />
      {isHindi ? "भोपाल" : "Bhopal"}
      <ChevronDown size={16} />
    </div>

    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d0f0e9] text-[#006d5c]">
      <UserRound size={21} />
    </div>
  </div>

</header>
      <div className="mx-auto mb-8 max-w-[1180px]"><ReportEvaluator /></div>

      <section className="relative mx-auto max-w-[1180px] overflow-hidden rounded-3xl bg-[#d0f0e9]">

        {/* Hero illustration */}
        <div className="absolute right-0 top-0 h-full w-[48%]">
          <Image
            src="/hero.png"
            alt="Healthcare assistance"
            fill
            priority
            sizes="(max-width: 768px) 50vw, 560px"
            className="object-cover object-[center_20%]"
          />

          <div className="absolute inset-0 bg-gradient-to-r from-[#d0f0e9] via-transparent to-transparent" />
        </div>

        {/* Hero content */}
        <div className="relative z-10 w-[65%] px-5 py-12 md:w-[60%] md:px-12 md:py-10">

          <div className="flex flex-wrap items-center gap-3 text-[#006452]">

            <Sparkles size={18} />

            <span className="text-xs font-semibold tracking-widest">
              AI CARE ASSISTANT
            </span>
            

            <button
              onClick={() => setIsHindi(!isHindi)}
              className="flex cursor-pointer items-center gap-2 border-l border-[#85bcb0] pl-3 text-sm font-medium"
            >
              <Languages size={17} />
              {isHindi ? "English" : "हिन्दी"}
            </button>

          </div>

          <h1
            className="mt-5 text-3xl leading-tight tracking-tight text-[#143431] md:text-5xl"
            style={{ fontFamily: "Georgia, serif" }}
          >
            {isHindi
              ? "आज मैं आपकी क्या मदद करूँ?"
              : "How can I help you today?"}
          </h1>
          {/* Search Bar */}
<form
  onSubmit={(e) => {
    e.preventDefault();
    handleSearch();
  }}
  className="mt-6 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-lg shadow-emerald-900/10"
>
  
<button
  type="button"
  onClick={handleMicClick}
  aria-label={isListening ? "Listening" : "Microphone"}
  title={isListening ? "Listening..." : "Click to speak"}
  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all duration-200 ${
    isListening
      ? "bg-red-100 text-red-600 ring-2 ring-red-400 animate-pulse"
      : "bg-[#e9f8f2] text-[#006d5c] hover:bg-[#d4f3e8]"
  }`}
>
  {isListening ? (
  <span className="relative flex h-6 w-6 items-center justify-center">
    <span className="absolute h-6 w-6 animate-ping rounded-full bg-red-400 opacity-60" />
    <Mic size={22} className="relative text-red-600" />
  </span>
) : (
  <Mic size={22} />
)}
</button>


  <input
    type="text"
    value={query}
    onChange={(e) => setQuery(e.target.value)}
    aria-label="Healthcare question"
    placeholder={
      isHindi
        ? "लक्षण या खर्च के बारे में पूछें..."
        : "Describe a symptom or ask about costs..."
    }
    className="min-w-0 flex-1 bg-transparent text-base text-[#143431] outline-none placeholder:text-gray-400"
  />

  <button
  type="submit"
  disabled={assistantLoading}
  aria-label="Submit question"
  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#006d5c] text-white transition hover:bg-[#005347] disabled:cursor-not-allowed disabled:opacity-60"
>
    <ArrowUp size={22} />
  </button>
</form>

{/* Suggested Questions */}
<div className="mt-5 flex flex-wrap gap-2">
  {suggestions.map((suggestion) => (
    <button
      key={suggestion}
      onClick={() => {
  setQuery(suggestion);
  void handleSearch(suggestion);
}}
      className="cursor-pointer rounded-full border border-[#91c5b9] bg-white/30 px-4 py-2 text-sm text-[#1e544b] transition hover:bg-white/70"
    >
      {suggestion}
    </button>
  ))}
</div>
{assistantLoading && (
  <div className="mt-5 rounded-2xl border border-[#91c5b9] bg-white/80 p-4 text-sm text-[#1e544b]">
    {isHindi ? "सहायक उत्तर तैयार कर रहा है..." : "CareKhoj is preparing a response..."}
  </div>
)}

{assistantError && (
  <div
    role="alert"
    className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
  >
    {assistantError}
  </div>
)}

{assistantReply && (
  <div
    role="status"
    className={`mt-5 rounded-2xl border p-4 text-sm leading-relaxed ${
      assistantEmergency
        ? "border-red-300 bg-red-50 text-red-900"
        : "border-[#91c5b9] bg-white/90 text-[#143431]"
    }`}
  >
    {assistantEmergency && (
      <p className="mb-2 font-semibold">
        {isHindi ? "तुरंत सहायता लें" : "Seek emergency help now"}
      </p>
    )}

    <p className="whitespace-pre-wrap">
  {assistantReply
    .replace(/\*\*/g, "")
    .replace(/^[-*]\s*/gm, "")}
</p>
    {!assistantEmergency && (
      <p className="mt-3 text-xs text-[#647772]">
        {isHindi
          ? "यह सामान्य जानकारी है, चिकित्सा निदान या उपचार का विकल्प नहीं।"
          : "This is general information, not a medical diagnosis or treatment plan."}
      </p>
    )}
    {!assistantEmergency && assistantSuggestions.length > 0 && (
  <div className="mt-4 border-t border-[#91c5b9] pt-3">
    <p className="mb-3 text-sm font-semibold text-[#143431]">
      {isHindi ? "आप आगे यह भी पूछ सकते हैं:" : "You can also ask:"}
    </p>

    <div className="flex flex-wrap gap-2">
      {assistantSuggestions.map((suggestion, index) => (
        <button
          key={`${index}-${suggestion}`}
          type="button"
          disabled={assistantLoading}
          onClick={() => {
            setQuery(suggestion);
            void handleSearch(suggestion);
          }}
          className="rounded-full border border-[#91c5b9] bg-white px-4 py-2 text-left text-sm text-[#006d5c] transition hover:bg-[#def5eb] disabled:opacity-50"
        >
          {suggestion}
        </button>
      ))}
    </div>
  </div>
)}
  </div>
)}
        </div>

      </section>
      {/* Quick Actions */}
<section className="mx-auto mt-7 grid max-w-[1180px] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
  {[
    {
      icon: Stethoscope,
      title: isHindi ? "इलाज खोजें" : "Find Care",
      action: () => document.getElementById("care-in-bhopal")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      description: isHindi
        ? "नज़दीकी डॉक्टर और अस्पताल"
        : "Doctors & hospitals nearby",
      color: "bg-[#def5eb] text-[#00856b]",
    },
    {
      icon: Calculator,
      title: isHindi ? "खर्च का अनुमान" : "Estimate Cost",
      action: () => setShowEstimator(true),
      description: isHindi
        ? "इलाज का खर्च जानें"
        : "Know treatment costs",
      color: "bg-[#fff0d9] text-[#c58121]",
    },
    {
      icon: Scale,
      title: isHindi ? "तुलना करें" : "Compare",
      action: () => setShowComparison(true),
      description: isHindi
        ? "अस्पतालों की तुलना करें"
        : "Compare care options",
      color: "bg-[#e8edff] text-[#586fc5]",
    },
    {
      icon: ClipboardList,
      title: isHindi ? "मेरी योजना" : "My Plan",
      action: () => setShowMyPlan(true),
      description: isHindi
        ? "बजट और खर्च संभालें"
        : "Track budget & expenses",
      color: "bg-[#f3e8ff] text-[#9360bd]",
    },
  ].map((item) => (
    <div
  key={item.title}
  onClick={item.action}
      className="group flex items-center gap-3 rounded-2xl border border-[#e1e9e5] bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
    >
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${item.color}`}
      >
        <item.icon size={24} strokeWidth={1.8} />
      </div>

      <div className="flex-1">
        <h3 className="text-base font-semibold text-[#143431]">
          {item.title}
        </h3>

        <p className="mt-1 text-xs leading-relaxed text-[#647772]">
          {item.description}
        </p>
      </div>

      <ArrowRight
        size={17}
        className="shrink-0 text-[#78928b] transition-transform group-hover:translate-x-1"
      />
    </div>
  ))}
</section>
{/* Nearby Hospitals */}
<section id="care-in-bhopal" className="mx-auto mt-10 max-w-[1180px]">

  <div className="mb-6 flex items-center justify-between">
    <h2
      className="text-3xl tracking-tight text-[#143431]"
      style={{ fontFamily: "Georgia, serif" }}
    >
      {isHindi ? "भोपाल में स्वास्थ्य सेवाएँ" : "Care in Bhopal"}
    </h2>

    <span className="text-xs text-[#647772]">
      {isHindi ? "नमूना डेटा" : "Sample data"}
    </span>
  </div>
<div className="mb-6 rounded-2xl border border-[#e0ebe7] bg-[#fbfdfc] p-3">
  <input
  type="search"
  value={hospitalSearch}
  onChange={(event) => setHospitalSearch(event.target.value)}
  placeholder={
    isHindi
      ? "अस्पताल का नाम खोजें..."
      : "Search hospital by name..."
  }
  className="mb-3 w-full rounded-xl border border-[#d7e3df] bg-white px-4 py-3 text-sm text-[#143431] outline-none placeholder:text-[#8a9b96] transition focus:border-[#00856d] focus:ring-2 focus:ring-[#d9f1ea]"
/>


  <div className="flex flex-wrap items-center gap-2">
  <select
    aria-label={isHindi ? "विशेषता चुनें" : "Select speciality"}
    value={selectedSpeciality}
    onChange={(e) => setSelectedSpeciality(e.target.value)}
    className="h-11 cursor-pointer rounded-xl border border-[#dce8e4] bg-white px-4 text-sm text-[#153b35] outline-none focus:ring-2 focus:ring-[#00856b]"
  >
    <option value="">
      {isHindi ? "सभी विशेषताएँ" : "All Specialities"}
    </option>
    <option value="Orthopaedics">
      {isHindi ? "हड्डी रोग" : "Orthopaedics"}
    </option>
    <option value="Cardiology">
      {isHindi ? "हृदय रोग" : "Cardiology"}
    </option>
    <option value="Dentistry">
      {isHindi ? "दंत चिकित्सा" : "Dentistry"}
    </option>
    <option value="Physiotherapy">
      {isHindi ? "फिजियोथेरेपी" : "Physiotherapy"}
    </option>
    <option value="General Medicine">
      {isHindi ? "सामान्य चिकित्सा" : "General Medicine"}
    </option>
    
  </select>
  <label className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm transition ${governmentOnly ? "border-[#8ac9bc] bg-[#e8f7f2] text-[#007c69]" : "border-[#dce8e4] bg-white text-[#153b35]"}`}>
    <input className="h-4 w-4 accent-[#00856b]" type="checkbox" checked={governmentOnly} onChange={(e) => setGovernmentOnly(e.target.checked)} />
    {isHindi ? "सरकारी अस्पताल / आयुष्मान" : "Government & Ayushman"}
  </label>
  <select
  aria-label={isHindi ? "अस्पताल क्रम" : "Hospital sort order"}
  value={sortBy}
  onChange={(event) => setSortBy(event.target.value)}
  className="h-11 cursor-pointer rounded-xl border border-[#dce8e4] bg-white px-4 text-sm text-[#143431]"
>
  <option value="nearest">
    {isHindi ? "सबसे नज़दीक" : "Nearest first"}
  </option>

  <option value="lowest_fee">
    {isHindi ? "सबसे कम शुल्क" : "Lowest fee"}
  </option>

  <option value="highest_rated">
    {isHindi ? "सबसे अधिक रेटिंग" : "Highest rated"}
  </option>
</select>

<label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#dce8e4] bg-white px-4 text-sm font-medium text-[#153b35]">
  <input
    type="checkbox"
    checked={openNow}
    onChange={(e) => setOpenNow(e.target.checked)}
    className="h-4 w-4 cursor-pointer accent-[#00856b]"
  />
  {isHindi ? "अभी खुला है" : "Open Now"}
</label>
<label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#dce8e4] bg-white px-4 text-sm text-[#153b36]">
  <input
    type="checkbox"
    checked={showSavedOnly}
    onChange={(event) => setShowSavedOnly(event.target.checked)}
    className="h-4 w-4 cursor-pointer accent-[#00856f]"
  />
  {isHindi ? "केवल पसंदीदा" : "Saved only"}
</label>
</div>

</div>

  <div className="grid grid-cols-1 gap-5 md:grid-cols-3">

{loadingHospitals && (
  <p className="text-[#647772]">
    {isHindi ? "अस्पताल लोड हो रहे हैं..." : "Loading hospitals..."}
  </p>
)}

{hospitalError && (
  <p className="text-red-600">
    {isHindi
      ? "अस्पतालों की जानकारी उपलब्ध नहीं है।"
      : "Unable to load hospitals."}
  </p>
)}

{!loadingHospitals && !hospitalError && hospitals.filter((hospital) =>
  !showSavedOnly || savedHospitalIds.includes(hospital.id)
).length === 0 && (
  <p className="text-[#647772]">
    {showSavedOnly
  ? isHindi
    ? "इन फ़िल्टरों से मेल खाने वाला कोई पसंदीदा अस्पताल नहीं मिला।"
    : "No saved hospitals match these filters."
  : isHindi
    ? "कोई अस्पताल नहीं मिला।"
    : "No hospitals found."}
  </p>
)}

{[...hospitals]
  .sort((a, b) => {
    if (sortBy === "nearest") {
      return a.distance_km - b.distance_km;
    }

    if (sortBy === "lowest_fee") {
      return a.min_fee - b.min_fee;
    }

    return b.rating - a.rating;
  })
  .map((item, index) => ({
    id: item.id,
    name: isHindi ? item.name_hi : item.name,
    type: isHindi ? item.type_hi : item.type,
    rating: item.rating,
    distance: `${item.distance_km} km`,
    price: `₹${item.min_fee} – ₹${item.max_fee}`,
    isOpen: item.is_open,
    isGovernment: item.is_government,
    acceptsAyushman: item.accepts_ayushman,
    color: [
      "bg-[#e0f5ee] text-[#007963]",
      "bg-[#e8efff] text-[#5273c7]",
      "bg-[#fff0db] text-[#bb7920]",
    ][index % 3],
  }))
  .filter((hospital) => {
  const search = hospitalSearch.trim().toLowerCase();

  return (
    (!showSavedOnly ||
      savedHospitalIds.includes(hospital.id)) &&
    (search === "" ||
      hospital.name.toLowerCase().includes(search))
  );
})
.map((hospital) => (
      
      <article
        key={hospital.name}
        className="rounded-2xl border border-[#e1e9e5] bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
      >
        <div className="flex items-start justify-between">
          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl ${hospital.color}`}
          >
            <Hospital size={28} />
          </div>

          <button
  type="button"
  aria-label={`${isHindi ? "पसंदीदा" : "Favourite"}: ${hospital.name}`}
  aria-pressed={savedHospitalIds.includes(hospital.id)}
  onClick={() =>
    setSavedHospitalIds((previous) =>
      previous.includes(hospital.id)
        ? previous.filter((id) => id !== hospital.id)
        : [...previous, hospital.id]
    )
  }
  className="cursor-pointer rounded-full p-2 transition hover:bg-rose-50 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
>
  <Heart
    size={21}
    className={
      savedHospitalIds.includes(hospital.id)
        ? "fill-rose-500 text-rose-500"
        : "text-[#91a59e]"
    }
  />
</button>
        </div>

        <h3 className="mt-5 text-xl font-semibold text-[#143431]">
          {hospital.name}
        </h3>

        <p className="mt-1 text-sm text-[#647772]">
          {hospital.type}
        </p>
        {(hospital.isGovernment || hospital.acceptsAyushman) && (
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            {hospital.isGovernment && <span className="rounded-full bg-[#e4f5ec] px-3 py-1 text-[#087b58]">Government hospital</span>}
            {hospital.acceptsAyushman && <span className="rounded-full bg-[#fff2d8] px-3 py-1 text-[#9a6500]">Ayushman accepted*</span>}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">

          <span className="flex items-center gap-1 font-medium text-[#143431]">
            <Star
              size={16}
              className="fill-amber-400 text-amber-400"
            />
            {hospital.rating}
          </span>

          <span className="flex items-center gap-1 text-[#647772]">
            <Navigation size={15} />
            {hospital.distance}
          </span>

          <span
  className={`flex items-center gap-1 ${
    hospital.isOpen ? "text-[#00856b]" : "text-red-600"
  }`}
>
  <Clock size={15} />
  {hospital.isOpen
    ? (isHindi ? "खुला है" : "Open now")
    : (isHindi ? "बंद है" : "Closed")}
</span>

        </div>

        <div className="mt-5 border-t border-[#e7eeeb] pt-5">
          <p className="text-xs text-[#647772]">
            {isHindi ? "अनुमानित परामर्श शुल्क" : "Estimated consultation fee"}
          </p>

          <div className="mt-2 flex items-center justify-between">
            <span className="text-xl font-semibold text-[#006d5c]">
              {hospital.price}
            </span>

            <button
  type="button"
  onClick={() => {
  setSelectedHospital(hospital);

  window.setTimeout(() => {
    document
      .getElementById("hospital-details")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 0);
}}
  className="flex cursor-pointer items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-[#00856f] transition duration-150 hover:bg-[#e0f4ed] active:scale-95 active:bg-[#bfe8db] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00856f]"
>
  {isHindi ? "विवरण देखें" : "View details"}
  <ArrowRight size={16} />
</button>
          </div>
        </div>

      </article>
    ))}
    {hospitalSearch.trim() !== "" &&
  !hospitals.some((hospital) =>
    hospital.name
      .toLowerCase()
      .includes(hospitalSearch.trim().toLowerCase())
  ) && (
    <div className="rounded-2xl border border-dashed border-[#b8d5cd] bg-white p-8 text-center">
      <p className="font-semibold text-[#143431]">
        {isHindi
          ? "कोई अस्पताल नहीं मिला"
          : "No hospitals found"}
      </p>

      <p className="mt-2 text-sm text-[#647772]">
        {isHindi
          ? "दूसरा नाम खोजें या फ़िल्टर बदलें।"
          : "Try another name or change your filters."}
      </p>
    </div>
  )}

  </div>
</section>
{showEstimator && (
  <CostEstimator
  isHindi={isHindi}
  initialHospitalId={estimatorHospitalId}
  onClose={() => {
    setShowEstimator(false);
    setEstimatorHospitalId(undefined);
  }}
/>
)}

{showComparison && (
  <HospitalComparison
    isHindi={isHindi}
    onClose={() => setShowComparison(false)}
  />
)}

{showMyPlan && (
  <MyPlan
    isHindi={isHindi}
    onClose={() => setShowMyPlan(false)}
  />
)}

{selectedHospital && (
  <div
  id="hospital-details"
  className="mx-auto mt-6 w-full max-w-[1180px] rounded-2xl border border-[#d7e3df] bg-white p-6 shadow-sm">
  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
    <div>
      <p className="text-sm font-semibold uppercase tracking-wide text-[#00856c]">
        {isHindi ? "अस्पताल विवरण" : "Hospital details"}
      </p>

      <h2 className="mt-1 text-2xl font-bold text-[#153b36]">
        {selectedHospital.name}
      </h2>

      <p className="mt-1 text-[#647772]">
        {selectedHospital.type}
      </p>
    </div>

    <button
      type="button"
      onClick={() => setSelectedHospital(null)}
      className="cursor-pointer rounded-lg border border-[#cfe1dc] px-4 py-2 text-sm font-medium text-[#00856c] hover:bg-[#f2faf7]"
    >
      {isHindi ? "बंद करें" : "Close"}
    </button>
  </div>

  <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <div className="rounded-xl bg-[#f2faf7] p-4">
      <p className="text-sm text-[#647772]">
        {isHindi ? "रेटिंग" : "Rating"}
      </p>
      <p className="mt-1 text-lg font-bold text-[#153b36]">
        ★ {selectedHospital.rating}
      </p>
    </div>

    <div className="rounded-xl bg-[#f2faf7] p-4">
      <p className="text-sm text-[#647772]">
        {isHindi ? "दूरी" : "Distance"}
      </p>
      <p className="mt-1 text-lg font-bold text-[#153b36]">
        {selectedHospital.distance}
      </p>
    </div>

    <div className="rounded-xl bg-[#f2faf7] p-4">
      <p className="text-sm text-[#647772]">
        {isHindi ? "परामर्श शुल्क" : "Consultation fee"}
      </p>
      <p className="mt-1 text-lg font-bold text-[#153b36]">
        {selectedHospital.price}
      </p>
    </div>

    <div className="rounded-xl bg-[#f2faf7] p-4">
      <p className="text-sm text-[#647772]">
        {isHindi ? "स्थिति" : "Availability"}
      </p>
      <p
        className={`mt-1 text-lg font-bold ${
          selectedHospital.isOpen
            ? "text-[#00856c]"
            : "text-red-600"
        }`}
      >
        {selectedHospital.isOpen
          ? isHindi
            ? "अभी खुला है"
            : "Open now"
          : isHindi
            ? "बंद है"
            : "Closed"}
      </p>
    </div>
  </div>

  <button
    type="button"
    onClick={() => {
  setEstimatorHospitalId(selectedHospital.id);
  setSelectedHospital(null);
  setShowEstimator(true);
}}
    className="mt-6 cursor-pointer rounded-xl bg-[#00856c] px-5 py-3 font-semibold text-white hover:bg-[#006f5b]"
  >
    {isHindi ? "लागत का अनुमान लें" : "Estimate cost for this hospital"}
  </button>
</div>
)}
    </main>
  );
}
