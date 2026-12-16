"use client";

import { useState } from "react";
import { Activity, Droplet } from "lucide-react";
import type { ConditionMeta } from "@/lib/ml/conditions";
import { PredictionForm } from "./prediction-form";

const ICONS: Record<string, React.ReactNode> = {
  stroke: <Activity className="h-4 w-4" />,
  diabetes: <Droplet className="h-4 w-4" />,
};

export function PredictPanel({
  conditions,
  authEnabled,
  signedIn,
}: {
  conditions: ConditionMeta[];
  authEnabled: boolean;
  signedIn: boolean;
}) {
  const [activeId, setActiveId] = useState(conditions[0]?.id);
  const active = conditions.find((c) => c.id === activeId) ?? conditions[0];

  return (
    <div>
      {/* Condition selector */}
      <div
        role="tablist"
        aria-label="Dataset"
        className="mb-4 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
      >
        {conditions.map((c) => {
          const on = c.id === active.id;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              id={`tab-${c.id}`}
              aria-selected={on}
              aria-controls="risk-form"
              onClick={() => setActiveId(c.id)}
              className={`flex min-h-11 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                on
                  ? "bg-brand-700 text-white shadow-sm"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              {ICONS[c.id]}
              {c.short}
            </button>
          );
        })}
      </div>

      <p className={`text-sm text-slate-600 ${active.caveat ? "mb-3" : "mb-6"}`}>{active.tagline}</p>
      {active.caveat && (
        <p className="mb-6 max-w-3xl rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950">
          {active.caveat} Held-out ROC-AUC {active.testRocAuc.toFixed(3)} on {active.nRows} rows.
        </p>
      )}

      {/* Remount on switch so state + result reset cleanly */}
      <PredictionForm
        key={active.id}
        condition={active}
        authEnabled={authEnabled}
        signedIn={signedIn}
      />
    </div>
  );
}
