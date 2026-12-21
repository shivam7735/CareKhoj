"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  IndianRupee,
  Plus,
  Trash2,
  X,
} from "lucide-react";

type PlanItem = {
  id: string;
  title: string;
  amount: number;
};

type Props = {
  isHindi: boolean;
  onClose: () => void;
};

const STORAGE_KEY = "carekhoj-my-plan";
function loadSavedPlan(): {
  budget: string;
  items: PlanItem[];
} {
  if (typeof window === "undefined") {
    return { budget: "5000", items: [] };
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return { budget: "5000", items: [] };
    }

    const parsed: unknown = JSON.parse(stored);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("budget" in parsed) ||
      !("items" in parsed) ||
      !Array.isArray(parsed.items)
    ) {
      return { budget: "5000", items: [] };
    }

    const savedPlan = parsed as {
      budget: unknown;
      items: unknown[];
    };

    return {
      budget:
        typeof savedPlan.budget === "string"
          ? savedPlan.budget
          : "5000",
      items: savedPlan.items.filter(
        (item): item is PlanItem =>
          typeof item === "object" &&
          item !== null &&
          "id" in item &&
          "title" in item &&
          "amount" in item &&
          typeof item.id === "string" &&
          typeof item.title === "string" &&
          typeof item.amount === "number" &&
          item.amount >= 0
      ),
    };
  } catch {
    return { budget: "5000", items: [] };
  }
}

export default function MyPlan({ isHindi, onClose }: Props) {
  const [budget, setBudget] = useState(
  () => loadSavedPlan().budget
);
const [title, setTitle] = useState("");
const [amount, setAmount] = useState("");
const [items, setItems] = useState<PlanItem[]>(
  () => loadSavedPlan().items
);
const [error, setError] = useState("");

  const t = (english: string, hindi: string) =>
    isHindi ? hindi : english;

  const money = (value: number) =>
    `₹${value.toLocaleString("en-IN")}`;



 useEffect(() => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ budget, items })
    );
  } catch {
    console.warn("Unable to save plan in this browser.");
  }
}, [budget, items]);

  const plannedTotal = useMemo(
    () => items.reduce((total, item) => total + item.amount, 0),
    [items]
  );

  const budgetNumber = Number(budget) || 0;
  const remaining = budgetNumber - plannedTotal;
  const usedPercent =
    budgetNumber > 0
      ? Math.min((plannedTotal / budgetNumber) * 100, 100)
      : 0;

  const addItem = () => {
    const cleanTitle = title.trim();
    const amountNumber = Number(amount);

    if (
      !cleanTitle ||
      !Number.isFinite(amountNumber) ||
      amountNumber <= 0
    ) {
      setError(
        t(
          "Enter an expense name and a valid amount.",
          "खर्च का नाम और सही राशि दर्ज करें।"
        )
      );
      return;
    }

    setItems((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        title: cleanTitle,
        amount: amountNumber,
      },
    ]);

    setTitle("");
    setAmount("");
    setError("");
  };

  const removeItem = (id: string) => {
    setItems((previous) =>
      previous.filter((item) => item.id !== id)
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t("My care plan", "मेरी स्वास्थ्य योजना")}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="mb-6 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-[#f3e8ff] p-3 text-[#9360bd]">
              <ClipboardList size={26} />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-[#143431]">
                {t("My Care Plan", "मेरी स्वास्थ्य योजना")}
              </h2>

              <p className="mt-1 text-sm text-[#647772]">
                {t(
                  "Set a budget and track planned care expenses.",
                  "बजट तय करें और स्वास्थ्य खर्च की योजना बनाएं।"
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

        <div className="rounded-2xl bg-[#f8f2fc] p-5">
          <label
            htmlFor="plan-budget"
            className="mb-2 block font-semibold text-[#143431]"
          >
            {t("Healthcare budget", "स्वास्थ्य बजट")}
          </label>

          <div className="flex items-center gap-2 rounded-xl bg-white p-3">
            <IndianRupee size={18} className="text-[#9360bd]" />

            <input
              id="plan-budget"
              type="number"
              min="0"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              className="w-full outline-none"
            />
          </div>

          <div className="mt-4 h-3 overflow-hidden rounded-full bg-white">
            <div
              className={`h-full rounded-full ${
                remaining < 0 ? "bg-red-500" : "bg-[#9360bd]"
              }`}
              style={{ width: `${usedPercent}%` }}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[#647772]">
                {t("Planned expenses", "नियोजित खर्च")}
              </p>
              <p className="mt-1 text-lg font-bold text-[#143431]">
                {money(plannedTotal)}
              </p>
            </div>

            <div>
              <p className="text-[#647772]">
                {remaining >= 0
                  ? t("Budget remaining", "बचा हुआ बजट")
                  : t("Over budget by", "बजट से अधिक")}
              </p>
              <p
                className={`mt-1 text-lg font-bold ${
                  remaining < 0 ? "text-red-600" : "text-[#143431]"
                }`}
              >
                {money(Math.abs(remaining))}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="font-semibold text-[#143431]">
            {t("Add planned expense", "नियोजित खर्च जोड़ें")}
          </h3>

          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_150px_auto]">
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t(
                "Example: Follow-up consultation",
                "उदाहरण: दोबारा परामर्श"
              )}
              className="rounded-xl border border-gray-200 p-3 outline-none focus:border-[#9360bd]"
            />

            <input
              type="number"
              min="1"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder={t("Amount", "राशि")}
              className="rounded-xl border border-gray-200 p-3 outline-none focus:border-[#9360bd]"
            />

            <button
              onClick={addItem}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#9360bd] px-4 py-3 font-semibold text-white hover:bg-[#75499a]"
            >
              <Plus size={18} />
              {t("Add", "जोड़ें")}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {error}
            </p>
          )}
        </div>

        <div className="mt-6">
          <h3 className="font-semibold text-[#143431]">
            {t("Planned items", "नियोजित खर्च")}
          </h3>

          {items.length === 0 ? (
            <p className="mt-3 rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
              {t(
                "No expenses added yet.",
                "अभी कोई खर्च नहीं जोड़ा गया है।"
              )}
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 p-4"
                >
                  <span className="text-sm font-medium text-[#143431]">
                    {item.title}
                  </span>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-[#143431]">
                      {money(item.amount)}
                    </span>

                    <button
                      onClick={() => removeItem(item.id)}
                      aria-label={t("Remove item", "खर्च हटाएं")}
                      className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="mt-6 text-xs leading-relaxed text-gray-500">
          {t(
            "This plan is stored only in this browser. Cost estimates remain indicative and may differ from actual medical expenses.",
            "यह योजना केवल इस ब्राउज़र में सहेजी जाती है। अनुमानित खर्च वास्तविक चिकित्सा खर्च से अलग हो सकते हैं।"
          )}
        </p>
      </section>
    </div>
  );
}