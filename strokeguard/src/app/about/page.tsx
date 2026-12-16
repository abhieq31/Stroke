import type { Metadata } from "next";
import Link from "next/link";
import { BookText, ExternalLink, FlaskConical, Scale } from "lucide-react";
import { CONDITION_LIST, CONDITIONS } from "@/lib/ml/conditions";

export const metadata: Metadata = {
  title: "The Science — StrokeGuard AI",
  description:
    "Methodology, model performance, explainability approach, and the published research behind StrokeGuard AI.",
};

const metrics = CONDITIONS.stroke.metrics;
const strokeClass = metrics.classification_report["1"];
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-14 sm:py-20">
      <h1 className="font-display text-4xl font-medium tracking-tight text-slate-900 sm:text-5xl">
        The science behind StrokeGuard
      </h1>
      <p className="mt-4 text-lg leading-relaxed text-slate-600">
        StrokeGuard is built on a transparent, reproducible machine-learning pipeline.
        This page explains how the model works, how well it performs, and how every
        prediction is made interpretable.
      </p>

      {/* Published research */}
      <section className="mt-12">
        <SectionHeading icon={<BookText className="h-5 w-5" />}>
          Published research
        </SectionHeading>
        <div className="mt-4 rounded-2xl border border-brand-200 bg-brand-50/50 p-6">
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">
            IEEE · ICONAT 2023
          </p>
          <h3 className="mt-2 text-lg font-semibold text-slate-900">
            Machine Learning Approach for Estimation and Novel Design of Stroke Disease
            Predictions using Numerical and Categorical Features
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            S. K. Satapathy, A. Patel, P. Yadav, Y. Thacker, D. Vaniya, and D. Parmar.
            <em>
              {" "}
              2023 International Conference for Advancement in Technology (ICONAT)
            </em>
            , IEEE, 2023.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            The dataset and the question come from this paper. The authors report accuracy
            (about 94.5% for random forest, logistic regression, and SVM). The notebook in{" "}
            <code className="rounded bg-white/80 px-1">BRAIN STROKE MODEL/</code> prints that
            same figure. The model on this site is a later six-input logistic regression. It
            reports ROC-AUC, because on this file a constant “no stroke” answer is already
            about {metrics.majority_class_test_accuracy ? pct(metrics.majority_class_test_accuracy) : "95%"}{" "}
            accurate.
          </p>
          <a
            href="https://doi.org/10.1109/ICONAT57137.2023.10080722"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
          >
            Read on IEEE Xplore (DOI: 10.1109/ICONAT57137.2023.10080722)
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>

      {/* Methodology */}
      <section className="mt-12">
        <SectionHeading icon={<FlaskConical className="h-5 w-5" />}>
          How the model is built
        </SectionHeading>
        <div className="mt-4 space-y-4 text-sm leading-relaxed text-slate-600">
          <p>
            <strong className="text-slate-800">Data &amp; cleaning.</strong> The model is
            trained on the public{" "}
            <a
              href="https://www.kaggle.com/fedesoriano/stroke-prediction-dataset"
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-700 hover:underline"
            >
              Stroke Prediction Dataset
            </a>
            . Missing BMI values are filled with the median. The reported test scores use
            the median from the training split only; the shipped model is then refit on
            every row. The &ldquo;Unknown&rdquo; smoking category is kept as its own answer.
          </p>
          <p>
            <strong className="text-slate-800">Which inputs are in the form.</strong>{" "}
            <FeatureAudit />
          </p>
          <p>
            <strong className="text-slate-800">Encoding &amp; pipeline.</strong> Numeric
            features are standardized and smoking status is one-hot encoded inside a
            single scikit-learn <code className="rounded bg-slate-100 px-1">Pipeline</code>
            , so the exact same transformation is applied at training and inference — no
            drift.
          </p>
          <p>
            <strong className="text-slate-800">Model selection &amp; tuning.</strong>{" "}
            Logistic Regression, Random Forest, and Histogram Gradient Boosting are
            compared with 5-fold cross-validation on ROC-AUC, with{" "}
            <em>balanced class weights</em> for the rare-event problem. On this dataset
            all three land within ~0.01 AUC of each other, so the transparent{" "}
            <strong>Logistic Regression</strong> is chosen and grid-tuned
            (C&nbsp;=&nbsp;{(metrics.best_params as { C: number }).C}).
          </p>
          <p>
            <strong className="text-slate-800">Probability calibration.</strong> Balanced
            training inflates raw scores, so the model is{" "}
            <em>Platt-calibrated</em>: predicted probabilities are mapped to true stroke
            prevalence. The result is honest numbers — an average person reads ≈
            {pct(metrics.population_risk)}, matching the real base rate — plus an
            intuitive &ldquo;N× the average person&apos;s risk&rdquo; readout.
          </p>
          <p>
            <strong className="text-slate-800">Native, verified inference.</strong> The
            trained model is exported to JSON and re-implemented in TypeScript so it runs
            directly in the app with no Python service. The port is verified to match
            scikit-learn&apos;s output to within 1e-6.
          </p>
        </div>
      </section>

      {/* One engine, every condition */}
      <section className="mt-12">
        <SectionHeading icon={<FlaskConical className="h-5 w-5" />}>
          One engine, every condition
        </SectionHeading>
        <p className="mt-4 text-sm leading-relaxed text-slate-700">
          Stroke is the model this repo is for. Diabetes is a second file run through the
          same training code, with the limitation printed on that tab. Held-out ROC-AUC:
        </p>
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50/50 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-2.5 font-semibold">Condition</th>
                <th className="px-5 py-2.5 font-semibold">Inputs</th>
                <th className="px-5 py-2.5 text-right font-semibold">ROC-AUC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {CONDITION_LIST.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3 font-medium text-slate-800">{c.name}</td>
                  <td className="px-5 py-3 text-slate-600">{c.metrics.n_inputs}</td>
                  <td className="px-5 py-3 text-right font-semibold text-slate-900">
                    {c.metrics.test_roc_auc.toFixed(3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Performance */}
      <section className="mt-12">
        <SectionHeading icon={<Scale className="h-5 w-5" />}>
          Performance (stroke)
        </SectionHeading>
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              <Row label="Best model">
                <span className="capitalize">{metrics.best_model.replace("_", " ")}</span>
              </Row>
              <Row label="ROC-AUC (held-out test)">{metrics.test_roc_auc.toFixed(3)}</Row>
              <Row label="PR-AUC (held-out test)">{metrics.test_pr_auc.toFixed(3)}</Row>
              {metrics.majority_class_test_accuracy !== undefined && (
                <Row label="Accuracy of always saying “no stroke”">
                  {pct(metrics.majority_class_test_accuracy)}
                </Row>
              )}
              <Row label="Sensitivity / recall (screening point)">
                {pct(strokeClass.recall)}
              </Row>
              <Row label="Precision (screening point)">{pct(strokeClass.precision)}</Row>
              <Row label="Stroke prevalence in data">{pct(metrics.positive_rate)}</Row>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          ROC-AUC and PR-AUC do not use a threshold. Recall and precision are at a Youden
          cut chosen on the training cross-validation scores, then applied to the held-out
          test set, so that operating point is a little optimistic. At this cut the model
          flags many people who did not have a stroke in the file: precision is about{" "}
          {pct(strokeClass.precision)} while recall is about {pct(strokeClass.recall)}.
        </p>

        <div className="mt-5 rounded-2xl bg-amber-50 p-5 text-sm leading-relaxed text-amber-900">
          <strong>Why we don&apos;t lead with &ldquo;accuracy.&rdquo;</strong> Only{" "}
          {pct(metrics.positive_rate)} of records are positive stroke cases. A model that
          always predicts &ldquo;no stroke&rdquo; would score about{" "}
          {pct(1 - (metrics.positive_rate as number))} accuracy while catching{" "}
          <em>zero</em> real cases. That is why StrokeGuard is tuned for ROC-AUC and
          recall instead — to actually identify at-risk people, not to chase a
          misleading headline number.
        </div>
      </section>

      {/* Explainability */}
      <section className="mt-12">
        <SectionHeading icon={<BookText className="h-5 w-5" />}>
          How explanations work
        </SectionHeading>
        <div className="mt-4 space-y-4 text-sm leading-relaxed text-slate-600">
          <p>
            For a linear model, each feature&apos;s push on the log-odds is exactly{" "}
            <code className="rounded bg-slate-100 px-1">
              coefficient × (your value − average value)
            </code>
            . Summed together with the baseline, these reproduce the model&apos;s output
            precisely — so the breakdown you see is the <em>actual</em> reasoning, not a
            post-hoc approximation. This is the closed-form Shapley decomposition for a
            linear model.
          </p>
          <p>
            On the result screen, green bars are factors lowering your risk and red bars
            are factors raising it, sized by how much they moved the score relative to an
            average person.
          </p>
        </div>
        <div className="mt-6">
          <Link
            href="/predict"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
          >
            Try the risk check
          </Link>
        </div>
      </section>
    </div>
  );
}

