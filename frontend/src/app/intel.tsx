"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  CloudRain,
  Drop,
  MapPin,
  ShieldWarning,
  Thermometer,
  Waves,
  Wind,
  ArrowClockwise,
  Crosshair,
  Info,
  ArrowRight,
} from "@phosphor-icons/react";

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

const FACTOR_TE: Record<string, string> = {
  "Forecast rain": "వర్ష సూచన",
  "Past 3 days": "గత 3 రోజుల వర్షం",
  "River discharge": "నదీ ప్రవాహం",
};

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

export function LiveIntel({ te }: { te: boolean }) {
  const t = (a: string, b: string) => (te ? b : a);
  const [hub, setHub] = useState("vijayawada");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [data, setData] = useState<PublicIntel | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [geoMsg, setGeoMsg] = useState("");

  const [refreshTick, setRefreshTick] = useState(0);

  const load = useCallback(async (targetHub: string, targetCoords: { lat: number; lon: number } | null) => {
    const qs = targetCoords
      ? `lat=${encodeURIComponent(targetCoords.lat.toFixed(3))}&lon=${encodeURIComponent(targetCoords.lon.toFixed(3))}`
      : `hub=${encodeURIComponent(targetHub)}`;
    const res = await fetch(`/api/public/intelligence?${qs}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Unavailable");
    return (await res.json()) as PublicIntel;
  }, []);

  useEffect(() => {
    let active = true;
    load(hub, coords)
      .then((json) => {
        if (active) {
          setData(json);
          setErr("");
        }
      })
      .catch(() => {
        if (active) {
          setErr(
            te
              ? "ప్రత్యక్ష వాతావరణ డేటా ప్రస్తుతం అందుబాటులో లేదు."
              : "Live weather and flood data is temporarily unavailable.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hub, coords, load, te, refreshTick]);

  const refresh = () => {
    setLoading(true);
    setErr("");
    setRefreshTick((n) => n + 1);
  };

  function locateMe() {
    if (!navigator.geolocation) {
      setGeoMsg(t("Location not supported on this device.", "ఈ పరికరంలో స్థాన సేవ అందుబాటులో లేదు."));
      return;
    }
    setGeoMsg(t("Finding your location…", "మీ స్థానం గుర్తిస్తున్నాము…"));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoMsg("");
        setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      () => {
        setGeoMsg(t("Location permission denied. Choose a city above.", "స్థాన అనుమతి లేదు. పై నగరం ఎంచుకోండి."));
      },
      { timeout: 8000, maximumAge: 60000 },
    );
  }

  const maxRain = Math.max(5, ...((data?.days || []).map((d) => d.rain ?? 0)));

  return (
    <section className="intel-section" id="intelligence" aria-label={t("Live weather and flood intelligence", "ప్రత్యక్ష వాతావరణం, వరద సమాచారం")}>
      <div className="wrap">
        <div className="intel-head">
          <div>
            <div className="kicker">
              <Waves size={16} weight="fill" aria-hidden="true" />
              {t("Inbuilt Weather & Flood Intelligence", "అంతర్నిర్మిత వాతావరణ & వరద వ్యవస్థ")}
            </div>
            <h2>{t("Live conditions & flood screening", "ప్రత్యక్ష పరిస్థితులు, వరద అంచనా")}</h2>
            <p>
              {t(
                "Open-Meteo weather forecasts and GloFAS river discharge screening for citizens, emergency teams, and growers. No sign-in required.",
                "పౌరులు, విపత్తు నిర్వహణ బృందాలు, రైతుల కోసం Open-Meteo వాతావరణ సూచనలు మరియు GloFAS నదీ ప్రవాహ అంచనా. లాగిన్ అవసరం లేదు.",
              )}
            </p>
          </div>
          <div className="intel-controls">
            <button type="button" className="intel-btn" onClick={locateMe}>
              <Crosshair size={18} aria-hidden="true" />
              {t("Use my location", "నా స్థానం")}
            </button>
            <button
              type="button"
              className="intel-btn icon-only"
              onClick={refresh}
              aria-label={t("Refresh live data", "తాజా డేటా పొందండి")}
            >
              <ArrowClockwise size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {geoMsg && <p className="intel-note-inline" role="status">{geoMsg}</p>}

        {data?.hubs && (
          <div className="intel-hubs" role="tablist" aria-label={t("Select region", "ప్రాంతం ఎంచుకోండి")}>
            {data.hubs.map((h) => {
              const active = !coords && data.hub.id === h.id;
              return (
                <button
                  key={h.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  className={active ? "intel-chip active" : "intel-chip"}
                  onClick={() => {
                    setCoords(null);
                    setHub(h.id);
                  }}
                >
                  <MapPin size={14} weight={active ? "fill" : "regular"} aria-hidden="true" />
                  {te ? h.te : h.en}
                </button>
              );
            })}
          </div>
        )}

        {loading && !data ? (
          <div className="skeleton intel-loading" role="status">
            {t("Fetching live Open-Meteo & GloFAS feeds…", "ప్రత్యక్ష వాతావరణ, నదీ ప్రవాహ డేటా వస్తోంది…")}
          </div>
        ) : err ? (
          <div className="intel-error" role="alert">
            <ShieldWarning size={24} aria-hidden="true" />
            <span>{err}</span>
            <button type="button" className="intel-btn" onClick={() => void load(hub, coords)}>
              {t("Retry", "మళ్లీ ప్రయత్నించండి")}
            </button>
          </div>
        ) : data ? (
          <div className={loading ? "intel-grid is-loading" : "intel-grid"}>
            {/* Card 1: Current Weather Telemetry */}
            <article className="intel-card">
              <div className="intel-card-top">
                <span className="intel-badge">
                  <MapPin size={14} weight="fill" aria-hidden="true" />
                  {coords ? t("Your location", "మీ స్థానం") : te ? data.hub.te : data.hub.en}
                </span>
                <span className="intel-live-dot">
                  <i aria-hidden="true" /> {t("Live feed", "ప్రత్యక్ష డేటా")}
                </span>
              </div>

              <div className="intel-metrics">
                <div className="intel-metric">
                  <Thermometer size={22} weight="duotone" aria-hidden="true" />
                  <div>
                    <strong>{data.current.temperature_2m ?? "—"}°C</strong>
                    <span>{t("Temperature", "ఉష్ణోగ్రత")}</span>
                  </div>
                </div>
                <div className="intel-metric">
                  <CloudRain size={22} weight="duotone" aria-hidden="true" />
                  <div>
                    <strong>{data.days[0]?.rain ?? "—"} mm</strong>
                    <span>{t("Rain today", "ఈరోజు వర్షం")}</span>
                  </div>
                </div>
                <div className="intel-metric">
                  <Drop size={22} weight="duotone" aria-hidden="true" />
                  <div>
                    <strong>{data.current.relative_humidity_2m ?? "—"}%</strong>
                    <span>{t("Humidity", "తేమ")}</span>
                  </div>
                </div>
                <div className="intel-metric">
                  <Wind size={22} weight="duotone" aria-hidden="true" />
                  <div>
                    <strong>{data.current.wind_speed_10m ?? "—"} km/h</strong>
                    <span>{t("Wind", "గాలి వేగం")}</span>
                  </div>
                </div>
              </div>

              {data.anomaly != null && (
                <p className="intel-anomaly">
                  <Info size={16} aria-hidden="true" />
                  {t("Today vs 30-day average: ", "30 రోజుల సగటుతో పోలిస్తే: ")}
                  <strong>{data.anomaly > 0 ? `+${data.anomaly}` : data.anomaly} mm</strong>
                </p>
              )}

              <small className="intel-freshness">
                {data.source} · {t("Updated", "నవీకరణ")} {new Date(data.updated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </small>
            </article>

            {/* Card 2: Inbuilt Flood Screening Gauge & 3 Factors */}
            <article className="intel-card intel-card-flood">
              <div className="intel-card-top">
                <h3>{t("Flood Screening Index", "వరద అంచనా సూచిక")}</h3>
                <Link prefetch={false} href="/flood-risk" className="intel-link">
                  {t("Full view", "పూర్తి వివరాలు")} <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
              <div className="intel-flood-body">
                <FloodGauge score={data.score} level={data.level} te={te} />
                <div className="intel-factors">
                  {data.factors.map((f) => {
                    const pct = f.rank == null ? 0 : Math.max(0, Math.min(100, f.rank));
                    return (
                      <div className="intel-factor" key={f.name}>
                        <div className="intel-factor-row">
                          <span>{te ? FACTOR_TE[f.name] || f.name : f.name}</span>
                          <strong>
                            {f.value == null ? "—" : `${f.value} ${f.unit}`}
                            <small> ({f.weight}%)</small>
                          </strong>
                        </div>
                        <div className="intel-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                          <i style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <small className="intel-disclaimer">
                {t(
                  "Experimental percentile screening (40% forecast rain, 30% past 3-day rain, 30% GloFAS river discharge). Always follow official IMD / APSDMA warnings.",
                  "ప్రయోగాత్మక అంచనా (40% వర్ష సూచన, 30% గత 3 రోజుల వర్షం, 30% GloFAS నదీ ప్రవాహం). అధికారిక IMD / APSDMA హెచ్చరికలను పాటించండి.",
                )}
              </small>
            </article>

            {/* Card 3: 7-Day Rainfall Outlook Strip */}
            <article className="intel-card intel-card-wide">
              <div className="intel-card-top">
                <h3>{t("7-day rainfall outlook (mm)", "7 రోజుల వర్ష సూచన (మి.మీ.)")}</h3>
                <Link prefetch={false} href="/weather" className="intel-link">
                  {t("Open maps & radar", "పటాలు తెరవండి")} <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
              <div className="intel-week">
                {data.days.slice(0, 7).map((d) => {
                  const val = d.rain ?? 0;
                  const h = d.rain == null ? 6 : Math.max(8, Math.round((val / maxRain) * 100));
                  const label = new Date(d.date + "T00:00:00").toLocaleDateString(te ? "te-IN" : "en-IN", { weekday: "short" });
                  return (
                    <div className="intel-day" key={d.date}>
                      <span className="intel-day-val">{d.rain == null ? "—" : val.toFixed(1)}</span>
                      <div className="intel-day-track">
                        <i style={{ height: `${h}%` }} className={val >= 20 ? "heavy" : val >= 5 ? "mod" : ""} />
                      </div>
                      <span className="intel-day-lbl">{label}</span>
                    </div>
                  );
                })}
              </div>
            </article>
          </div>
        ) : null}
      </div>
    </section>
  );
}
