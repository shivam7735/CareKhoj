"use client";

import { useEffect, useState } from "react";
import { Calculator, X, IndianRupee } from "lucide-react";

type Hospital = {
  id: number;
  name: string;
  name_hi: string;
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

type Estimate = {
  hospital_name: string;
  hospital_name_hi: string;
  total_min: number;
  total_max: number;
  estimated_average: number;
  budget: number;
  budget_status: string;
  confidence: string;
  breakdown: {
    name: string;
    name_hi: string;
    min_cost: number;
    max_cost: number;
  }[];
};

type Props = {
  isHindi: boolean;
  onClose: () => void;
  initialHospitalId?: number;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export default function CostEstimator({
  isHindi,
  onClose,
  initialHospitalId,
}: Props) {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
const [roomCategories, setRoomCategories] = useState<RoomCategory[]>([]);
const [treatmentId, setTreatmentId] = useState("");
const [roomCategoryId, setRoomCategoryId] = useState("");
  const [hospitalId, setHospitalId] = useState("");
  const [selectedTests, setSelectedTests] = useState<string[]>([]);
  const [includeMedicines, setIncludeMedicines] = useState(true);
  const [includeTransport, setIncludeTransport] = useState(true);
  const [includeFollowUp, setIncludeFollowUp] = useState(false);
  const [budget, setBudget] = useState("1000");
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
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
          throw new Error("Unable to load data");
        }

        const hospitalData = await hospitalResponse.json();
        const diagnosticData = await diagnosticResponse.json();

        if (
          !Array.isArray(hospitalData.hospitals) ||
          !Array.isArray(diagnosticData.diagnostics)
        ) {
          throw new Error("Invalid response");
        }

        setHospitals(hospitalData.hospitals);
        setDiagnostics(diagnosticData.diagnostics);
        setTreatments(diagnosticData.treatments ?? []);
setRoomCategories(diagnosticData.room_categories ?? []);

        if (hospitalData.hospitals.length > 0) {
  const preferredHospital = hospitalData.hospitals.find(
    (hospital: Hospital) => hospital.id === initialHospitalId
  );

  setHospitalId(
    String(preferredHospital?.id ?? hospitalData.hospitals[0].id)
  );
}
      } catch {
        setError("load");
      } finally {
        setInitialLoading(false);
      }
    };

    loadData();
  }, [initialHospitalId]);

  const toggleTest = (id: string) => {
    setEstimate(null);

    setSelectedTests((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  const calculateEstimate = async () => {
    setError("");
    setEstimate(null);

    if (
      !hospitalId ||
      budget.trim() === "" ||
      !Number.isFinite(Number(budget)) ||
      Number(budget) < 0
    ) {
      setError("validation");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/estimate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          hospital_id: Number(hospitalId),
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

      if (!response.ok || !data.success || !data.estimate) {
        throw new Error("Estimation failed");
      }

      setEstimate(data.estimate);
      window.setTimeout(() => {
  document
    .getElementById("estimate-result")
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}, 100);
    } catch {
      setError("estimate");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t("Cost estimator", "खर्च का अनुमान")}
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
      >
        {/* Header */}
        <div className="mb-6 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-[#fff0d9] p-3 text-[#c58121]">
              <Calculator size={26} />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-[#143431]">
                {t("Healthcare Cost Estimator", "स्वास्थ्य खर्च का अनुमान")}
              </h2>

              <p className="mt-1 text-sm text-[#647772]">
                {t(
                  "Plan your expenses before visiting a hospital.",
                  "अस्पताल जाने से पहले अपने खर्च की योजना बनाएं।"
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
            "Demo data only. Prices and hospital information are not verified.",
            "केवल नमूना डेटा। कीमतें और अस्पताल की जानकारी सत्यापित नहीं हैं।"
          )}
        </div>

        {initialLoading ? (
          <p className="py-8 text-center text-gray-500">
            {t("Loading cost estimator...", "लोड हो रहा है...")}
          </p>
        ) : (
          <>
            <fieldset disabled={loading} className="space-y-6">
              {/* Hospital */}
              <div>
                <label
                  htmlFor="estimate-hospital"
                  className="mb-2 block font-semibold text-[#143431]"
                >
                  {t("Select hospital", "अस्पताल चुनें")}
                </label>

                <select
                  id="estimate-hospital"
                  value={hospitalId}
                  onChange={(event) => {
                    setHospitalId(event.target.value);
                    setEstimate(null);
                  }}
                  className="w-full rounded-xl border border-gray-200 bg-white p-3 text-[#143431]"
                >
                  <option value="">
                    {t("Choose a hospital", "अस्पताल चुनें")}
                  </option>

                  {hospitals.map((hospital) => (
                    <option key={hospital.id} value={hospital.id}>
                      {isHindi ? hospital.name_hi : hospital.name}
                      {" — "}
                      {money(hospital.min_fee)}–{money(hospital.max_fee)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Diagnostics */}
              <div>
                <h3 className="mb-1 font-semibold text-[#143431]">
                  {t("Diagnostic tests", "जांचें")}
                </h3>

                <p className="mb-3 text-xs text-gray-500">
                  {t(
                    "Select only tests already advised by your doctor.",
                    "केवल डॉक्टर द्वारा सुझाई गई जांचें चुनें।"
                  )}
                </p>

                <div className="grid gap-2 sm:grid-cols-2">
                  {diagnostics.map((test) => (
                    <label
                      key={test.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${
                        selectedTests.includes(test.id)
                          ? "border-[#00856b] bg-[#def5eb]"
                          : "border-gray-200"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedTests.includes(test.id)}
                        onChange={() => toggleTest(test.id)}
                        className="accent-[#00856b]"
                      />

                      <div>
                        <p className="text-sm font-medium text-[#143431]">
                          {isHindi ? test.name_hi : test.name}
                        </p>

                        <p className="text-xs text-gray-500">
                          {money(test.min_cost)}–{money(test.max_cost)}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
{/* Treatment and room selection */}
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
      onChange={(event) => setTreatmentId(event.target.value)}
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
      onChange={(event) => setRoomCategoryId(event.target.value)}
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

              {/* Additional expenses */}
              <div>
                <h3 className="mb-3 font-semibold text-[#143431]">
                  {t("Additional expenses", "अतिरिक्त खर्च")}
                </h3>

                <div className="space-y-3">
                  {[
                    {
                      label: t("Medicine allowance", "दवाइयों का खर्च"),
                      checked: includeMedicines,
                      setter: setIncludeMedicines,
                    },
                    {
                      label: t("Round-trip transportation", "आने-जाने का खर्च"),
                      checked: includeTransport,
                      setter: setIncludeTransport,
                    },
                    {
                      label: t("Follow-up consultation", "दोबारा परामर्श"),
                      checked: includeFollowUp,
                      setter: setIncludeFollowUp,
                    },
                  ].map((item) => (
                    <label
                      key={item.label}
                      className="flex cursor-pointer items-center gap-3 text-sm text-[#143431]"
                    >
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(event) => {
                          item.setter(event.target.checked);
                          setEstimate(null);
                        }}
                        className="accent-[#00856b]"
                      />

                      {item.label}
                    </label>
                  ))}
                </div>
              </div>

              {/* Budget */}
              <div>
                <label
                  htmlFor="estimate-budget"
                  className="mb-2 block font-semibold text-[#143431]"
                >
                  {t("Your budget", "आपका बजट")}
                </label>

                <div className="flex items-center gap-2 rounded-xl border border-gray-200 p-3">
                  <IndianRupee size={18} className="text-[#00856b]" />

                  <input
                    id="estimate-budget"
                    type="number"
                    min="0"
                    value={budget}
                    onChange={(event) => {
                      setBudget(event.target.value);
                      setEstimate(null);
                    }}
                    className="w-full text-[#143431] outline-none"
                  />
                </div>
              </div>

              <button
                onClick={calculateEstimate}
                disabled={loading || hospitals.length === 0}
                className="w-full rounded-xl bg-[#00856b] p-4 font-semibold text-white transition hover:bg-[#006e59] disabled:opacity-50"
              >
                {loading
                  ? t("Calculating...", "गणना हो रही है...")
                  : t("Calculate estimated cost", "अनुमानित खर्च जानें")}
              </button>
            </fieldset>
          </>
        )}

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
          >
            {error === "validation"
              ? t(
                  "Select a hospital and enter a valid budget.",
                  "अस्पताल चुनें और सही बजट दर्ज करें।"
                )
              : t(
                  "Unable to load data or calculate the estimate. Please try again.",
                  "जानकारी प्राप्त नहीं हुई। कृपया दोबारा प्रयास करें।"
                )}
          </div>
        )}

        {/* Results */}
        {estimate && (
          <div
  id="estimate-result"
  className="mt-6 rounded-2xl border border-[#d5e9e0] bg-[#f4faf7] p-5">
            <h3 className="font-semibold text-[#143431]">
              {isHindi
                ? estimate.hospital_name_hi
                : estimate.hospital_name}
            </h3>

            <p className="mt-3 text-sm text-gray-500">
              {t("Estimated total expense", "कुल अनुमानित खर्च")}
            </p>

            <p className="mt-1 text-3xl font-bold text-[#00856b]">
              {money(estimate.total_min)}–{money(estimate.total_max)}
            </p>

            <p className="mt-2 text-sm text-gray-600">
              {t("Estimated average", "औसत अनुमान")}:{" "}
              {money(estimate.estimated_average)}
            </p>

            {/* Budget status */}
            <div
              className={`mt-4 rounded-xl p-3 text-sm font-semibold ${
                estimate.total_max <= estimate.budget
                  ? "bg-green-100 text-green-800"
                  : estimate.total_min <= estimate.budget
                    ? "bg-amber-100 text-amber-800"
                    : "bg-red-100 text-red-800"
              }`}
            >
              {estimate.total_max <= estimate.budget
                ? t("Within your estimated budget", "अनुमानित बजट के अंदर")
                : estimate.total_min <= estimate.budget
                  ? t("Possibly within budget", "संभवतः बजट के अंदर")
                  : t("Above your budget", "बजट से अधिक")}
            </div>

            {/* Breakdown */}
            <h4 className="mb-3 mt-6 font-semibold text-[#143431]">
              {t("Expense breakdown", "खर्च का विवरण")}
            </h4>

            <div className="space-y-3">
              {estimate.breakdown.map((item, index) => (
                <div
                  key={index}
                  className="flex justify-between gap-3 border-b border-[#d5e9e0] pb-3 text-sm"
                >
                  <span className="text-[#143431]">
                    {isHindi ? item.name_hi : item.name}
                  </span>

                  <span className="shrink-0 font-medium text-[#143431]">
                    {money(item.min_cost)}–{money(item.max_cost)}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-4 text-xs text-amber-700">
              {t(
                "Low confidence — based on synthetic demonstration data.",
                "कम विश्वसनीयता — नमूना डेटा पर आधारित।"
              )}
            </p>

            <p className="mt-2 text-xs leading-relaxed text-gray-500">
              {t(
                "Indicative estimates only. Actual medical expenses may vary. This is not medical advice or a hospital quotation. Do not delay necessary medical care based on these estimates.",
                "यह केवल अनुमान है। वास्तविक खर्च अलग हो सकता है। यह चिकित्सा सलाह या अस्पताल का आधिकारिक शुल्क नहीं है। इसके आधार पर आवश्यक इलाज में देरी न करें।"
              )}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}