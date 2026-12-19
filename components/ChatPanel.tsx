"use client";

import { useState } from "react";
import { Bot, Check, ChevronDown, ChevronUp, Send, X } from "lucide-react";
import type { ParsedChatAction } from "@/app/api/chat/route";

interface ChatPanelProps {
  hasActiveCampaign: boolean;
  onExecuteAction: (action: ParsedChatAction) => Promise<void>;
}

const EXAMPLE_PROMPTS = [
  "Plan a webinar for the Online MBA with $4,000 and 120 registrations",
  "Approve the plan",
  "Generate drafts",
  "Launch campaign",
];

export function ChatPanel({
  hasActiveCampaign,
  onExecuteAction,
}: ChatPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [pendingAction, setPendingAction] = useState<ParsedChatAction | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleParse(promptText: string) {
    if (!promptText.trim()) return;
    setExpanded(true);
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: promptText }),
      });
      const data = (await res.json()) as {
        action?: ParsedChatAction;
        error?: string;
      };
      if (!res.ok || !data.action) {
        setFeedback(data.error ?? "Could not parse command.");
      } else {
        setPendingAction(data.action);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    if (!pendingAction) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onExecuteAction(pendingAction);
      setFeedback(`Done: ${pendingAction.summary}`);
      setPendingAction(null);
      setInput("");
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Action could not be completed."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-[#ececf2] bg-white px-4 py-2.5 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex flex-1 items-center gap-2 text-left"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#f4e9fb] text-[#7d1fa8]">
            <Bot className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-semibold text-[#1c1c2b]">
            Campaign Copilot
          </span>
          <span className="hidden text-xs text-[#63657e] sm:inline">
            — Ask in plain language (confirm before execute)
          </span>
        </button>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#5b2b74] hover:bg-[#f4e9fb]"
        >
          {expanded ? (
            <>
              Hide <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Open <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 border-t border-[#ececf2] pt-3">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {EXAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setInput(p);
                  void handleParse(p);
                }}
                className="rounded-full border border-[#ececf2] bg-[#f7f7fb] px-2.5 py-1 text-[11px] text-[#63657e] hover:border-[#a435d6]/40 hover:bg-[#f4e9fb] hover:text-[#5b2b74]"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleParse(input);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='e.g., "Plan a webinar for the Online MBA with $4,000"'
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-[#7d1fa8] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#5b2b74] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7d1fa8] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Parse
            </button>
          </form>

          {pendingAction && (
            <div className="mt-3 rounded-lg border border-[#a435d6]/30 bg-[#f4e9fb]/70 p-3">
              <p className="text-xs font-bold text-[#331842]">
                Confirm Action: {pendingAction.intent}
              </p>
              <p className="mt-1 text-xs text-[#5b2b74]">
                {pendingAction.summary}
              </p>
              {pendingAction.intent !== "CREATE_BRIEF" &&
                !hasActiveCampaign && (
                  <p className="mt-1 text-[11px] text-amber-700">
                    Select or create a campaign first before running this
                    action.
                  </p>
                )}
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  disabled={
                    busy ||
                    (pendingAction.intent !== "CREATE_BRIEF" &&
                      !hasActiveCampaign)
                  }
                  onClick={handleConfirm}
                  className="inline-flex items-center gap-1 rounded-md bg-[#a435d6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7d1fa8] disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
              </div>
            </div>
          )}

          {feedback && (
            <p className="mt-2 text-xs font-medium text-[#63657e]">
              {feedback}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
