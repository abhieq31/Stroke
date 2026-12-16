# StrokeGuard

Six health questions, answered in the browser, turned into a calibrated stroke risk and the reason each answer moved it.

**Live:** [stroke-nine.vercel.app](https://stroke-nine.vercel.app)

![A profile at about 17% absolute risk, 3.4× the average person in the file, with each factor marked up or down](docs/result.png)

## Quickstart

```bash
cd strokeguard
npm install
npm run dev
```

Open the printed localhost URL. No account and no API key. `npm test` checks the browser math against the Python export.

## How it works

The public stroke file (5,110 rows) is trained offline in [`stroke-risk-app`](stroke-risk-app): logistic regression, Platt calibration, then a JSON export. The page runs that JSON in TypeScript. Held-out ROC-AUC is **0.842** (`strokeguard/src/lib/ml/models/stroke.metrics.json`).

The six inputs are age, hypertension, heart disease, average glucose, BMI, and smoking status. On the training split, age alone scores 0.834 ROC-AUC; the six-input model scores 0.841 and all ten original columns score 0.839. Gender alone scores 0.487. Those audits are in the same metrics file, produced by `model/build.py`.

Retrain with `./stroke-risk-app/build_model.sh`. Reported test scores impute BMI with the training-split median. The shipped model is then refit on every row. One reference row is checked against scikit-learn to within 0.000001, and the Vitest suite checks the TypeScript port against that row.

The dataset and the question come from Satapathy, Patel, Yadav, Thacker, Vaniya, and Parmar, ICONAT 2023 ([10.1109/ICONAT57137.2023.10080722](https://doi.org/10.1109/ICONAT57137.2023.10080722)). That paper, and the notebook kept in `BRAIN STROKE MODEL/`, report about 94.5% accuracy. On this repo’s test split, always answering “no stroke” scores 95.1% accuracy, so the page leads with ROC-AUC.

## Limitations

- Not a medical device and not a diagnosis. Stroke symptoms are an emergency, not a form.
- The probabilities are calibrated to this file’s prevalence (about 4.9%), not to a person in a clinic.
- At the high-recall cut, precision is about 11%: most people flagged did not have a recorded stroke. That cut is chosen on training scores, so it is a little optimistic. ROC-AUC does not use it. PR-AUC is 0.254.
- Age does most of the work. Several other answers barely move the number.
- A diabetes tab runs the same code on the Pima Indians Diabetes dataset (768 women, an old cohort; glucose is a two-hour tolerance test). It is not a general diabetes screen. Held-out ROC-AUC there is 0.786.
- Sign-in and saved history need Supabase (`strokeguard/.env.example`). The estimate itself is computed in the browser and is not sent anywhere unless you save it.

`BRAIN STROKE MODEL/` is the original prototype. The app to run is `strokeguard/`.
