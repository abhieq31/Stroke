"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, CheckCircle2, Wand2, RotateCcw } from "lucide-react";
import type { FieldSpec } from "@/lib/ml/schema";
import { validateInput } from "@/lib/ml/schema";
import { formatPercent, predict, type PredictionResult } from "@/lib/ml/engine";
import { CONDITIONS, type ConditionMeta } from "@/lib/ml/conditions";
import { RangeField, SelectField, BinaryToggle } from "./field-controls";
import { RiskGauge } from "./risk-gauge";
import { Explanation } from "./explanation";

type Values = Record<string, string>;

const BAND_STYLES: Record<string, { chip: string; label: string }> = {
  Lower: { chip: "bg-emerald-50 text-emerald-800", label: "At or below average" },
  Moderate: { chip: "bg-amber-50 text-amber-800", label: "Above average" },
  Higher: { chip: "bg-rose-50 text-rose-800", label: "Higher" },
};

function initialValues(fields: FieldSpec[]): Values {
  const v: Values = {};
  for (const f of fields) {
    v[f.key] = f.type === "number" ? String(f.sliderDefault ?? f.min ?? 0) : "";
  }
  return v;
}

function timesLabel(n: number): string {
  if (n >= 10) return `${Math.round(n)}×`;
  if (n < 0.1) return "<0.1×";
  return `${n.toFixed(1)}×`;
}

function summarize(result: PredictionResult): string {
  const top = result.factors.filter((f) => f.direction === "increases").slice(0, 2);
  const names = top.map((f) => f.label.toLowerCase());
  const driver =
    names.length === 2 ? `${names[0]} and ${names[1]}` : names[0] ?? "the mix of answers";
  const ratio = timesLabel(result.timesAverage);
  if (result.timesAverage < 0.85) {
    return `Below the average person in this training file — about ${ratio} their risk.`;
  }
  if (result.riskBand === "Higher") {
    return `In the higher band on this screen, about ${ratio} the average person, moved most by ${driver}.`;
  }
  if (result.timesAverage < 1.15) {
    return `Close to the average person in this training file — about ${ratio} their risk.`;
  }
  return `Above the average person in this training file — about ${ratio}, moved most by ${driver}.`;
}

export function PredictionForm({
  condition,
  authEnabled,
  signedIn,
}: {
  condition: ConditionMeta;
  authEnabled: boolean;
  signedIn: boolean;
}) {
  const { fields, example } = condition;
  const [values, setValues] = useState<Values>(() => initialValues(fields));
  const [attempted, setAttempted] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const parsed = validateInput(fields, values);
  const prediction = parsed.ok
    ? predict(CONDITIONS[condition.id].model, fields, parsed.values)
    : null;
  const missing = fields.filter((f) => values[f.key] === "").map((f) => f.label);

  function edit(key: string, v: string) {
    setValues((prev) => ({ ...prev, [key]: v }));
    setSavedId(null);
    setSaveError(null);
  }

  function reset() {
    setValues(initialValues(fields));
    setAttempted(false);
    setSavedId(null);
    setSaveError(null);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAttempted(true);
    setSaveError(null);
    if (!parsed.ok || !prediction) return;

    if (signedIn) {
      setLoading(true);
      try {
        const res = await fetch("/api/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ condition: condition.id, ...values }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSaveError(data.errors?.[0] ?? "Could not save this check.");
        } else {
          setSavedId(data.savedId ?? null);
          if (!data.savedId) setSaveError("Could not save this check.");
        }
      } catch {
        setSaveError("Could not reach the server. The estimate above is still yours — it was computed in the browser.");
      } finally {
        setLoading(false);
      }
    }

    document.getElementById("result")?.focus();
  }

  const band = prediction ? BAND_STYLES[prediction.riskBand] : null;

  return (
    <div className="grid gap-8 lg:grid-cols-5">
      <form
        id="risk-form"
        onSubmit={onSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-3"
      >
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">Computed in the browser. No account required.</p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              type="button"
              onClick={() => {
                setValues({ ...example });
                setAttempted(false);
                setSavedId(null);
                setSaveError(null);
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Wand2 className="h-3.5 w-3.5" /> Try an example
            </button>
          </div>
        </div>

        <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
          {fields.map((field) => {
            const isWide = field.type === "number";
            return (
              <div key={field.key} className={isWide ? "sm:col-span-2" : ""}>
                {field.type === "number" && (
                  <RangeField field={field} value={values[field.key]} onChange={(v) => edit(field.key, v)} />
                )}
                {field.type === "binary" && (
                  <BinaryToggle field={field} value={values[field.key]} onChange={(v) => edit(field.key, v)} />
                )}
                {field.type === "select" && (
                  <SelectField field={field} value={values[field.key]} onChange={(v) => edit(field.key, v)} />
                )}
              </div>
            );
          })}
        </div>

        {attempted && !parsed.ok && (
          <div role="alert" className="mt-6 flex gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden />
            <ul className="space-y-0.5">
              {parsed.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || Boolean(savedId)}
          className="mt-7 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-600 disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Saving…
            </>
          ) : savedId ? (
            "Saved"
          ) : !parsed.ok ? (
            "Check my answers"
          ) : signedIn ? (
            "Save this check"
          ) : (
            "Show the result"
          )}
        </button>
      </form>

      <div className="lg:col-span-2" id="result" tabIndex={-1}>
        {prediction && band ? (
          <div className="animate-fade-up space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col items-center gap-5 sm:flex-row">
                <RiskGauge probability={prediction.probability} band={prediction.riskBand} />
                <div>
                  <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${band.chip}`}>
                    {band.label}
                  </span>
                  <p className="mt-2 text-2xl font-extrabold leading-tight text-slate-900">
                    {timesLabel(prediction.timesAverage)}{" "}
                    <span className="text-base font-semibold text-slate-600">
                      the average person in this file
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Absolute risk {formatPercent(prediction.probability)}% · average person{" "}
                    {formatPercent(prediction.baseProbability)}%
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-700" aria-live="polite">
                    {summarize(prediction)}
                  </p>
                </div>
              </div>

              <p className="mt-4 border-t border-slate-100 pt-3 text-sm leading-relaxed text-slate-600">
                Not a diagnosis. This is a research demo. If you think you are having a stroke, call emergency services.
              </p>

              {authEnabled && (
                <div className="mt-3 text-sm">
                  {savedId ? (
                    <span className="flex items-center gap-1.5 text-emerald-800">
                      <CheckCircle2 className="h-4 w-4" aria-hidden /> Saved to your history
                    </span>
                  ) : saveError ? (
                    <span role="alert" className="text-rose-800">{saveError}</span>
                  ) : signedIn ? (
                    <span className="text-slate-600">Sign-in is active. Save stores this check on your account.</span>
                  ) : (
                    <span className="text-slate-600">
                      <Link href="/login" className="font-medium text-brand-800 underline">
                        Sign in
                      </Link>{" "}
                      if you want this saved. The estimate itself never leaves the page.
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <Explanation factors={prediction.factors} baseProbability={prediction.baseProbability} />
            </div>
          </div>
        ) : (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              The risk appears here once every question has an answer, then follows the sliders.
            </p>
            {missing.length > 0 && (
              <p className="mt-2 text-sm text-slate-600">Still needed: {missing.join(", ")}.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
