"use client";

import { useState } from "react";
import { Sparkles, ArrowRight } from "lucide-react";

interface Step1BriefProps {
  onCreateCampaign: (brief: {
    eventType: string;
    program: string;
    title: string;
    eventDateTime: string;
    audience: string;
    registrationGoal: number;
    paidBudget: number;
  }) => Promise<void>;
  loading: boolean;
}

export function Step1Brief({ onCreateCampaign, loading }: Step1BriefProps) {
  const [eventType, setEventType] = useState("Webinar");
  const [program, setProgram] = useState("");
  const [title, setTitle] = useState("");
  const [eventDateTime, setEventDateTime] = useState("2027-01-14T18:00");
  const [audience, setAudience] = useState("");
  const [registrationGoal, setRegistrationGoal] = useState(120);
  const [paidBudget, setPaidBudget] = useState(4000);
  const [error, setError] = useState<string | null>(null);

  function loadSampleBrief() {
    setEventType("Webinar");
    setProgram("Online MBA");
    setTitle("Online MBA Virtual Info Session");
    setEventDateTime("2027-01-14T18:00");
    setAudience("Working professionals & mid-career managers");
    setRegistrationGoal(120);
    setPaidBudget(4000);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await onCreateCampaign({
        eventType,
        program,
        title,
        eventDateTime: new Date(eventDateTime).toISOString(),
        audience,
        registrationGoal: Number(registrationGoal),
        paidBudget: Number(paidBudget),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create brief.");
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Step 1: Admissions Event Brief
          </h2>
          <p className="text-sm text-slate-500">
            Define your Connected University event goals and paid budget to
            generate channel CPR recommendations.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSampleBrief}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#a435d6]/30 bg-[#f4e9fb] px-3 py-2 text-xs font-semibold text-[#5b2b74] hover:bg-[#a435d6]/15"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#a435d6]" />
          Load Sample Brief
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Event Type
          </label>
          <select
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f2544] focus:outline-none"
          >
            <option value="Webinar">Webinar</option>
            <option value="Info Session">Info Session</option>
            <option value="Open House">Open House</option>
            <option value="Campus Tour">Campus Tour</option>
            <option value="Workshop">Workshop</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Academic Program
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Online MBA, MS Data Science, BS Nursing"
            value={program}
            onChange={(e) => setProgram(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f2544] focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Campaign / Event Title
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Online MBA Virtual Info Session"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f2544] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Event Date & Time
          </label>
          <input
            type="datetime-local"
            required
            value={eventDateTime}
            onChange={(e) => setEventDateTime(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f2544] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Target Audience
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Working professionals & mid-career managers"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f2544] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Registration Goal
          </label>
          <input
            type="number"
            min={1}
            required
            value={registrationGoal}
            onChange={(e) => setRegistrationGoal(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f2544] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Paid Ad Budget (USD)
          </label>
          <input
            type="number"
            min={0}
            step={50}
            required
            value={paidBudget}
            onChange={(e) => setPaidBudget(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f2544] focus:outline-none"
          />
        </div>

        <div className="mt-2 flex justify-end sm:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#5b2b74] to-[#7d1fa8] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:from-[#4b2360] hover:to-[#6a1990] disabled:opacity-60"
          >
            {loading ? "Generating Channel Plan..." : "Create Brief & Recommend Channels"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
