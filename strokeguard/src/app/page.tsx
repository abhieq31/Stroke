import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CONDITIONS } from "@/lib/ml/conditions";

const stroke = CONDITIONS.stroke.metrics;
const rocAuc = stroke.test_roc_auc.toFixed(3);
const prevalence = (stroke.positive_rate * 100).toFixed(1);
const majority = stroke.majority_class_test_accuracy
  ? (stroke.majority_class_test_accuracy * 100).toFixed(1)
  : null;

export default function Home() {
  return (
    <>
      <section className="hero-glow text-white">
        <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:py-28">
          <p className="text-sm font-medium tracking-wide text-brand-100">StrokeGuard</p>
          <h1 className="mt-4 font-display text-4xl font-medium leading-[1.1] tracking-tight sm:text-6xl">
            Six questions. A calibrated stroke risk, and the reason for each step.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-200">
            The estimate runs in the browser. Held-out ROC-AUC on the public dataset is{" "}
            <strong className="font-semibold text-white">{rocAuc}</strong>.
            {majority
              ? ` Always answering “no stroke” already scores ${majority}% accuracy on the same test split, so accuracy is not the number on the screen.`
              : null}
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/predict"
              className="group flex min-h-11 items-center gap-2 rounded-xl bg-brand-400 px-7 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-black/20 transition hover:bg-brand-300"
            >
              Check a profile
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <Link
              href="/about"
              className="flex min-h-11 items-center rounded-xl border border-white/20 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              How the number is made
            </Link>
          </div>

          <dl className="mx-auto mt-14 grid max-w-lg grid-cols-3 gap-4 border-t border-white/15 pt-8">
            <Stat value={rocAuc} label="Held-out ROC-AUC" />
            <Stat value="6" label="Questions" />
            <Stat value={`${prevalence}%`} label="Stroke rows in the file" />
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-14 sm:py-16">
        <h2 className="font-display text-3xl font-medium tracking-tight text-slate-900">
          What you are looking at
        </h2>
        <div className="mt-4 space-y-4 text-base leading-relaxed text-slate-700">
          <p>
            A logistic regression, tuned and Platt-calibrated, exported to JSON and run in
            TypeScript. Age, hypertension, heart disease, average glucose, BMI, and smoking
            status. Each factor’s push on the score is coefficient times how far that answer
            sits from the dataset mean.
          </p>
          <p>
            The ICONAT 2023 paper studied this kind of questionnaire and reported accuracy.
            Abhi Patel is one of the six authors. This repo does not repeat that accuracy as
            the result, because the stroke rows are rare.
          </p>
          <p className="text-slate-800">
            Not a medical device. If you think you are having a stroke, call emergency services.
          </p>
        </div>
      </section>
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dt className="text-2xl font-semibold tabular-nums text-white sm:text-3xl">{value}</dt>
      <dd className="mt-1 text-xs leading-snug text-slate-300">{label}</dd>
    </div>
  );
}
