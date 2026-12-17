"""
Config-driven model factory. For each condition in conditions.py it:
  trains + tunes Logistic Regression, Platt-calibrates it, evaluates,
  saves the pipeline, and exports a portable JSON the web app runs natively
  in TypeScript — self-checked against scikit-learn to < 1e-6.

Reported test metrics impute medians from the training split only. The
shipped model is then refit on every row.

Run:  python model/build.py            # all conditions
      python model/build.py stroke     # one condition
"""
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    classification_report,
    confusion_matrix,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import (
    GridSearchCV,
    StratifiedKFold,
    cross_val_predict,
    cross_val_score,
    train_test_split,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from conditions import CONDITIONS

BASE = Path(__file__).resolve().parent.parent
DATA = BASE / "data"
MODEL = BASE / "model"


def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-z))


def load(cfg):
    df = pd.read_csv(DATA / cfg["csv"])
    if cfg["drop_cols"]:
        df = df.drop(columns=cfg["drop_cols"])
    for c in cfg["zero_as_missing"]:
        df[c] = df[c].replace(0, np.nan)
    for c in cfg["median_impute"]:
        df[c] = pd.to_numeric(df[c], errors="coerce")
    # Audit-only columns stay out of the shipped model. Zeros that mean
    # "missing" are cleared here so a univariate score is not fit on placeholders.
    for c in cfg.get("audit_zero_as_missing", []):
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce").replace(0, np.nan)
    return df


def impute_median(df, cols, medians=None):
    """Fill `cols` with medians. Fit the medians on `df` when `medians` is None."""
    out = df.copy()
    fitted = {} if medians is None else dict(medians)
    for c in cols:
        if c not in out.columns:
            continue
        if medians is None:
            fitted[c] = float(out[c].median())
        out[c] = out[c].fillna(fitted[c])
    return out, fitted


def spec_with(cfg, extra):
    """Feature spec plus audited columns, grouped by numeric / binary / categorical."""
    numeric = list(cfg["numeric"])
    binary = list(cfg["binary"])
    categorical = list(cfg["categorical"])
    for name, kind in extra.items():
        {"numeric": numeric, "binary": binary, "categorical": categorical}[kind].append(name)
    return {**cfg, "numeric": numeric, "binary": binary, "categorical": categorical}


def preprocessor(cfg):
    transformers = [("numeric", StandardScaler(), cfg["numeric"])]
    if cfg["binary"]:
        transformers.append(("binary", "passthrough", cfg["binary"]))
    if cfg["categorical"]:
        transformers.append(
            ("categorical", OneHotEncoder(handle_unknown="ignore"), cfg["categorical"])
        )
    return ColumnTransformer(transformers)


def lr(cfg, **kw):
    params = dict(max_iter=2000, class_weight="balanced")
    params.update(kw)
    return Pipeline([("preprocessor", preprocessor(cfg)), ("classifier", LogisticRegression(**params))])


def platt(pipe, X, y, cv):
    scores = cross_val_predict(pipe, X, y, cv=cv, method="decision_function")
    p = LogisticRegression(max_iter=1000).fit(scores.reshape(-1, 1), y)
    return float(p.coef_[0][0]), float(p.intercept_[0])


def one_column_auc(frame, y, col, kind, cv):
    if kind == "numeric" or kind == "binary":
        pre = ColumnTransformer([("v", StandardScaler() if kind == "numeric" else "passthrough", [col])])
    else:
        pre = ColumnTransformer([("v", OneHotEncoder(handle_unknown="ignore"), [col])])
    pipe = Pipeline([
        ("preprocessor", pre),
        ("classifier", LogisticRegression(max_iter=2000, class_weight="balanced")),
    ])
    scores = cross_val_score(pipe, frame[[col]], y, cv=cv, scoring="roc_auc")
    return float(scores.mean())


def column_kind(cfg, name):
    if name in cfg["numeric"]:
        return "numeric"
    if name in cfg["binary"]:
        return "binary"
    if name in cfg["categorical"]:
        return "categorical"
    return cfg.get("audit_columns", {})[name]


def native_logit(model, row):
    logit = model["intercept"]
    for feat in model["features"]:
        kind, rest = feat["name"].split("__", 1)
        if kind == "numeric":
            sc = model["scaler"][rest]
            x = (float(row[rest]) - sc["mean"]) / sc["scale"]
        elif kind == "binary":
            x = float(row[rest])
        else:
            field = next(
                f for f in model["categorical_features"] if rest == f or rest.startswith(f + "_")
            )
            x = 1.0 if str(row[field]) == rest[len(field) + 1 :] else 0.0
        logit += feat["coef"] * x
    return float(logit)


