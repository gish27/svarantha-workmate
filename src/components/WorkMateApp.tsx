"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  ListTodo,
  Sparkles,
} from "lucide-react";
import { Dashboard, type DashboardCounts } from "@/components/Dashboard";
import { VoiceAssistant } from "@/components/VoiceAssistant";
import type { HealthDTO } from "@/components/types";

export function WorkMateApp() {
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [health, setHealth] = useState<HealthDTO | null>(null);
  const [counts, setCounts] = useState<DashboardCounts>({
    pendingTasks: 0,
    scheduledReminders: 0,
    completedTasks: 0,
  });

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HealthDTO | null) => {
        if (active && data) setHealth(data);
      })
      .catch(() => {
        // Leave health null on transient failure.
      });
    return () => {
      active = false;
    };
  }, [refreshNonce]);

  const handleCountsChange = useCallback((next: DashboardCounts) => {
    setCounts(next);
  }, []);

  const showSetupWarning =
    health &&
    (!health.services.sarvam.configured || !health.services.database.connected);

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 flex flex-col gap-5">
      {/* Minimal Modern Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-brand to-slate-700 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-ink">
              SVARANTHA WorkMate
            </h1>
            <p className="text-xs text-ink-muted">
              ಕನ್ನಡ-ಮೊದಲ AI ಉತ್ಪಾದಕತೆ ಸಹಾಯಕ · Shivaantha Technologies
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <StatusPill
            ok={Boolean(health?.services.sarvam.configured)}
            label="Sarvam AI"
          />
          <StatusPill
            ok={Boolean(health?.services.database.connected)}
            label="PostgreSQL"
          />
          <span className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface/90 px-2.5 py-1 text-ink-muted">
            <Clock className="h-3 w-3" />
            {health?.timezone ?? "Asia/Kolkata"}
          </span>
        </div>
      </header>

      {/* Compact Metrics Strip */}
      <section className="grid grid-cols-3 gap-3">
        <StatCard
          icon={<ListTodo className="h-4 w-4 text-accent" />}
          label="ಬಾಕಿ ಕಾರ್ಯಗಳು"
          value={counts.pendingTasks}
          tint="bg-accent-soft"
        />
        <StatCard
          icon={<Bell className="h-4 w-4 text-live" />}
          label="ಜ್ಞಾಪನೆಗಳು"
          value={counts.scheduledReminders}
          tint="bg-live-soft"
        />
        <StatCard
          icon={<CheckCircle2 className="h-4 w-4 text-ok" />}
          label="ಪೂರ್ಣಗೊಂಡವು"
          value={counts.completedTasks}
          tint="bg-ok-soft"
        />
      </section>

      {/* Honest Setup Notice */}
      {showSetupWarning && (
        <div className="rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3 text-xs sm:text-sm text-warn flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div className="leading-relaxed">
            <p className="font-semibold">
              ಸಂಪೂರ್ಣ ಕಾರ್ಯಾಚರಣೆಗೆ `.env.local` ಸೆಟಪ್ ಅಗತ್ಯವಿದೆ:
            </p>
            <p className="mt-0.5">
              {!health.services.sarvam.configured &&
                "• SARVAM_API_KEY ಸೆಟ್ ಆಗಿಲ್ಲ (Saaras v4, Sarvam 105B, Bulbul v4 Flash). "}
              {!health.services.database.connected &&
                "• PostgreSQL ಸಂಪರ್ಕ ಲಭ್ಯವಿಲ್ಲ — DATABASE_URL ಸೆಟ್ ಮಾಡಿ `npx prisma db push` ರನ್ ಮಾಡಿ."}
            </p>
          </div>
        </div>
      )}

      {/* Balanced 2-column Workspace */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6">
          <VoiceAssistant onDataChanged={() => setRefreshNonce((n) => n + 1)} />
        </div>
        <div className="lg:col-span-6">
          <Dashboard
            refreshNonce={refreshNonce}
            onCountsChange={handleCountsChange}
          />
        </div>
      </main>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  tint,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  tint: string;
}) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-surface/90 backdrop-blur-sm px-3.5 py-3 flex items-center gap-3 shadow-[0_2px_10px_-6px_rgba(20,21,26,0.1)]">
      <div
        className={`h-9 w-9 rounded-xl ${tint} flex items-center justify-center shrink-0`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-lg font-bold leading-none text-ink">{value}</p>
        <p className="text-[11px] text-ink-muted truncate mt-1">{label}</p>
      </div>
    </div>
  );
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium border ${
        ok
          ? "bg-ok-soft text-ok border-ok/20"
          : "bg-surface/90 text-ink-muted border-border-subtle"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-ok" : "bg-ink-muted/40"}`}
      />
      {label}
    </span>
  );
}
