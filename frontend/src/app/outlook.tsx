"use client";
import { useState, useEffect } from "react";
import {
  MapPin,
  CaretDown,
  Crosshair,
  ArrowClockwise,
  Drop,
  Wind,
  CloudRain,
  Thermometer,
  CloudSun,
  Sun,
  Cloud,
  CloudLightning,
  Moon,
  CloudMoon,
  ArrowRight,
  Waves,
  CloudSlash,
  CalendarDots,
} from "@phosphor-icons/react";
import { usePlaceName } from "./place-name";
import cities from "./cities.json";
import { Field, weatherMeta } from "./visuals";
import type { Day, Weather } from "./lib";
import type { PublicIntel } from "./intel";

type Reading = {
  id: string;
  updated: string;
  current: Weather["current"] & { is_day?: number };
  days: Day[];
};
type Layer = "temp" | "rain" | "wind";
const label = (n: number | null | undefined, unit: string) =>
  n == null ? "—" : Math.round(n) + unit;
const names = ["vijayawada", "guntur", "amaravati"];
function nationalPoint({lat, lon}: {lat:number;lon:number}) {
  const x = (lon + 180) / 360 * 32 - 21;
  const y = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) * 16 - 12;
  return { left: x * 20 + "%", top: y * 25 + "%" };
}
function project({ lat, lon }: { lat: number; lon: number }) {
  // Web Mercator, zoom 8. Origin and crop match the bundled elevation grid.
  return {
    left: ((((lon + 180) / 360) * 256 - 180) * 256 - 128) / 24 + "%",
    top:
      (((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * 128 -
        113) *
        256 -
        166) /
        14.4 +
      "%",
  };
}
function Icon({
  code,
  night = false,
  size = 32,
}: {
  code?: number | null;
  night?: boolean;
  size?: number;
}) {
  if (code == null) return null;
  const { kind } = weatherMeta(code, null, false);
  const Glyph =
    kind === "clear"
      ? night
        ? Moon
        : Sun
      : kind === "partly"
        ? night
          ? CloudMoon
          : CloudSun
        : kind === "cloudy"
          ? Cloud
          : kind === "storm"
            ? CloudLightning
            : CloudRain;
  return (
    <Glyph
      size={size}
      className={"sky-icon " + kind}
      weight="duotone"
      aria-hidden
    />
  );
}
export function useFeed<T>(path: string) {
  const [result, set] = useState<{ path: string; data?: T }>();
  const [tick, change] = useState(0);
  useEffect(() => {
    if (!path) return;
    const ctrl = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/public/" + path, {
          cache: "no-store",
          signal: ctrl.signal,
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!ctrl.signal.aborted) set({ path, data });
      } catch {
        if (!ctrl.signal.aborted) set({ path });
      }
    }
    void load();
    const timer = setInterval(load, 600000);
    return () => {
      ctrl.abort();
      clearInterval(timer);
    };
  }, [path, tick]);
  return {
    data: result?.path === path ? result?.data : undefined,
    loading: result?.path !== path,
    refresh: () => {
      set(undefined);
      change((n) => n + 1);
    },
  };
}
export function Outlook({
  te,
  city,
  choose,
  forecast,
  expand,
}: {
  te: boolean;
  city: string;
  choose: (id: string) => void;
  forecast: boolean;
  expand: (show: boolean) => void;
}) {
  const t = (en: string, tel: string) => (te ? tel : en);
  const [mode, layer] = useState<Layer>("temp");
  const [following, follow] = useState(true);
  const [street, setStreet] = useState(false);
  const [fix, setFix] = useState<{
    lat: number;
    lon: number;
    accuracy?: number;
  }>();
  const gps = fix
    ? "lat=" + fix.lat.toFixed(3) + "&lon=" + fix.lon.toFixed(3)
    : "";
  const locating = following && !fix;
  const [streetReady, ready] = useState(false);
  const local = fix ? project(fix) : null;
  const onGrid = local && [local.left, local.top].every(x => parseFloat(x) >= 15 && parseFloat(x) <= 85);
  const projected = onGrid ? local : fix ? nationalPoint(fix) : null;
  const streets = street && streetReady;
  const [blocked, deny] = useState(false);
  const [date, setDate] = useState<Date>();
  const [risk, showRisk] = useState(false);
  useEffect(() => {
    if (forecast)
      document.getElementById("week")?.scrollIntoView({ block: "start" });
  }, [forecast]);
  const { data, loading, refresh } = useFeed<Reading[]>("outlook");
  const cityData = cities.find((c) => c.id === city) || cities[0];
  const info = useFeed<PublicIntel>(
    gps || risk ? "intelligence?" + (gps || "hub=" + city) : "",
  );
  const points = (data || []).filter(
    (p) => date && Math.abs(date.getTime() - Date.parse(p.updated)) < 7200000,
  );
  const reading = gps
    ? info.data &&
      date &&
      Math.abs(date.getTime() - Date.parse(info.data.updated)) < 7200000
      ? info.data
      : undefined
    : points.find((x) => x.id === city);
  const pending = gps ? info.loading : loading;
  const c = reading?.current as Reading["current"] | undefined;
  const days = reading?.days as Day[] | undefined;
  const current = c?.temperature_2m != null;
  const name = usePlaceName(fix, te) || t(cityData.en, cityData.te);
  const locale = te ? "te-IN" : "en-IN";
  useEffect(() => {
    const timer = setInterval(() => setDate(new Date()), 60000);
    const first = setTimeout(() => setDate(new Date()), 0);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  function select(id: string) {
    follow(false);
    setFix(undefined);
    setStreet(false);
    ready(false);
    deny(false);
    choose(id);
  }
  useEffect(() => {
    if (!following) return;
    let active = true;
    let hadFix = false;
    const unavailable = () => {
      if (!active) return;
      active = false;
      deny(true);
      follow(false);
      setFix(undefined);
    };
    if (!navigator.geolocation) {
      queueMicrotask(unavailable);
      return;
    }
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (!active) return;
        const { latitude: lat, longitude: lon } = coords;
        if (!(lat >= 6 && lat <= 38 && lon >= 67 && lon <= 98)) {
          unavailable();
          return;
        }
        hadFix = true;
        setFix((prev) =>
          prev &&
          Math.hypot(prev.lat - lat, prev.lon - lon) < 0.001 &&
          Math.abs((prev.accuracy || 0) - coords.accuracy) < 500
            ? prev
            : { lat, lon, accuracy: coords.accuracy },
        );
      },
      (error) => {
        // A transient loss of signal can precede the next valid watch update.
        if (!hadFix || error?.code === 1) unavailable();
      },
      { maximumAge: 0, timeout: 15000, enableHighAccuracy: true },
    );
    return () => {
      active = false;
      navigator.geolocation.clearWatch(watch);
    };
  }, [following]);
  const localValue =
    mode === "temp"
      ? label(c?.temperature_2m, "°C")
      : mode === "rain"
        ? days?.[0]?.rain != null
          ? days[0].rain + " mm"
          : "—"
        : label(c?.wind_speed_10m, " km/h");
  const layers = [
    ["temp", Thermometer, t("Temperature", "ఉష్ణోగ్రత")],
    ["rain", CloudRain, t("Rain today", "నేటి వర్షం")],
    ["wind", Wind, t("Wind", "గాలి")],
  ] as const;
  const stats = [
    [Drop, t("Humidity", "తేమ"), label(c?.relative_humidity_2m, "%")],
    [Wind, t("Wind", "గాలి"), label(c?.wind_speed_10m, " km/h")],
    [CloudRain, t("Rain chance", "వర్ష అవకాశం"), label(days?.[0]?.prob, "%")],
  ] as const;
  return (
    <>
      <div className="outlook" id="weather">
        <div className="portal-wrap horizon">
          <div className="conditions">
            <div className="region">
              <MapPin weight="fill" size={18} />{" "}
              {gps
                ? t("Local forecast", "స్థానిక వాతావరణం")
                : t("Andhra Pradesh", "ఆంధ్రప్రదేశ్")}
            </div>
            <div className="city-line">
              <h1 aria-live="polite">
                {name}
                <CaretDown size={23} weight="bold" />
              </h1>
              <select
                value={gps ? "gps" : city}
                aria-label={t("Select city", "నగరం ఎంచుకోండి")}
                onChange={(e) => select(e.target.value)}
              >
                {gps && (
                  <option value="gps" disabled>
                    {name}
                  </option>
                )}
                {cities.map((h) => (
                  <option value={h.id} key={h.id}>
                    {t(h.en, h.te)}
                  </option>
                ))}
              </select>
            </div>
            <div className="report-date">
              {date?.toLocaleDateString(locale, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "Asia/Kolkata",
              })}
            </div>
            {current ? (
              <div className="reading">
                <Icon size={80} code={c.weather_code} night={c.is_day === 0} />
                <strong>
                  {Math.round(c.temperature_2m!)}
                  <sup>°C</sup>
                </strong>
                <div>
                  {c.weather_code != null &&
                    weatherMeta(c.weather_code, c.rain, te).label}
                  <small>
                    {t("High", "గరిష్ఠం")} {label(days?.[0]?.temp_max, "°")} ·{" "}
                    {t("Low", "కనిష్ఠం")} {label(days?.[0]?.temp_min, "°")}
                  </small>
                </div>
              </div>
            ) : (
              <div className="no-weather" role="status">
                {pending ? (
                  <CloudSun size={48} weight="duotone" />
                ) : (
                  <CloudSlash size={48} weight="duotone" />
                )}
                <div>
                  <strong>
                    {pending
                      ? t("Checking the weather…", "వాతావరణం చూస్తున్నాం…")
                      : t("Forecast unavailable", "సూచన అందుబాటులో లేదు")}
                  </strong>
                  <small>
                    {t(
                      "Choose a city on the map or use your location.",
                      "పటంలో నగరం ఎంచుకోండి లేదా మీ స్థానాన్ని వాడండి.",
                    )}
                  </small>
                </div>
              </div>
            )}
            {current && (
              <div className="metrics">
                {stats.map(([Glyph, heading, value]) => (
                  <div key={heading}>
                    <span>
                      <Glyph size={18} />
                      {heading}
                    </span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            )}
            <div className="weather-actions">
              {current ? (
                <button
                  className="cyan"
                  aria-expanded={forecast}
                  onClick={() => expand(!forecast)}
                >
                  <CalendarDots size={19} />
                  {forecast
                    ? t("Close forecast", "సూచన మూసివేయండి")
                    : t("7-day forecast", "7 రోజుల సూచన")}
                  <ArrowRight size={18} />
                </button>
              ) : (
                <button
                  className="cyan"
                  disabled={pending}
                  onClick={gps ? info.refresh : refresh}
                >
                  <ArrowClockwise size={18} />
                  {t("Refresh weather", "తాజాపరచండి")}
                </button>
              )}
              <button
                className="use-gps"

                onClick={() => {
                  if (following) select(city);
                  else {
                    deny(false);
                    follow(true);
                  }
                }}
                aria-pressed={following}
              >
                <Crosshair size={20} />
                {locating
                  ? t("Locating…", "వెతుకుతున్నాం…")
                  : following
                    ? t("Stop tracking", "ట్రాకింగ్ ఆపండి")
                    : t("Use my location", "నా స్థానం వాడండి")}
              </button>
            </div>
            {fix && (
              <small className="tracking-note">
                {t("Following your position", "మీ స్థానాన్ని అనుసరిస్తోంది")} ·{" "}
                {fix.lat.toFixed(3)}° N, {fix.lon.toFixed(3)}° E
              </small>
            )}
            {blocked && (
              <p role="status">
                {t(
                  "Location unavailable. Choose a city instead.",
                  "స్థానం అందలేదు. నగరం ఎంచుకోండి.",
                )}
              </p>
            )}
            {current && reading && (
              <small className="timestamp">
                Open-Meteo ·{" "}
                {new Date(reading.updated).toLocaleTimeString(locale, {
                  hour: "numeric",
                  minute: "2-digit",
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </small>
            )}
          </div>
          <div
            className="region-map"
            role="group"
            aria-label={
              gps ? name : t("Andhra Pradesh weather map", "ఆంధ్రప్రదేశ్ వాతావరణ పటం")
            }
          >
            {fix && projected ? (
              <div className="gps-map">
                <div className={"gps-relief" + (onGrid ? "" : " gps-national")}
                  style={{transform: "translate(-" + projected.left + ",-" + projected.top + ")"}}>
                  {cities.map(h => {
                    const pos = onGrid ? project(h) : nationalPoint(h);
                    const x = parseFloat(pos.left) - parseFloat(projected.left);
                    const y = parseFloat(pos.top) - parseFloat(projected.top);
                    if (Math.hypot(x,y) < (onGrid ? 4 : 1.1) || h.id === "amaravati") return null;
                    return <span key={h.id} className="gps-town" style={pos}>{t(h.en,h.te)}</span>;
                  })}
                </div>
                {!streets && <span className="gps-marker"><i/>{name} · {localValue}</span>}
                {street && <div className="gps-street" style={{visibility: streets ? "visible" : "hidden"}}>
                  <Field point={fix} place={name} live te={te} onMapReady={ready} />
                </div>}
                <button className="gps-detail" aria-pressed={street}
                  onClick={() => {ready(false); setStreet(v => !v);}}>
                  {street ? t("Terrain", "భూభాగం") : t("Street map", "వీధి పటం")}
                </button>
                {street && !streets && <small className="gps-wait" role="status">{t("Showing terrain until streets load", "వీధులు లోడ్ అయ్యే వరకు భూభాగ పటం")}</small>}
                {streets && <span className="gps-metric">{localValue}</span>}
              </div>
            ) : (
              <div className="terrain">
                <span className="bay">{t("Bay of Bengal", "బంగాళాఖాతం")}</span>
                {cities.map((h) => {
                  const active = !gps && city === h.id;
                  if (
                    names.includes(h.id) &&
                    h.id !== (names.includes(city) ? city : "vijayawada")
                  )
                    return null;
                  const point = points.find((p) => p.id === h.id);
                  const value = point
                    ? mode === "temp"
                      ? label(point.current.temperature_2m, "°")
                      : mode === "rain"
                        ? point.days[0]?.rain != null
                          ? point.days[0].rain + " mm"
                          : "—"
                        : label(point.current.wind_speed_10m, " km/h")
                    : "";
                  return (
                    <button
                      className={"map-point point-" + h.id}
                      key={h.id}
                      onClick={() => select(h.id)}
                      aria-pressed={active}
                      style={project(h)}
                    >
                      <i />
                      <span>
                        {t(h.en, h.te)} {value && <b>{value}</b>}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {(gps ? current : points.length > 0) && (
              <div className="map-layers">
                {layers.map(([key, Glyph, text]) => (
                  <button
                    key={key}
                    onClick={() => layer(key)}
                    aria-pressed={mode === key}
                  >
                    <Glyph size={18} />
                    {text}
                  </button>
                ))}
              </div>
            )}
            {!streets && (
              <a href="#credits" className="credits">
                © Mapzen · geoBoundaries
              </a>
            )}
          </div>
        </div>
      </div>
      {forecast && (
        <section id="week" className="portal-wrap week">
          <div className="panel-title">
            <CalendarDots size={24} />
            <h2>
              {t("7-day forecast", "7 రోజుల సూచన")} · {name}
            </h2>
          </div>
          {days?.length ? (
            <div className="days">
              {days.map((d) => (
                <div key={d.date}>
                  <strong>
                    {new Date(d.date + "T12:00:00+05:30").toLocaleDateString(
                      locale,
                      {
                        weekday: "short",
                        day: "numeric",
                        timeZone: "Asia/Kolkata",
                      },
                    )}
                  </strong>
                  <Icon code={d.weather_code} />
                  <span>
                    {label(d.temp_max, "°")} / {label(d.temp_min, "°")}
                  </span>
                  <small>{d.rain == null ? "—" : d.rain + " mm"}</small>
                </div>
              ))}
            </div>
          ) : (
            <p>{t("No forecast available.", "సూచన అందుబాటులో లేదు.")}</p>
          )}
          <button
            className="plain"
            aria-expanded={risk}
            onClick={() => showRisk(!risk)}
          >
            <Waves size={21} />
            {t("Flood screening", "వరద అంచనా")}
            <CaretDown />
          </button>
          {risk && (
            <div role="status">
              {info.loading ? (
                t("Checking…", "చూస్తున్నాం…")
              ) : info.data?.score != null ? (
                <>
                  <strong>{info.data.score} / 100</strong> · Open-Meteo / GloFAS
                  · {new Date(info.data.updated).toLocaleString(locale)}
                </>
              ) : (
                t("Insufficient data", "సమాచారం సరిపోదు")
              )}
              <p>
                {t(
                  "Experimental estimate. Follow official IMD warnings first.",
                  "ప్రయోగాత్మక అంచనా. ముందుగా IMD హెచ్చరికలను అనుసరించండి.",
                )}
              </p>
            </div>
          )}
        </section>
      )}
    </>
  );
}
