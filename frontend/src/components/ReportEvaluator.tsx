"use client";
import { useState } from "react";
import { FileText, ShieldCheck, Sparkles, UploadCloud } from "lucide-react";
export default function ReportEvaluator() {
  const [file, setFile] = useState<File | null>(null);
  const [reply, setReply] = useState("");
  const [status, setStatus] = useState("");
  const evaluate = async () => {
    if (!file) return;
    setStatus("Reviewing report..."); setReply("");
    const body = new FormData(); body.append("file", file);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/report-evaluator`, { method: "POST", body });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.detail || "Unable to evaluate report");
      setReply(data.reply); setStatus("");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Unable to evaluate report"); }
  };
  return <section className="overflow-hidden rounded-[2rem] border border-[#c9e2dc] bg-white shadow-sm">
    <div className="grid gap-8 bg-gradient-to-br from-[#effbf7] via-white to-[#f5f2ff] p-7 md:grid-cols-[1.1fr_0.9fr] md:p-10">
      <div><div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#dff5ed] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#007c69]"><Sparkles size={14} /> CareKhoj insight</div>
        <h2 className="text-3xl font-semibold tracking-tight text-[#153d38]">Understand your report in simpler words</h2>
        <p className="mt-3 max-w-xl text-base leading-7 text-[#617873]">Upload a lab report and get a concise explanation of the values, what to discuss next, and when to seek professional review.</p>
        <div className="mt-6 flex flex-wrap gap-3 text-sm text-[#526663]"><span className="inline-flex items-center gap-2"><FileText size={17} className="text-[#008574]" /> PDF or image</span><span className="inline-flex items-center gap-2"><ShieldCheck size={17} className="text-[#008574]" /> Privacy-first guidance</span></div>
      </div>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#8ac9bc] bg-white/80 px-6 py-8 text-center transition hover:bg-white"><UploadCloud size={34} className="text-[#008574]" /><span className="mt-3 font-semibold text-[#153d38]">Choose your report</span><span className="mt-1 text-xs text-[#778b87]">PDF, JPG, PNG or WEBP · max 10 MB</span><input className="sr-only" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />{file && <span className="mt-3 max-w-full truncate rounded-full bg-[#e8f7f2] px-3 py-1 text-xs font-medium text-[#007c69]">{file.name}</span>}</label>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e5efec] px-7 py-5 md:px-10"><span className="text-sm text-[#778b87]">{status || "General information only—not a diagnosis."}</span><button type="button" onClick={evaluate} disabled={!file || !!status} className="rounded-full bg-[#007f6d] px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-[#006a5b] disabled:cursor-not-allowed disabled:opacity-45">{status || "Evaluate report"}</button></div>
    {reply && <div className="border-t border-[#e5efec] bg-[#fbfefd] px-7 py-6 md:px-10"><h3 className="font-semibold text-[#153d38]">Your report summary</h3><pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-7 text-[#35534d]">{reply}</pre><p className="mt-4 text-xs text-[#778b87]">Confirm abnormal or concerning results with a qualified clinician.</p></div>}
  </section>;
}
