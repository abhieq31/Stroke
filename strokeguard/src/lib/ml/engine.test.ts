import { describe, expect, it } from "vitest";
import { CONDITIONS } from "./conditions";
import { predict, relationToAverage } from "./engine";
import { validateInput } from "./schema";

const stroke = CONDITIONS.stroke;

describe("stroke estimator", () => {
  it("matches the probability written by the Python factory", () => {
    const ref = stroke.metrics.reference_check;
    expect(ref).toBeDefined();
    const result = predict(stroke.model, stroke.fields, ref!.input);
    expect(result.probability).toBeGreaterThan(0);
    expect(result.probability).toBeLessThan(1);
    expect(result.probability).toBeCloseTo(ref!.probability, 6);
  });

  it("uses the same row as the Try an example button", () => {
    const ref = stroke.metrics.reference_check!;
    const fromExample = predict(stroke.model, stroke.fields, stroke.example);
    expect(fromExample.probability).toBeCloseTo(ref.probability, 6);
  });

  it("moves in the expected direction for age and hypertension", () => {
    const younger = predict(stroke.model, stroke.fields, { ...stroke.example, age: "40" });
    const older = predict(stroke.model, stroke.fields, { ...stroke.example, age: "80" });
    expect(older.probability).toBeGreaterThan(younger.probability);

    const without = predict(stroke.model, stroke.fields, {
      ...stroke.example,
      hypertension: "0",
    });
    const withHypertension = predict(stroke.model, stroke.fields, {
      ...stroke.example,
      hypertension: "1",
    });
    expect(withHypertension.probability).toBeGreaterThan(without.probability);
  });

  it("keeps a positive calibration slope so explanation arrows match the probability", () => {
    expect(stroke.model.calibration.A).toBeGreaterThan(0);
  });

  it("keeps the feature audit honest", () => {
    const uni = stroke.metrics.univariate_cv_roc_auc;
    const sets = stroke.metrics.feature_set_cv_roc_auc;
    expect(uni).toBeDefined();
    expect(sets?.with_audited_columns).toBeDefined();
    expect(uni!.gender).toBeLessThan(0.5);
    expect(uni!.age).toBeGreaterThan(uni!.avg_glucose_level);
    expect(sets!.used).toBeGreaterThanOrEqual(sets!.with_audited_columns!);
    expect(stroke.metrics.n_inputs).toBe(6);
  });

  it("rejects a blank form and accepts the example", () => {
    expect(validateInput(stroke.fields, {}).ok).toBe(false);
    const parsed = validateInput(stroke.fields, stroke.example);
    expect(parsed.ok).toBe(true);
    expect(parsed.values.age).toBe(67);
    expect(parsed.values.smoking_status).toBe("formerly smoked");
  });
});

describe("relation to the file average", () => {
  it("does not call a below-baseline moderate diabetes score above average", () => {
    const model = CONDITIONS.diabetes.model;
    const probability = 0.34;
    expect(model.risk_bands.moderate).toBeLessThan(model.population_risk);
    expect(probability).toBeGreaterThanOrEqual(model.risk_bands.moderate);
    expect(probability).toBeLessThan(model.population_risk);
    expect(relationToAverage(probability / model.population_risk)).toBe("Close to average");
  });

  it("calls the stroke example above average", () => {
    const result = predict(stroke.model, stroke.fields, stroke.example);
    expect(relationToAverage(result.timesAverage)).toBe("Above average");
  });
});

describe("shipped models", () => {
  it("matches each Python reference row", () => {
    for (const condition of Object.values(CONDITIONS)) {
      const ref = condition.metrics.reference_check;
      expect(ref, condition.id).toBeDefined();
      const result = predict(condition.model, condition.fields, ref!.input);
      expect(result.probability).toBeCloseTo(ref!.probability, 6);
    }
  });
});
