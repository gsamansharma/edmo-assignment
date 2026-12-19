"use client";

import { X, History } from "lucide-react";
import type { AuditLogDTO } from "@/components/types";

interface AuditDrawerProps {
  open: boolean;
  onClose: () => void;
  logs: AuditLogDTO[];
}

export function AuditDrawer({ open, onClose, logs }: AuditDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#0f2544]" />
            <h2 className="text-sm font-bold text-slate-900">
              Campaign Audit Trail
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {logs.length === 0 ? (
            <p className="text-sm text-slate-500">No audit events recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-[#0f2544]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0f2544]">
                      {log.action}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="mt-1.5 text-slate-700">
                    <strong>{log.actorEmail}</strong> ({log.actorRole})
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {log.entityType} • {log.entityId}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
