"use client";

import { useEffect, useState } from "react";

const BAND_COLOR: Record<string, string> = {
  Lower: "#14b8a6",
  Moderate: "#f59e0b",
  Higher: "#ef4444",
};

export function RiskGauge({
  probability,
  band,
}: {
  probability: number;
  band: string;
}) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const [offset, setOffset] = useState(circumference);
  const percent = Math.min(100, Math.max(0, probability * 100));
  const label = percent.toFixed(1);

  useEffect(() => {
    const id = requestAnimationFrame(() =>
      setOffset(circumference - (circumference * percent) / 100),
    );
    return () => cancelAnimationFrame(id);
  }, [percent, circumference]);

  const color = BAND_COLOR[band] ?? BAND_COLOR.Lower;

  return (
    <div
      className="relative h-36 w-36 shrink-0 sm:h-40 sm:w-40"
      role="img"
      aria-label={`Estimated absolute risk ${label} percent, ${band} band`}
    >
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="11"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="gauge-fg"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold tabular-nums text-slate-900">
          {label}%
        </span>
        <span className="text-xs font-medium text-slate-600">est. risk</span>
      </div>
    </div>
  );
}