def export_web(cid, pipeline, feats, cfg, df, A, B, population_risk):
    pre = pipeline.named_steps["preprocessor"]
    clf = pipeline.named_steps["classifier"]
    Xt = pre.transform(df[feats])
    if hasattr(Xt, "toarray"):
        Xt = Xt.toarray()
    means = np.asarray(Xt).mean(axis=0)
    out_features = list(pre.get_feature_names_out())
    coef = np.asarray(clf.coef_).flatten()
    num = pre.named_transformers_["numeric"]
    cat = pre.named_transformers_["categorical"] if cfg["categorical"] else None

    model = {
        "model_type": "logistic_regression",
        "intercept": float(clf.intercept_[0]),
        "calibration": {"A": A, "B": B},
        "population_risk": population_risk,
        "risk_bands": cfg["risk_bands"],
        "raw_feature_order": feats,
        "numeric_features": cfg["numeric"],
        "binary_features": cfg["binary"],
        "categorical_features": cfg["categorical"],
        "scaler": {f: {"mean": float(num.mean_[i]), "scale": float(num.scale_[i])}
                   for i, f in enumerate(cfg["numeric"])},
        "categories": {f: list(cat.categories_[i]) for i, f in enumerate(cfg["categorical"])} if cat else {},
        "features": [{"name": n, "coef": float(coef[i]), "mean": float(means[i])}
                     for i, n in enumerate(out_features)],
    }
    (MODEL / f"{cid}.model.web.json").write_text(json.dumps(model, indent=2))

    # self-check vs sklearn on an in-file row (uncalibrated probability)
    row = df[feats].iloc[0].to_dict()
    logit = native_logit(model, row)
    manual, sk = sigmoid(logit), float(pipeline.predict_proba(df[feats].iloc[[0]])[0, 1])
    assert abs(manual - sk) < 1e-6, f"{cid}: native inference diverges ({manual} vs {sk})"
    return model


