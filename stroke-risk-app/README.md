# Model factory

Trains the stroke model (and the diabetes research fixture), calibrates it, and exports JSON that `strokeguard` runs in the browser. There is no web server in this folder.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
./build_model.sh
```

`model/build.py` is the whole pipeline: split, impute BMI with the **training** median, compare models, tune logistic regression, Platt-calibrate, score the held-out split, then refit on every row and write:

| File | What it is |
| --- | --- |
| `model/<id>.metrics.json` | ROC-AUC, the feature audit, and a reference probability |
| `model/<id>.model.web.json` | The portable model |
| `model/<id>_pipeline.joblib` | The fitted scikit-learn pipeline |

`build_model.sh` copies the JSON into `strokeguard/src/lib/ml/models/`. The export checks one row against scikit-learn to within 1e-6. Vitest checks that the TypeScript port matches the stored reference probability.

Inputs kept for stroke: age, hypertension, heart disease, average glucose, BMI, smoking status. Gender, marital status, work type, and residence type are scored in the audit and left out of the form. Data: [Kaggle stroke prediction dataset](https://www.kaggle.com/fedesoriano/stroke-prediction-dataset), committed under `data/`.
