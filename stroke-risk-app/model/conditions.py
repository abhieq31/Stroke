"""Condition registry (Python side of the factory).

Adding a disease = adding an entry here + a UI schema in the web app. The
training/export code never changes. That's the whole point: the model is a
config, not a codebase.
"""

CONDITIONS = {
    "stroke": {
        "name": "Brain stroke",
        "csv": "healthcare-dataset-stroke-data.csv",
        "drop_cols": ["id"],
        "target": "stroke",
        "numeric": ["age", "avg_glucose_level", "bmi"],
        "binary": ["hypertension", "heart_disease"],
        "categorical": ["smoking_status"],
        "zero_as_missing": [],
        "median_impute": ["bmi"],
        # Present in the file, not in the shipped model. The factory records
        # how each one scores on its own and together with the six inputs.
        "audit_columns": {
            "gender": "categorical",
            "ever_married": "categorical",
            "work_type": "categorical",
            "Residence_type": "categorical",
        },
        # cutoffs on the calibrated-probability scale (prevalence ~5%)
        "risk_bands": {"moderate": 0.05, "higher": 0.15},
        "reference_input": {
            "age": 67,
            "hypertension": 1,
            "heart_disease": 0,
            "avg_glucose_level": 171,
            "bmi": 30,
            "smoking_status": "formerly smoked",
        },
    },
    "diabetes": {
        "name": "Type 2 diabetes",
        "csv": "diabetes.csv",
        "drop_cols": [],
        "target": "Outcome",
        # Pima dataset. The shipped inputs are the ones a person can plausibly
        # know. The factory still scores the other columns; they are not a
        # reason to pretend this is a general screening tool.
        "numeric": ["Glucose", "BMI", "Age", "BloodPressure"],
        "binary": [],
        "categorical": [],
        # 0 is physiologically impossible here -> it means "missing".
        "zero_as_missing": ["Glucose", "BMI", "BloodPressure"],
        "median_impute": ["Glucose", "BMI", "BloodPressure"],
        # Not used by the shipped model. 0 means missing for skin fold and insulin.
        "audit_columns": {
            "Pregnancies": "numeric",
            "SkinThickness": "numeric",
            "Insulin": "numeric",
            "DiabetesPedigreeFunction": "numeric",
        },
        "audit_zero_as_missing": ["SkinThickness", "Insulin"],
        # prevalence ~35%, so the calibrated scale sits higher
        "risk_bands": {"moderate": 0.30, "higher": 0.55},
        "reference_input": {
            "Glucose": 155,
            "BMI": 33,
            "Age": 50,
            "BloodPressure": 88,
        },
    },
}