function FeatureAudit() {
  const uni = metrics.univariate_cv_roc_auc;
  const sets = metrics.feature_set_cv_roc_auc;
  if (!uni || !sets?.with_audited_columns) {
    return (
      <>
        The form keeps age, hypertension, heart disease, average glucose, BMI, and
        smoking status. Gender, marital status, work type, and residence type stay in
        the training file and out of the questions.
      </>
    );
  }
  const six = sets.used;
  const ten = sets.with_audited_columns;
  return (
    <>
      On the training split, logistic regression scores {six.toFixed(3)} cross-validated
      ROC-AUC with the six questions and {ten.toFixed(3)} when gender, marital status,
      work type, and residence type are added back. The shorter form is not a downgrade.
      Age alone scores {uni.age.toFixed(3)}. Gender alone scores {uni.gender.toFixed(3)}
      {uni.gender < 0.5 ? ", below chance" : ""}. Those figures are in{" "}
      <code className="rounded bg-slate-100 px-1">stroke.metrics.json</code>, written by{" "}
      <code className="rounded bg-slate-100 px-1">stroke-risk-app/model/build.py</code>.
    </>
  );
}

function SectionHeading({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <h2 className="flex items-center gap-2.5 text-xl font-bold text-slate-900">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
        {icon}
      </span>
      {children}
    </h2>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <tr>
      <td className="bg-slate-50/50 px-5 py-3 font-medium text-slate-600">{label}</td>
      <td className="px-5 py-3 text-right font-semibold text-slate-900">{children}</td>
    </tr>
  );
}
