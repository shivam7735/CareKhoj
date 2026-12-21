"use client";

import { useEffect, useState } from "react";
import { Scale, X, IndianRupee, MapPin, Star } from "lucide-react";

type Hospital = {
  id: number;
  name: string;
  name_hi: string;
  type: string;
  type_hi: string;
  rating: number;
  distance_km: number;
  min_fee: number;
  max_fee: number;
};

type Diagnostic = {
  id: string;
  name: string;
  name_hi: string;
  min_cost: number;
  max_cost: number;
};

type Treatment = {
  id: string;
  name: string;
  name_hi: string;
  min_cost: number;
  max_cost: number;
};

type RoomCategory = {
  id: string;
  name: string;
  name_hi: string;
  min_cost: number;
  max_cost: number;
};

type Comparison = {
  hospital: Hospital;
  estimate: {
    hospital_name: string;
    hospital_name_hi: string;
    total_min: number;
    total_max: number;
    estimated_average: number;
    budget: number | null;
    budget_status: string | null;
  };
};

type Props = {
  isHindi: boolean;
  onClose: () => void;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export default function HospitalComparison({
  isHindi,
  onClose,
}: Props) {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
const [roomCategories, setRoomCategories] = useState<RoomCategory[]>([]);
const [treatmentId, setTreatmentId] = useState("");
const [roomCategoryId, setRoomCategoryId] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedTests, setSelectedTests] = useState<string[]>([]);
  const [includeMedicines, setIncludeMedicines] = useState(true);
  const [includeTransport, setIncludeTransport] = useState(true);
  const [includeFollowUp, setIncludeFollowUp] = useState(false);
  const [budget, setBudget] = useState("1000");
  const [comparisons, setComparisons] = useState<Comparison[]>([]);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState("");

  const t = (english: string, hindi: string) =>
    isHindi ? hindi : english;

  const money = (amount: number) =>
    `₹${amount.toLocaleString("en-IN")}`;

  useEffect(() => {
    const loadData = async () => {
      try {
        const [hospitalResponse, diagnosticResponse] =
          await Promise.all([
            fetch(`${API_URL}/hospitals`),
            fetch(`${API_URL}/diagnostics`),
          ]);

        if (!hospitalResponse.ok || !diagnosticResponse.ok) {
          throw new Error("Unable to load comparison data");
        }

        const hospitalData = await hospitalResponse.json();
        const diagnosticData = await diagnosticResponse.json();

        if (
          !Array.isArray(hospitalData.hospitals) ||
          !Array.isArray(diagnosticData.diagnostics)
        ) {
          throw new Error("Invalid API response");
        }

        setHospitals(hospitalData.hospitals);
        setDiagnostics(diagnosticData.diagnostics);
        setTreatments(diagnosticData.treatments ?? []);
setRoomCategories(diagnosticData.room_categories ?? []);
      } catch {
        setError("load");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const toggleHospital = (id: number) => {
    setComparisons([]);
    setError("");

    setSelectedIds((previous) => {
      if (previous.includes(id)) {
        return previous.filter((item) => item !== id);
      }

      if (previous.length === 3) {
        return previous;
      }

      return [...previous, id];
    });
  };

  const toggleTest = (id: string) => {
    setComparisons([]);

    setSelectedTests((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  const compareHospitals = async () => {
    setError("");
    setComparisons([]);

    if (selectedIds.length < 2) {
      setError("selection");
      return;
    }

    if (
      budget.trim() === "" ||
      !Number.isFinite(Number(budget)) ||
      Number(budget) < 0
    ) {
      setError("budget");
      return;
    }

    setComparing(true);

    try {
      const response = await fetch(`${API_URL}/compare`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          hospital_ids: selectedIds,
          diagnostic_ids: selectedTests,
          treatment_id: treatmentId || null,
room_category_id: roomCategoryId || null,
          include_medicines: includeMedicines,
          include_transport: includeTransport,
          include_follow_up: includeFollowUp,
          budget: Number(budget),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success || !Array.isArray(data.comparisons)) {
        throw new Error("Comparison failed");
      }

      setComparisons(data.comparisons);
      window.setTimeout(() => {
  document
    .getElementById("comparison-results")
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}, 100);
    } catch {
      setError("compare");
    } finally {
      setComparing(false);
    }
  };

  const budgetStyle = (status: string | null) => {
    if (status === "within_budget") {
      return "bg-green-100 text-green-800";
    }

    if (status === "possibly_within_budget") {
      return "bg-amber-100 text-amber-800";
    }

    return "bg-red-100 text-red-800";
  };

  const budgetText = (status: string | null) => {
    if (status === "within_budget") {
      return t("Within budget", "बजट के अंदर");
    }

    if (status === "possibly_within_budget") {
      return t("Possibly within budget", "संभवतः बजट के अंदर");
    }

    return t("Above budget", "बजट से अधिक");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t("Compare hospitals", "अस्पतालों की तुलना")}
        className="max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="mb-6 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-[#e8edff] p-3 text-[#586fc5]">
              <Scale size={26} />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-[#143431]">
                {t("Compare Care Options", "इलाज के विकल्पों की तुलना")}
              </h2>
              <p className="mt-1 text-sm text-[#647772]">
                {t(
                  "Compare two or three hospitals using the same cost selections.",
                  "एक जैसी खर्च सेटिंग के साथ दो या तीन अस्पतालों की तुलना करें।"
                )}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label={t("Close", "बंद करें")}
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={22} />
          </button>
        </div>

        <div className="mb-5 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
          {t(
            "Demo data only. A lower estimated cost does not indicate better medical care.",
            "केवल नमूना डेटा। कम खर्च का मतलब बेहतर चिकित्सा देखभाल नहीं है।"
          )}
        </div>

        {loading ? (
          <p className="py-10 text-center text-gray-500">
            {t("Loading comparison tools...", "तुलना के विकल्प लोड हो रहे हैं...")}
          </p>
        ) : (
          <>
            <fieldset disabled={comparing} className="space-y-6">
              <div>
                <h3 className="mb-1 font-semibold text-[#143431]">
                  {t("Select hospitals", "अस्पताल चुनें")}
                </h3>
                <p className="mb-3 text-xs text-gray-500">
                  {t(
                    `Choose 2 or 3 hospitals (${selectedIds.length}/3 selected).`,
                    `2 या 3 अस्पताल चुनें (${selectedIds.length}/3 चुने गए)।`
                  )}
                </p>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {hospitals.map((hospital) => {
                    const selected = selectedIds.includes(hospital.id);

                    return (
                      <label
                        key={hospital.id}
                        className={`cursor-pointer rounded-xl border p-4 ${
                          selected
                            ? "border-[#586fc5] bg-[#f3f5ff]"
                            : "border-gray-200"
                        }`}
                      >
                        <div className="flex gap-3">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleHospital(hospital.id)}
                            className="mt-1 accent-[#586fc5]"
                          />

                          <div>
                            <p className="font-semibold text-[#143431]">
                              {isHindi ? hospital.name_hi : hospital.name}
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              {isHindi ? hospital.type_hi : hospital.type}
                            </p>
                            <p className="mt-2 text-xs text-gray-600">
                              {money(hospital.min_fee)}–{money(hospital.max_fee)}
                            </p>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-semibold text-[#143431]">
                  {t("Diagnostic tests", "जांचें")}
                </h3>

                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {diagnostics.map((test) => (
                    <label
                      key={test.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${
                        selectedTests.includes(test.id)
                          ? "border-[#586fc5] bg-[#f3f5ff]"
                          : "border-gray-200"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedTests.includes(test.id)}
                        onChange={() => toggleTest(test.id)}
                        className="accent-[#586fc5]"
                      />

                      <span className="text-sm text-[#143431]">
                        {isHindi ? test.name_hi : test.name}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

<div className="grid gap-4 sm:grid-cols-2">
  <label className="block">
    <span className="mb-2 block text-sm font-medium text-[#143431]">
      {t(
        "Doctor-advised treatment (optional)",
        "डॉक्टर द्वारा सुझाया गया उपचार (वैकल्पिक)"
      )}
    </span>

    <select
      value={treatmentId}
      onChange={(event) => {
        setTreatmentId(event.target.value);
        setComparisons([]);
      }}
      className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-[#143431]"
    >
      <option value="">
        {t("No treatment selected", "कोई उपचार नहीं चुना")}
      </option>

      {treatments.map((treatment) => (
        <option key={treatment.id} value={treatment.id}>
          {isHindi ? treatment.name_hi : treatment.name} —{" "}
          {money(treatment.min_cost)}–{money(treatment.max_cost)}
        </option>
      ))}
    </select>
  </label>

  <label className="block">
    <span className="mb-2 block text-sm font-medium text-[#143431]">
      {t(
        "Room category (per day, optional)",
        "कमरे की श्रेणी (प्रति दिन, वैकल्पिक)"
      )}
    </span>

    <select
      value={roomCategoryId}
      onChange={(event) => {
        setRoomCategoryId(event.target.value);
        setComparisons([]);
      }}
      className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-[#143431]"
    >
      <option value="">
        {t("No room selected", "कोई कमरा नहीं चुना")}
      </option>

      {roomCategories.map((room) => (
        <option key={room.id} value={room.id}>
          {isHindi ? room.name_hi : room.name} —{" "}
          {money(room.min_cost)}–{money(room.max_cost)}
        </option>
      ))}
    </select>
  </label>
</div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-3">
                  <h3 className="font-semibold text-[#143431]">
                    {t("Additional expenses", "अतिरिक्त खर्च")}
                  </h3>

                  <label className="flex cursor-pointer items-center gap-3 text-sm text-[#143431]">
                    <input
                      type="checkbox"
                      checked={includeMedicines}
                      onChange={(event) => {
                        setIncludeMedicines(event.target.checked);
                        setComparisons([]);
                      }}
                      className="accent-[#586fc5]"
                    />
                    {t("Medicine allowance", "दवाइयों का खर्च")}
                  </label>

                  <label className="flex cursor-pointer items-center gap-3 text-sm text-[#143431]">
                    <input
                      type="checkbox"
                      checked={includeTransport}
                      onChange={(event) => {
                        setIncludeTransport(event.target.checked);
                        setComparisons([]);
                      }}
                      className="accent-[#586fc5]"
                    />
                    {t("Round-trip transportation", "आने-जाने का खर्च")}
                  </label>

                  <label className="flex cursor-pointer items-center gap-3 text-sm text-[#143431]">
                    <input
                      type="checkbox"
                      checked={includeFollowUp}
                      onChange={(event) => {
                        setIncludeFollowUp(event.target.checked);
                        setComparisons([]);
                      }}
                      className="accent-[#586fc5]"
                    />
                    {t("Follow-up consultation", "दोबारा परामर्श")}
                  </label>
                </div>

                <div>
                  <label
                    htmlFor="comparison-budget"
                    className="mb-2 block font-semibold text-[#143431]"
                  >
                    {t("Your budget", "आपका बजट")}
                  </label>

                  <div className="flex items-center gap-2 rounded-xl border border-gray-200 p-3">
                    <IndianRupee size={18} className="text-[#586fc5]" />
                    <input
                      id="comparison-budget"
                      type="number"
                      min="0"
                      value={budget}
                      onChange={(event) => {
                        setBudget(event.target.value);
                        setComparisons([]);
                      }}
                      className="w-full outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={compareHospitals}
                disabled={comparing || hospitals.length < 2}
                className="w-full rounded-xl bg-[#586fc5] p-4 font-semibold text-white transition hover:bg-[#4058ac] disabled:opacity-50"
              >
                {comparing
                  ? t("Comparing...", "तुलना हो रही है...")
                  : t("Compare hospitals", "अस्पतालों की तुलना करें")}
              </button>
            </fieldset>

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700"
              >
                {error === "selection"
                  ? t(
                      "Please select at least two different hospitals.",
                      "कृपया कम से कम दो अलग-अलग अस्पताल चुनें।"
                    )
                  : error === "budget"
                    ? t(
                        "Enter a valid budget amount.",
                        "कृपया सही बजट राशि दर्ज करें।"
                      )
                    : t(
                        "Unable to load data or compare hospitals. Please try again.",
                        "जानकारी लोड नहीं हुई या तुलना नहीं हो सकी। कृपया दोबारा प्रयास करें।"
                      )}
              </div>
            )}

            {comparisons.length > 0 && (
              <div id="comparison-results" className="mt-8">
                <h3 className="mb-1 text-xl font-bold text-[#143431]">
                  {t("Comparison results", "तुलना के नतीजे")}
                </h3>

                <p className="mb-4 text-xs text-gray-500">
                  {t(
                    "Results are ordered by estimated average cost.",
                    "नतीजे अनुमानित औसत खर्च के अनुसार क्रम में हैं।"
                  )}
                </p>
                <div className="mb-5 rounded-2xl border border-[#b8dfd3] bg-[#f1fbf7] p-4">
  <p className="text-sm font-semibold text-[#00856c]">
    {t("Recommended option", "सुझाया गया विकल्प")}
  </p>

  <p className="mt-1 text-lg font-bold text-[#143431]">
    {isHindi
      ? comparisons[0].hospital.name_hi
      : comparisons[0].hospital.name}
  </p>

  <p className="mt-2 text-sm leading-6 text-[#47615b]">
    {t(
      "This option has the lowest estimated average cost among the selected hospitals. Review distance, availability, and your care needs before deciding.",
      "चुने गए अस्पतालों में इसकी अनुमानित औसत लागत सबसे कम है। निर्णय लेने से पहले दूरी, उपलब्धता और अपनी स्वास्थ्य आवश्यकताओं पर भी विचार करें।"
    )}
  </p>
</div>

                <div className="grid gap-4 lg:grid-cols-3">
                  {comparisons.map((item, index) => (
                    <article
                      key={item.hospital.id}
                      className={`rounded-2xl border p-5 ${
                        index === 0
                          ? "border-[#586fc5] bg-[#f3f5ff]"
                          : "border-gray-200 bg-white"
                      }`}
                    >
                      {index === 0 && (
                        <p className="mb-3 text-xs font-semibold text-[#4058ac]">
                          {t("Lowest estimated cost", "सबसे कम अनुमानित खर्च")}
                        </p>
                      )}

                      <h4 className="text-lg font-bold text-[#143431]">
                        {isHindi
                          ? item.hospital.name_hi
                          : item.hospital.name}
                      </h4>

                      <p className="mt-1 text-sm text-gray-500">
                        {isHindi
                          ? item.hospital.type_hi
                          : item.hospital.type}
                      </p>

                      <div className="mt-4 space-y-2 text-sm text-[#143431]">
                        <p className="flex items-center gap-2">
                          <Star size={15} className="text-amber-500" />
                          {item.hospital.rating}
                        </p>
                        <p className="flex items-center gap-2">
                          <MapPin size={15} className="text-[#586fc5]" />
                          {item.hospital.distance_km} km
                        </p>
                        <p>
                          {t("Consultation", "परामर्श")}:{" "}
                          {money(item.hospital.min_fee)}–
                          {money(item.hospital.max_fee)}
                        </p>
                      </div>

                      <div className="mt-5 border-t border-gray-200 pt-4">
                        <p className="text-xs text-gray-500">
                          {t("Estimated total", "कुल अनुमानित खर्च")}
                        </p>
                        <p className="mt-1 text-xl font-bold text-[#586fc5]">
                          {money(item.estimate.total_min)}–
                          {money(item.estimate.total_max)}
                        </p>
                        <p className="mt-1 text-xs text-gray-600">
                          {t("Average", "औसत")}:{" "}
                          {money(item.estimate.estimated_average)}
                        </p>
                      </div>

                      <div
                        className={`mt-4 rounded-lg p-2 text-center text-xs font-semibold ${budgetStyle(
                          item.estimate.budget_status
                        )}`}
                      >
                        {budgetText(item.estimate.budget_status)}
                      </div>
                    </article>
                  ))}
                </div>

                <p className="mt-4 text-xs leading-relaxed text-gray-500">
                  {t(
                    "Indicative estimates only. These calculations use synthetic demonstration data and should not be treated as hospital quotations or medical advice.",
                    "यह केवल अनुमान है। ये गणनाएँ नमूना डेटा पर आधारित हैं और इन्हें अस्पताल का आधिकारिक शुल्क या चिकित्सा सलाह नहीं माना जाना चाहिए।"
                  )}
                </p>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}