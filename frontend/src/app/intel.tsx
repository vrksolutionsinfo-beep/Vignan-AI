"use client";
export type Hub = {
  id: string;
  en: string;
  te: string;
  lat: number;
  lon: number;
};

export type IntelFactor = {
  name: string;
  value: number | null;
  rank: number | null;
  weight: number;
  unit: string;
};

export type IntelDay = {
  date: string;
  rain: number | null;
  et: number | null;
};

export type IntelHour = {
  time: string;
  temp: number | null;
  rain: number | null;
};

export type PublicIntel = {
  hub: Hub;
  hubs: Hub[];
  updated: string;
  source: string;
  current: {
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
  };
  score: number | null;
  level: "low" | "watch" | "elevated" | "high" | "unavailable";
  anomaly: number | null;
  factors: IntelFactor[];
  days: IntelDay[];
  hourly: IntelHour[];
  note: string;
};

const LEVEL_META = {
  low: { en: "Low screening", te: "తక్కువ స్థాయి", cls: "intel-low" },
  watch: { en: "Watch level", te: "నిఘా స్థాయి", cls: "intel-watch" },
  elevated: { en: "Elevated risk", te: "పెరిగిన ప్రమాదం", cls: "intel-elevated" },
  high: { en: "High · Verify", te: "అధికం · నిర్ధారించండి", cls: "intel-high" },
  unavailable: { en: "Unavailable", te: "అందుబాటులో లేదు", cls: "intel-na" },
} as const;

export function FloodGauge({
  score,
  level,
  te,
}: {
  score: number | null;
  level: PublicIntel["level"];
  te: boolean;
}) {
  const clamped = score == null ? 0 : Math.max(0, Math.min(100, score));
  const r = 46;
  const circ = 2 * Math.PI * r;
  const dash = (clamped / 100) * circ;
  const meta = LEVEL_META[level] || LEVEL_META.unavailable;
  const stroke =
    level === "high"
      ? "#B42318"
      : level === "elevated"
        ? "#D97706"
        : level === "watch"
          ? "#0E7490"
          : level === "low"
            ? "#0F6B43"
            : "#94A3B8";

  return (
    <div className="intel-gauge" aria-label={(te ? "వరద అంచనా " : "Flood screening ") + (score ?? "?")}>
      <svg viewBox="0 0 120 120" width="128" height="128" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(15,107,67,0.12)" strokeWidth="11" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
          transform="rotate(-90 60 60)"
          className="intel-gauge-arc"
        />
      </svg>
      <div className="intel-gauge-center">
        <strong>{score == null ? "—" : score}</strong>
        <span>/ 100</span>
      </div>
      <span className={`intel-pill ${meta.cls}`}>{te ? meta.te : meta.en}</span>
    </div>
  );
}