def build(cid):
    cfg = CONDITIONS[cid]
    audit = cfg.get("audit_columns", {})
    feats = cfg["numeric"] + cfg["binary"] + cfg["categorical"]
    raw = load(cfg)
    keep = list(dict.fromkeys(feats + list(audit)))
    y_all = raw[cfg["target"]]
    frame = raw[keep]

    Xtr, Xte, ytr, yte = train_test_split(
        frame, y_all, test_size=0.2, random_state=42, stratify=y_all
    )
    impute_cols = list(dict.fromkeys(cfg["median_impute"] + [
        name for name, kind in audit.items() if kind == "numeric"
    ]))
    Xtr, train_medians = impute_median(Xtr, impute_cols)
    Xte, _ = impute_median(Xte, impute_cols, train_medians)
    Xtr_m, Xte_m = Xtr[feats], Xte[feats]

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    cv_results = {}
    for name, clf in {
        "logistic_regression": lr(cfg),
        "random_forest": Pipeline([
            ("preprocessor", preprocessor(cfg)),
            ("classifier", RandomForestClassifier(
                n_estimators=300, class_weight="balanced", random_state=42
            )),
        ]),
        "hist_gradient_boosting": Pipeline([
            ("preprocessor", preprocessor(cfg)),
            ("classifier", HistGradientBoostingClassifier(random_state=42)),
        ]),
    }.items():
        s = cross_val_score(clf, Xtr_m, ytr, cv=cv, scoring="roc_auc", n_jobs=-1)
        cv_results[name] = {"cv_roc_auc_mean": float(s.mean()), "cv_roc_auc_std": float(s.std())}

    used_cv = cv_results["logistic_regression"]["cv_roc_auc_mean"]
    feature_set_cv = {"used": used_cv}
    if audit:
        wider = spec_with(cfg, audit)
        wider_cols = wider["numeric"] + wider["binary"] + wider["categorical"]
        wider_scores = cross_val_score(
            lr(wider), Xtr[wider_cols], ytr, cv=cv, scoring="roc_auc", n_jobs=-1
        )
        feature_set_cv["with_audited_columns"] = float(wider_scores.mean())

    univariate = {}
    for col in keep:
        univariate[col] = one_column_auc(Xtr, ytr, col, column_kind(cfg, col), cv)

    grid = GridSearchCV(
        lr(cfg),
        {"classifier__C": [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
         "classifier__solver": ["lbfgs", "liblinear"]},
        cv=cv, scoring="roc_auc", n_jobs=-1,
    ).fit(Xtr_m, ytr)
    best = {k.replace("classifier__", ""): v for k, v in grid.best_params_.items()}

    eval_pipe = lr(cfg, **best).fit(Xtr_m, ytr)
    A_tr, B_tr = platt(eval_pipe, Xtr_m, ytr, cv)
    calib_te = sigmoid(A_tr * eval_pipe.decision_function(Xte_m) + B_tr)
    roc = float(roc_auc_score(yte, calib_te))
    pr = float(average_precision_score(yte, calib_te))

    # Operating point is chosen on training out-of-fold scores. Precision and
    # recall at that cut are a little optimistic; ROC-AUC does not use it.
    cv_scores = cross_val_predict(eval_pipe, Xtr_m, ytr, cv=cv, method="decision_function")
    calib_cv = sigmoid(A_tr * cv_scores + B_tr)
    _fpr, _tpr, thr = roc_curve(ytr, calib_cv)
    threshold = float(thr[np.argmax(_tpr - _fpr)])
    ypred = (calib_te >= threshold).astype(int)
    report = classification_report(yte, ypred, output_dict=True)
    majority_label = int(ytr.mode().iloc[0])
    majority_acc = float((yte == majority_label).mean())

    # Shipped model: median and coefficients fit on every row.
    full, _ = impute_median(raw, cfg["median_impute"])
    X, y = full[feats], full[cfg["target"]]
    final = lr(cfg, **best).fit(X, y)
    A, B = platt(final, X, y, cv)
    population_risk = float(sigmoid(A * final.decision_function(X) + B).mean())

    model = export_web(cid, final, feats, cfg, full, A, B, population_risk)
    ref = cfg["reference_input"]
    ref_logit = native_logit(model, ref)
    ref_probability = float(sigmoid(A * ref_logit + B))

    joblib.dump(
        {
            "pipeline": final,
            "feature_order": feats,
            "numeric_features": cfg["numeric"],
            "binary_features": cfg["binary"],
            "categorical_features": cfg["categorical"],
            "calibration": {"A": A, "B": B},
            "population_risk": population_risk,
            "risk_bands": cfg["risk_bands"],
            "screening_threshold": threshold,
            "train_medians_for_reported_split": train_medians,
        },
        MODEL / f"{cid}_pipeline.joblib",
    )

    metrics = {
        "condition": cid,
        "name": cfg["name"],
        "best_model": "logistic_regression",
        "best_params": best,
        "calibrated": True,
        "imputation": (
            "Reported test metrics use medians fit on the training split only. "
            "The shipped model is refit on all rows."
        ),
        "cv_results": cv_results,
        "tuned_cv_roc_auc": float(grid.best_score_),
        "feature_set_cv_roc_auc": feature_set_cv,
        "univariate_cv_roc_auc": univariate,
        "test_roc_auc": roc,
        "test_pr_auc": pr,
        "screening_threshold": threshold,
        "screening_threshold_note": (
            "Youden threshold chosen on training cross-validated scores, "
            "then applied to the held-out test set."
        ),
        "majority_class_test_accuracy": majority_acc,
        "majority_class_label": majority_label,
        "classification_report": report,
        "confusion_matrix": confusion_matrix(yte, ypred).tolist(),
        "n_train": int(len(Xtr)),
        "n_test": int(len(Xte)),
        "positive_rate": float(y.mean()),
        "population_risk": population_risk,
        "n_inputs": len(feats),
        "reference_check": {"input": ref, "probability": ref_probability},
    }
    (MODEL / f"{cid}.metrics.json").write_text(json.dumps(metrics, indent=2))
    print(
        f"  {cid:10} ROC-AUC {roc:.4f}  inputs {len(feats)}  "
        f"avg-risk {population_risk * 100:.1f}%  majority-acc {majority_acc:.3f}  ({cfg['name']})"
    )
    if "with_audited_columns" in feature_set_cv:
        print(
            f"             CV ROC-AUC used {feature_set_cv['used']:.4f}  "
            f"with audited columns {feature_set_cv['with_audited_columns']:.4f}"
        )
    ranked = sorted(univariate.items(), key=lambda kv: kv[1], reverse=True)
    print("             univariate CV ROC-AUC: " + ", ".join(f"{k} {v:.3f}" for k, v in ranked))


if __name__ == "__main__":
    ids = sys.argv[1:] or list(CONDITIONS)
    print("Building conditions:")
    for cid in ids:
        build(cid)
    print("OK — all native ports match scikit-learn within 1e-6")
