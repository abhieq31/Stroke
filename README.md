<div align="center">

# StrokeGuard

**Answer six health questions. See your stroke risk — and the exact reasons behind it.**

<img src="docs/hero.png" alt="StrokeGuard" width="820"/>

[![ROC-AUC](https://img.shields.io/badge/ROC--AUC-0.842-22c55e.svg)](#the-numbers)
[![IEEE](https://img.shields.io/badge/IEEE-ICONAT%202023-00629B.svg)](https://doi.org/10.1109/ICONAT57137.2023.10080722)
[![Client-side](https://img.shields.io/badge/inference-client--side-6366f1.svg)](#what-got-removed)

</div>

## For reviewers

| | |
| --- | --- |
| **Problem** | Stroke risk estimation from health questionnaire data |
| **Approach** | Feature selection (10 → 6 inputs), calibrated logistic model, explainable factor breakdown |
| **Differentiator** | Honest about dataset ceiling (0.842 AUC); no inflated accuracy claims |
| **Architecture** | Model trained offline in Python, exported to TypeScript, runs entirely in-browser |

## Two facts shaped everything

**1. This data has a ceiling.** On the public dataset (5,110 people), every serious method lands near the same score: shown one person who had a stroke and one who didn't, the model picks correctly about **84 times out of 100** (the measure is called ROC-AUC; ours is **0.842**). No amount of tuning pushes that much higher. Anyone advertising "99% accurate" on this data is fooling themselves or fooling you.

**2. Strokes are rare** — about 5 in every 100 rows. That makes "accuracy" a trick: a model that says "no stroke" every single time is 95% accurate and 100% useless. So we measure the things that matter instead, and we make sure a "10% risk" really means about 1 in 10.

## What got removed

The original design asked 10 questions and ran on a server. We tested each question: does it actually help? Four didn't — gender alone predicted *worse than a coin flip*, and marital status was just age wearing a disguise. Cutting them made the model slightly **better** and 40% faster to answer.

Then we removed the server. The math runs on your device — nothing you type leaves the page, there is nothing to leak, and the answer arrives as fast as physics allows. It is checked against the standard Python tools and agrees to within 0.000001. One command retrains and re-checks everything:

```bash
./stroke-risk-app/build_model.sh
```

## No black box

The model is simple enough to show its work exactly. Each answer moves your risk up or down by a knowable amount, and the screen shows each one. Your result reads like a sentence — **"3.8× the average person"** — not a naked percentage with no context.

<div align="center">
<img src="docs/form.png" alt="Six inputs with live ranges" width="49%"/>
&nbsp;
<img src="docs/result.png" alt="Calibrated risk with exact factor breakdown" width="42%"/>
</div>

## The numbers

| What | Value |
| --- | --- |
| Score on unseen data (ROC-AUC) | **0.842** |
| Stroke cases correctly flagged | ~84% |
| Questions asked | 6 (down from 10) |
| Python running when you use it | none |
| Agreement with the standard tools | within 0.000001 |

## Run it

```bash
cd strokeguard && npm install && npm run dev
```

Works immediately. Accounts and saved history are optional. The app lives in [`strokeguard/`](./strokeguard); the model factory (Python, offline only) in [`stroke-risk-app/`](./stroke-risk-app); the original prototype is kept for history. Deploying? Point Vercel's Root Directory at `strokeguard`.

## Built on published research

> S. K. Satapathy, **A. Patel**, P. Yadav, Y. Thacker, D. Vaniya, D. Parmar, *"Machine Learning Approach for Estimation and Novel Design of Stroke Disease Predictions using Numerical and Categorical Features,"* ICONAT 2023, IEEE. DOI: [10.1109/ICONAT57137.2023.10080722](https://doi.org/10.1109/ICONAT57137.2023.10080722)

---

<div align="center">

**This is not a medical device.** It's a research demo. If you think you're having a stroke, call emergency services — not a website.

Built by **Abhi Patel**

</div>