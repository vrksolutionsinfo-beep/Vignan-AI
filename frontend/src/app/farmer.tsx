"use client";
import Link from "next/link";
import { useContext, useState, useEffect } from "react";
import {
  Plant,
  CalendarCheck,
  Notebook,
  Bank,
  Warning,
  Drop,
  House,
  Phone,
  CloudRain,
  Mountains,
  Waves,
  Info,
  Crosshair,
  MapPin,
  ArrowClockwise,
} from "@phosphor-icons/react";
import { Field, Bars, WeatherMapStudio, weatherMeta } from "./visuals";
import { CropLogo } from "./crop-logo";
import {
  Cards,
  Card,
  Input,
  Stat,
  Row,
  Language,
  useAction,
  useText,
  useData,
} from "./ui";
import { Hero, Explore, TopPrice } from "./growth";
import {usePlaceName} from "./place-name";
import { Planner } from "./planner";
import { FloodGauge } from "./intel";
import { active, api, feedback, User, Weather, WeatherMapData, Entry, Farm, coefficient, need, netLitres } from "./lib";

export function Rate({ user, id }: { user: User; id: number }) {
  const t = useText(),
    { run, notice } = useAction();
  return (
    <>
      <select
        aria-label="Feedback"
        defaultValue=""
        onChange={(e) => {
          const rating = e.target.value;
          void run(
            async () => {
              await feedback(id, user.key, rating);
            },
            navigator.onLine
              ? t("Saved", "భద్రపరిచాం")
              : t("Queued offline", "నెట్ వచ్చినప్పుడు పంపుతాం"),
          );
        }}
      >
        <option disabled value="">
          {t("Was this useful?", "ఉపయోగపడిందా?")}
        </option>
        {[
          ["useful", "Useful", "అవును"],
          ["incorrect", "Incorrect", "సరికాదు"],
          ["unclear", "Unclear", "అస్పష్టం"],
        ].map(([k, en, te]) => (
          <option key={k} value={k}>
            {t(en, te)}
          </option>
        ))}
      </select>
      {notice}
    </>
  );
}
export function AlertText({ a }: { a: Entry }) {
  const t = useText();
  return (
    <div className="stack">
      <div className={a.severity}>
        <Row
          icon={<Warning size={20} />}
          title={
            t(
              a.severity,
              (
                {
                  Warning: "హెచ్చరిక",
                  Danger: "ప్రమాదం",
                  Advisory: "సూచన",
                } as Record<string, string>
              )[a.severity],
            ) +
            " · " +
            a.district +
            " / " +
            a.mandals.join(", ")
          }
          detail={t(a.en, a.te)}
        />
      </div>
      <strong>{t(a.action, a.actionTe)}</strong>
      <small>
        {a.source} · {t("Issued", "జారీ")}{" "}
        {new Date(a.issued || a.at).toLocaleString()} ·{" "}
        {t("Valid until", "గడువు")} {new Date(a.until).toLocaleString()}
      </small>
    </div>
  );
}
export function Alerts({ user, home = false }: { user: User; home?: boolean }) {
  const t = useText(),
    { data = [], state, retry } = useData<Entry[]>("alerts", "alerts"),
    { run, notice, busy } = useAction();
  const pending = data.filter((a) => active(a) && !a.ack),
    earlier = data.filter((a) => !active(a) || a.ack);
  const [id, select] = useState(0),
    item = pending.find((a) => a.id === id) || pending[0];
  const ack = item && (
    <button
      disabled={busy}
      onClick={() =>
        void run(
          async () => {
            await api("alerts/" + item.id + "/ack", "POST");
            retry();
          },
          t("Acknowledged", "స్వీకరించారు"),
        )
      }
    >
      {t("Acknowledge alert", "స్వీకరించాను")}
    </button>
  );
  const card = (
    <Card title={t("Active alert", "ప్రస్తుత హెచ్చరిక")}>
      {state ||
        (item ? (
          <div className="stack">
            {pending.length > 1 && (
              <select
                aria-label="Alert"
                value={item.id}
                onChange={(e) => select(Number(e.target.value))}
              >
                {pending.map((a) => (
                  <option key={a.id} value={a.id}>
                    {t(a.en, a.te)}
                  </option>
                ))}
              </select>
            )}
            <AlertText a={item} />
            {home ? (
              ack
            ) : (
              <>
                <Rate user={user} id={item.id} />
                {!item.opened && (
                  <button
                    className="plain"
                    onClick={() =>
                      void run(async () => {
                        await api("alerts/" + item.id + "/read", "POST");
                        retry();
                      })
                    }
                  >
                    {t("Mark as read", "చదివాను")}
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          <p>{t("No pending alerts", "పెండింగ్ హెచ్చరికలు లేవు")}</p>
        ))}
      <small>
        {t("Official feed not connected.", "అధికారిక సేవ అనుసంధానం కాలేదు.")}
      </small>
      {notice}
    </Card>
  );
  return home ? (
    card
  ) : (
    <Cards>
      {card}
      <Card title={t("Earlier", "గత సూచనలు")}>
        {!earlier.length && t("No earlier alerts", "గత సూచనలు లేవు")}
        {earlier.map((a) => (
          <details key={a.id}>
            <summary>
              {t(a.en, a.te)} ·{" "}
              {a.ack
                ? t("Acknowledged", "స్వీకరించారు")
                : t("Expired", "గడువు ముగిసింది")}
            </summary>
            <AlertText a={a} />
            <Rate user={user} id={a.id} />
          </details>
        ))}
      </Card>
      <Card title={t("Response", "స్పందన")}>
        {ack || t("Nothing to acknowledge", "స్పందన అవసరం లేదు")}
      </Card>
    </Cards>
  );
}
export function FarmPage({
  path,
  user,
  f,
}: {
  path: string;
  user: User;
  f: Farm;
}) {
  const t = useText(),
    te = useContext(Language);
  const [tracking, setTracking] = useState(false);
  const [liveGps, setLiveGps] = useState<{
    lat: number;
    lon: number;
    accuracy?: number;
  } | null>(null);
  const [gpsError, setGpsError] = useState("");

  useEffect(() => {
    if (!tracking || typeof navigator === "undefined" || !navigator.geolocation) return;
    const applyPos = (pos: GeolocationPosition) => {
      setGpsError("");
      const nextLat = Number(pos.coords.latitude.toFixed(4));
      const nextLon = Number(pos.coords.longitude.toFixed(4));
      setLiveGps((prev) => {
        if (
          prev &&
          Math.abs(prev.lat - nextLat) < 0.002 &&
          Math.abs(prev.lon - nextLon) < 0.002
        ) {
          return { ...prev, accuracy: pos.coords.accuracy };
        }
        return {
          lat: nextLat,
          lon: nextLon,
          accuracy: pos.coords.accuracy,
        };
      });
    };
    // Instant coarse/cached fix first so the map locates the user immediately
    navigator.geolocation.getCurrentPosition(
      applyPos,
      () => {},
      { enableHighAccuracy: false, timeout: 4000, maximumAge: 60000 },
    );
    const id = navigator.geolocation.watchPosition(
      applyPos,
      (err) => {
        setGpsError(
          err.code === 1
            ? t(
                "Location permission denied. Using saved farm location.",
                "స్థాన అనుమతి నిరాకరించబడింది. పొలం స్థానం ఉపయోగిస్తున్నాము.",
              )
            : t(
                "Unable to get live GPS. Using saved farm location.",
                "లైవ్ GPS అందలేదు. పొలం స్థానం ఉపయోగిస్తున్నాము.",
              ),
        );
        setTracking(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 15000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [tracking, t]);

  const gpsName=usePlaceName(tracking?liveGps:null,te);
  const activeLat = tracking && liveGps ? liveGps.lat : f.lat;
  const activeLon = tracking && liveGps ? liveGps.lon : f.lon;

  const { data: w, state, retry: retryWeather } = useData<Weather>(
      "weather?lat=" + activeLat + "&lon=" + activeLon,
      "weather",
    );
  const weatherMap = useData<WeatherMapData>(
    path === "/weather" ? "weather-map?lat=" + activeLat + "&lon=" + activeLon : "",
    "weather-map",
  );
  const advice = useData<Entry[]>("advice", "advice");
  const empty = t("Unavailable", "అందుబాటులో లేదు");
  const unit = (v: number | null | undefined, u: string) =>
    v == null ? empty : v + " " + u;
  const source = w && (
    <small>
      {w.days.length ? "Open-Meteo" : w.source} {w.score != null ? "· GloFAS" : ""} ·{" "}
      {t("Last updated", "చివరి నవీకరణ")} {new Date(w.updated).toLocaleString()}
    </small>
  );
  const current = w?.current;
  const risk = w?.score == null ? empty : w.score + " / 100";
  const suggestion = advice.data?.[0];
  const kc = coefficient(f)?.toFixed(2);
  const irrigation = w?.days.map((d) => ({ ...d, rain: need(d, f) })) || [];
  const [area, setArea] = useState("");
  const next = (
    <>
      {suggestion ? (
        <Row
          icon={<Plant size={20} />}
          title={t(suggestion.en, suggestion.te)}
          detail={suggestion.source + " · " + suggestion.at}
        />
      ) : (
        advice.state || (
          <Link prefetch={false} href="/crops" className="row">
            <Plant size={20} />
            {t("Plan my crop", "పంట ప్రణాళిక")}
          </Link>
        )
      )}
      <Link prefetch={false} className="row" href="/water">
        <Drop size={20} />
        {t("Water management", "నీటి నిర్వహణ")}
      </Link>
    </>
  );
  if (path === "/home")
    return (
      <>

      <Cards>
        <Alerts user={user} home />
        <Card title={t("Today", "ఈ రోజు")}>
          {state || (
            <>
              <div className="stats">
                <Stat
                  title={t("Temperature", "ఉష్ణోగ్రత")}
                  value={unit(current?.temperature_2m, "°C")}
                />
                <Stat
                  title={t("Rain expected", "వర్ష సూచన")}
                  value={unit(w?.days[0]?.rain, "mm")}
                />
                <Stat
                  title={t("Humidity", "తేమ")}
                  value={unit(current?.relative_humidity_2m, "%")}
                />
                <Stat
                  title={t("Flood risk estimate", "వరద అంచనా")}
                  value={
                    <Link prefetch={false} href="/flood-risk">
                      {risk}
                    </Link>
                  }
                />
              </div>
              {source}
            </>
          )}
        </Card>
        <Card title={t("Next actions", "తదుపరి పనులు")}>
          {next}
          <TopPrice user={user} />
          <div className="actions">
            <Link prefetch={false} href="/cyclone">
              {t("Cyclones", "తుఫానులు")}
            </Link>
            <Link prefetch={false} href="/assistant">
              {t("Ask Vignan AI", "Vignan AIని అడగండి")}
            </Link>
          </div>
        </Card>
        <Card title={t("Season plan", "సీజన్ ప్రణాళిక")}>
          <p>{f.crop} · {f.village}</p>
          <Link prefetch={false} className="row" href="/calendar"><CalendarCheck size={20}/>{t("Review field tasks","పొలం పనులు చూడండి")}</Link>
          <Link prefetch={false} className="row" href="/ledger"><Notebook size={20}/>{t("Record income or expenses","ఆదాయం లేదా ఖర్చులు నమోదు చేయండి")}</Link>
          <Link prefetch={false} className="row" href="/schemes"><Bank size={20}/>{t("Find government schemes","ప్రభుత్వ పథకాలు చూడండి")}</Link>
        </Card>
      </Cards>
      <Explore />
      <Hero user={user}/>
      </>
    );
  if (path === "/weather") {
    const curRain = current?.rain ?? current?.precipitation;
    const cond = weatherMeta(current?.weather_code, curRain, te);
    return (
      <>
        <div className="wx-loc-bar">
          <div className="wx-loc-meta">
            <MapPin size={18} weight="duotone" aria-hidden="true" />
            <span>
              {tracking && liveGps
                ? gpsName +
                  ` · ${liveGps.lat.toFixed(3)}, ${liveGps.lon.toFixed(3)}` +
                  (liveGps.accuracy ? ` (±${Math.round(liveGps.accuracy)}m)` : "")
                : `${f.village} (${f.lat.toFixed(3)}, ${f.lon.toFixed(3)})`}
            </span>
          </div>
          <div className="wx-loc-actions">
            <button
              type="button"
              className={tracking ? "wx-gps-btn active" : "secondary wx-gps-btn"}
              aria-pressed={tracking}
              onClick={() => {
                setGpsError("");
                if (tracking) {
                  setTracking(false);
                  return;
                }
                if (!navigator.geolocation) {
                  setGpsError(
                    t("GPS not supported on this device", "ఈ పరికరంలో GPS అందుబాటులో లేదు"),
                  );
                  return;
                }
                setTracking(true);
              }}
            >
              <Crosshair size={18} weight="bold" aria-hidden="true" />
              {tracking
                ? t("Live GPS on", "లైవ్ GPS ఆన్")
                : t("Track my location", "నా స్థానం ట్రాక్ చేయండి")}
            </button>
            <button
              type="button"
              className="secondary wx-refresh-btn"
              aria-label={t("Refresh weather", "వాతావరణం తాజాపరచండి")}
              onClick={() => {
                retryWeather();
                weatherMap.retry();
              }}
            >
              <ArrowClockwise size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        {gpsError && <small role="alert">{gpsError}</small>}
        <WeatherMapStudio
          point={{ lat: activeLat, lon: activeLon }}
          place={gpsName || f.village}
          live={tracking && !!liveGps}
          days={w?.days || []}
          weatherMap={weatherMap.data ?? null}
          te={te}
          onToggleTracking={() => {
            setGpsError("");
            if (tracking) {
              setTracking(false);
              return;
            }
            if (!navigator.geolocation) {
              setGpsError(
                t("GPS not supported on this device", "ఈ పరికరంలో GPS అందుబాటులో లేదు"),
              );
              return;
            }
            setTracking(true);
          }}
          onRefresh={() => {
            retryWeather();
            weatherMap.retry();
          }}
        />
        <Cards>
          <Card title={t("Rain forecast, mm", "వర్ష సూచన, మి.మీ.")}>
            {state || (w?.days.length ? <Bars days={w.days} te={te} /> : empty)}
          </Card>
          <Card title={t("Now", "ఇప్పుడు")}>
            {state || (
              <>
                <p className="wx-now-cond">{cond.label}</p>
                <div className="stats">
                  <Stat
                    title={t("Temperature", "ఉష్ణోగ్రత")}
                    value={unit(current?.temperature_2m, "°C")}
                  />
                  <Stat
                    title={t("Rain now", "ప్రస్తుత వర్షం")}
                    value={unit(curRain, "mm")}
                  />
                  <Stat
                    title={t("Humidity", "తేమ")}
                    value={unit(current?.relative_humidity_2m, "%")}
                  />
                  <Stat
                    title={t("Wind", "గాలి")}
                    value={unit(current?.wind_speed_10m, "km/h")}
                  />
                </div>
              </>
            )}
          </Card>
          <Card title={t("Source", "మూలం")}>
          {state ||
            (w && (
              <>
                {source}
                <p>
                  {t(
                    "Today versus previous 30-day mean",
                    "గత 30 రోజుల సగటుతో పోలిక",
                  )}{" "}
                  · {unit(w.anomaly, "mm")}
                </p>
                {[
                  { key: t("Hourly", "గంటలవారీగా"), list: w.hourly },
                  { key: w.source, list: w.forecast },
                ].map(({ key, list }) => (
                  <details key={key}>
                    <summary>{key}</summary>
                    {list.map((h) => (
                      <p key={h.time}>
                        {h.time.slice(5, 16).replace("T", " ")} IST ·{" "}
                        {unit(h.temp, "°C")} · {unit(h.rain, "mm")}
                      </p>
                    ))}
                  </details>
                ))}
                <details>
                  <summary>{t("Rainfall history", "గత వర్షపాతం")}</summary>
                  {w.past.map((d) => (
                    <p key={d.date}>
                      {d.date} · {unit(d.rain, "mm")}
                    </p>
                  ))}
                </details>
              </>
            ))}
        </Card>
      </Cards>
      </>
    );
  }
  if (path === "/water")
    return (
      <Cards>
        <Card title={t("Irrigation need, mm", "సాగునీటి అవసరం, మి.మీ.")}>
          {state ||
            (irrigation.some((d) => d.rain != null) ? (
              <>
                <Bars days={irrigation} te={te} />
                <label className="field">
                  <span>{t("Field area in hectares", "పొలం విస్తీర్ణం హెక్టార్లలో")}</span>
                  <input type="number" inputMode="decimal" min="0" step="any" value={area} onChange={e => setArea(e.target.value)} />
                </label>
                {area && <div aria-live="polite">
                  {netLitres(1, Number(area)) === null ? t("Enter a positive area", "సున్నా కంటే ఎక్కువ విస్తీర్ణం ఇవ్వండి") :
                    irrigation.map(day => {
                      const litres = day.rain == null ? null : netLitres(day.rain, Number(area));
                      return <p key={day.date}>{day.date} · {litres == null ? empty : litres.toLocaleString("en-IN") + t(" L net deficit", " లీటర్ల నీటి లోటు")}</p>;
                    })}
                  <small>{t("Estimated deficit before delivery losses. This is not a pump schedule.", "నీటి సరఫరా నష్టాలకు ముందు అంచనా లోటు. ఇది పంపు షెడ్యూల్ కాదు.")}</small>
                </div>}
                <small>
                  {t(
                    `${f.crop} · Mid-season estimate. ET₀ × ${kc} minus forecast rain, assuming all rain is usable. Soil storage, runoff and field losses are excluded. Check field moisture before irrigating.`,
                    `${f.crop} · మధ్య దశ అంచనా. ET₀ × ${kc} నుంచి అంచనా వర్షం తీసివేశాం. నేలలో నిల్వ నీరు, ప్రవాహం, నీటి నష్టాలు లెక్కలో లేవు. నీరు పెట్టే ముందు నేల తేమ చూడండి.`,
                  )}{" "}
                  <a href="https://www.fao.org/4/x0490e/x0490e0b.htm">FAO 56</a>
                </small>
              </>
            ) : (
              <p>
                {t(
                  kc ? "Forecast rainfall or reference ET₀ is missing." : "A verified crop-stage coefficient is unavailable. Reference ET₀ is shown below.",
                  kc ? "వర్షపాతం లేదా ET₀ అంచనా లేదు." : "పంట దశ గుణకం అందుబాటులో లేదు. ET₀ వివరాలు క్రింద ఉన్నాయి.",
                )}
              </p>
            ))}
          {source}
        </Card>
        <Card title={t("Water status", "నీటి స్థితి")}>
          <small>{t("Andhra Pradesh monitoring stations. Check the station and reading date before using these observations.", "ఆంధ్రప్రదేశ్ కొలత కేంద్రాలు. కేంద్రం పేరు, తేదీ చూసి వివరాలు వాడండి.")}</small>
          <a className="row" href="https://desweather.ap.gov.in/Realtime/ReservoirData.jsp">
            <Waves size={20} />{t("AP reservoir levels", "జలాశయాల నీటి స్థాయులు")}
          </a>
          <a className="row" href="https://apwrims.ap.gov.in/mis/groundwater">
            <Drop size={20} />{t("AP groundwater dashboard", "భూగర్భ జల వివరాలు")}
          </a>
        </Card>
        <Card title={t("Advice", "సలహా")}>
          {w?.days.map((day) => (
            <p key={day.date}>
              {day.date} · ET₀ {unit(day.et, "mm")} · {t("Rain", "వర్షం")}{" "}
              {unit(day.rain, "mm")}
            </p>
          ))}
          {source}
          <Link prefetch={false} href="/crops" className="plain">
            {t("Plan my crop", "పంట ప్రణాళిక")}
          </Link>
        </Card>
      </Cards>
    );
  return (
    <Cards>
      <Card title={t("Flood Screening Index", "వరద అంచనా సూచిక")}>
        {state || (
          <div className="stack">
            <div style={{ display: "flex", justifyContent: "center", paddingBlock: 8 }}>
              <FloodGauge
                score={w?.score ?? null}
                level={
                  w?.score == null
                    ? "unavailable"
                    : w.score >= 90
                      ? "high"
                      : w.score >= 70
                        ? "elevated"
                        : w.score >= 40
                          ? "watch"
                          : "low"
                }
                te={te}
              />
            </div>
            <div className="intel-factors">
              {w?.factors.map((r, i) => {
                const pct = r.rank == null ? 0 : Math.max(0, Math.min(100, r.rank));
                return (
                  <div className="intel-factor" key={r.name}>
                    <div className="intel-factor-row">
                      <span>{t(r.name, ["వర్ష సూచన", "గత మూడు రోజులు", "నదీ ప్రవాహం"][i])}</span>
                      <strong>
                        {unit(r.value, r.unit)}
                        <small> ({r.weight}%)</small>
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
        )}
      </Card>
      <Card title={t("Risk map", "ప్రమాద పటం")}>
        <a className="row" href="https://mausam.imd.gov.in/responsive/districtWiseWarning.php">{t("Official IMD district warnings", "జిల్లా వాతావరణ హెచ్చరికలు")}</a>
        <Field point={f} place={t("Estimate", "అంచనా") + " · " + risk} farm />
      </Card>
      <Card title={t("Why this estimate", "అంచనా కారణాలు")}>
        {state ||
          w?.factors.map((r, i) => (
            <Row
              key={r.name}
              icon={i === 2 ? <Waves size={20} /> : <CloudRain size={20} />}
              title={t(r.name, ["వర్ష సూచన", "గత మూడు రోజులు", "నదీ ప్రవాహం"][i])}
              detail={
                unit(r.value, r.unit) +
                " · " +
                t("Weight", "బరువు") +
                " " +
                r.weight +
                "% · " +
                t("Rank", "స్థానం") +
                " " +
                (r.rank ?? "?")
              }
            />
          ))}
        <Row
          icon={<Mountains size={20} />}
          title={t(
            "Terrain, distance to water, reservoir, flood extent",
            "భూభాగం, నీటి దూరం, జలాశయం, వరద పరిధి",
          )}
          detail={empty}
        />
        <p>
          {t(
            "Experimental index of rainfall and discharge ranks over the previous month. Flood probability is unknown.",
            "గత నెలతో వర్షం, ప్రవాహం పోల్చిన ప్రయోగాత్మక సూచిక. వరద సంభావ్యత తెలియదు.",
          )}
        </p>
        {source}
      </Card>
      <Card title={t("What to do", "ఏం చేయాలి")}>
        <p>
          {t(
            "Move stored inputs to higher ground.",
            "నిల్వ సామగ్రిని ఎత్తైన ప్రదేశానికి తరలించండి.",
          )}
        </p>
        <p>
          {t(
            "Follow official warnings first.",
            "అధికారిక హెచ్చరికలను ముందుగా పాటించండి.",
          )}
        </p>
      </Card>
    </Cards>
  );
}
type LiveRec = {
  crop: string;
  te: string;
  score: number;
  fit: "High" | "Medium" | "Low";
  water_need: string;
  kc: number;
  market_modal: number | null;
  market_mandis: number;
  reason_en: string;
  reason_te: string;
  risks_en: string;
  risks_te: string;
  source: string;
};
type LiveCrops = {
  season: { en: string; te: string };
  weather: { temp: number | null; rain_7d: number | null; et0_7d: number | null; source: string };
  recommendations: LiveRec[];
};
export function Crops({ user }: { user: User }) {
  const t = useText(),
    te = useContext(Language),
    [gps, setGps] = useState<{ lat: number; lon: number } | null>(null),
    [season, setSeason] = useState(""),
    [soilPick, setSoilPick] = useState<string>(user.farm?.soil || ""),
    [gpsError, setGpsError] = useState(""),
    qs = new URLSearchParams();
  if (gps) {
    qs.set("lat", gps.lat.toFixed(4));
    qs.set("lon", gps.lon.toFixed(4));
  }
  if (season) qs.set("season", season);
  if (soilPick) qs.set("soil", soilPick);
  const query = qs.toString() ? "crops/recommend?" + qs.toString() : "crops/recommend";
  const live = useData<LiveCrops>(query, "crops-live-" + season + (soilPick || "default")),
    { data = [], state } = useData<Entry[]>("advice", "advice"),
    [pick, setPick] = useState(0),
    [index, set] = useState(0),
    a = useAction(),
    recs = live.data?.recommendations || [],
    selected = recs[pick] || recs[0],
    r = data[index];
  const soils = [
    ["Black", "నల్లరేగడి"],
    ["Red", "ఎర్ర నేల"],
    ["Clay", "బంకమన్ను"],
    ["Loam", "లోమ్"],
    ["Sandy", "ఇసుక"],
    ["Alluvial", "ఒండ్రు"],
  ] as const;
  return (
    <div className="crops-shell">
      <Planner te={te} initial={user.farm?.district}/>
      <div className="crops-hero">
        <div className="crops-hero-top">
          <div>
            <span className="crops-pill">
              <Plant size={14} weight="fill" aria-hidden="true" />
              {live.data
                ? t(live.data.season.en + " season", live.data.season.te + " కాలం")
                : t("Live crop recommendations", "లైవ్ పంట సిఫార్సులు")}
            </span>
            <h2>{t("Compare crops for your field", "మీ పొలానికి ఇప్పుడు అనువైన పంటలు")}</h2>
          </div>
          {live.data?.weather && (
            <div className="crops-weather-strip">
              {live.data.weather.temp !== null && (
                <span>{live.data.weather.temp.toFixed(1)}°C</span>
              )}
              {live.data.weather.rain_7d !== null && (
                <span>{live.data.weather.rain_7d} mm / 7d</span>
              )}
              <small>{live.data.weather.source}</small>
            </div>
          )}
        </div>
        <div className="crops-controls">
          <button
            type="button"
            className="secondary crops-gps-btn"
            onClick={() => {
              setGpsError("");
              if (!navigator.geolocation) {
                setGpsError(t("GPS not supported on this device", "ఈ పరికరంలో GPS అందుబాటులో లేదు"));
                return;
              }
              navigator.geolocation.getCurrentPosition(
                (p) => setGps({ lat: p.coords.latitude, lon: p.coords.longitude }),
                () => setGpsError(t("Allow location permission to use live GPS", "లైవ్ GPS కోసం స్థాన అనుమతి ఇవ్వండి")),
                { timeout: 12000 },
              );
            }}
          >
            <Crosshair size={18} weight="bold" aria-hidden="true" />
            {gps
              ? t("Live GPS active", "లైవ్ GPS యాక్టివ్") + ` (${gps.lat.toFixed(2)}, ${gps.lon.toFixed(2)})`
              : t("Use my live GPS location", "నా లైవ్ GPS స్థానం వాడండి")}
          </button>
          <div className="crops-soil-chips" role="group" aria-label={t("Select soil type", "నేల రకం ఎంచుకోండి")}>
            <span className="crops-soil-label">
              <MapPin size={15} weight="duotone" aria-hidden="true" />
              {t("Soil", "నేల")}:
            </span>
            {soils.map(([en, teName]) => (
              <button
                type="button"
                key={en}
                className={
                  soilPick.toLowerCase().includes(en.toLowerCase())
                    ? "onboard-chip active"
                    : "onboard-chip"
                }
                onClick={() => setSoilPick(en)}
              >
                {t(en, teName)}
              </button>
            ))}
          </div>
        </div>
        {gpsError && <small role="alert">{gpsError}</small>}
      </div>

      <Cards>
        <Card title={t("Seasonal comparison", "సీజన్ పంటల పోలిక")}>
          <label className="field">
            <span>{t("Planning season", "సాగు కాలం")}</span>
            <select value={season} onChange={e => {setSeason(e.target.value); setPick(0);}}>
              <option value="">{t("Current season", "ప్రస్తుత కాలం")}</option>
              <option value="Kharif">{t("Kharif · Jun–Oct", "ఖరీఫ్ · జూన్–అక్టోబర్")}</option>
              <option value="Rabi">{t("Rabi · Nov–Feb", "రబీ · నవంబర్–ఫిబ్రవరి")}</option>
              <option value="Zaid">{t("Zaid · Mar–May", "వేసవి · మార్చి–మే")}</option>
            </select>
          </label>
          <small>{t("Scores rank options for comparison. Confirm local planting dates and water availability. Other seasons exclude today’s weather and prices.", "స్కోర్లు పంటల పోలికకు మాత్రమే. స్థానికంగా విత్తే తేదీలు, నీటి లభ్యత చూడండి. ఇతర సీజన్లకు నేటి వాతావరణం, ధరలు వాడము.")}</small>
          {live.state || (
            <div className="crops-rec-list">
              {recs.map((c, i) => (
                <button
                  type="button"
                  key={c.crop}
                  className={i === pick ? "crop-rec-btn active" : "crop-rec-btn"}
                  onClick={() => setPick(i)}
                >
                  <div className="crop-rec-main">
                    <CropLogo name={c.crop} size={38} />
                    <div>
                      <strong>{te ? c.te : c.crop}</strong>
                      <small>
                        {t("Water", "నీరు")}: {c.water_need}
                        {c.market_modal ? ` · ₹${Math.round(c.market_modal)}/qtl` : ""}
                      </small>
                    </div>
                  </div>
                  <span className={`crop-score fit-${c.fit.toLowerCase()}`}>
                    {c.score}/100
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card title={selected ? (te ? selected.te : selected.crop) + " · " + t("Why this crop", "ఎందుకు ఈ పంట") : t("Why", "కారణం")}>
          {selected ? (
            <div className="crop-detail-box">
              <p>{te ? selected.reason_te : selected.reason_en}</p>
              <div className="warnbox">
                <strong>{t("Risks to watch", "గమనించాల్సిన ప్రమాదాలు")}: </strong>
                {te ? selected.risks_te : selected.risks_en}
              </div>
              <small>
                {selected.source} · FAO 56 Kc {selected.kc.toFixed(2)}
                {selected.market_mandis > 0 &&
                  ` · ${selected.market_mandis} ${t("live mandis", "లైవ్ మండీలు")}`}
              </small>
              <div className="crop-quick-links">
                <Link className="row" href="/water">
                  {t("Check irrigation demand", "నీటి అవసరం చూడండి")}
                </Link>
                <Link className="row" href={"/market/item?c=" + encodeURIComponent(selected.crop)}>
                  {t("View mandi prices", "మండి ధరలు చూడండి")}
                </Link>
                <Link className="row" href="/doctor">
                  {t("Compare crop symptoms", "పంట లక్షణాలు పోల్చండి")}
                </Link>
              </div>
            </div>
          ) : (
            t(
              "Compare the expected rainfall with your water supply. Check field moisture and record your next inspection in the calendar.",
              "అంచనా వర్షాన్ని మీ నీటి వనరుతో పోల్చండి. నేల తేమ పరిశీలించి తదుపరి తనిఖీని క్యాలెండర్‌లో నమోదు చేయండి.",
            )
          )}
        </Card>

        <Card title={t("Field plan", "పొలం ప్రణాళిక")}>
          <p>{user.farm?.crop} · {user.farm?.stage} · {user.farm?.soil} · {user.farm?.water}</p>
          <Link className="row" href="/calendar">{t("Schedule field work", "పొలం పనులు నమోదు చేయండి")}</Link>
          <Link className="row" href="/onboarding">{t("Update crop or soil details", "పంట లేదా నేల వివరాలు మార్చండి")}</Link>
        </Card>

        <Card title={t("Officer-approved advisories (optional)", "అధికారి ఆమోదించిన సూచనలు (ఐచ్ఛికం)")}>
          {state ||
            (!data.length ? (
              <p className="muted">
                {t(
                  "No officer review requested yet. Seasonal comparisons above work automatically.",
                  "ఇంకా అధికారి సమీక్ష కోరలేదు. పై లైవ్ సిఫార్సులు స్వయంచాలకంగా పనిచేస్తాయి.",
                )}
              </p>
            ) : (
              <>
                {data.map((v, i) => (
                  <button key={v.id} className="plain" onClick={() => set(i)}>
                    <Plant size={20} />
                    {v.crop} · {v.confidence}
                  </button>
                ))}
                {r && (
                  <div style={{ marginTop: 10 }}>
                    <p>{t(r.en, r.te)}</p>
                    <p>{r.reason}</p>
                    <small>{r.source} · {r.at}</small>
                    <Rate id={r.id} user={user} />
                  </div>
                )}
              </>
            ))}
          <button
            className="secondary"
            style={{ marginTop: 10 }}
            disabled={a.busy}
            onClick={() =>
              void a.run(
                async () => {
                  await api("review", "POST");
                },
                t("Review requested", "సమీక్ష కోరారు"),
              )
            }
          >
            {t("Request optional officer review", "ఐచ్ఛిక అధికారి సమీక్ష కోరండి")}
          </button>
          {a.notice}
        </Card>
      </Cards>
    </div>
  );
}
export function Assistant() {
  const [q, ask] = useState(""),
    [answer, set] = useState(""),
    t = useText(),
    a = useAction();
  const [destination, go] = useState("");
  function send(text: string) {
    if (!text.trim() || a.busy) return;
    ask(text);
    set("");
    go("");
    void a.run(async () => {
      const result = await api<{text: string; href?: string}>("ask", "POST", {
        text, lang: t("en", "te"),
      });
      set(result.text);
      if (["/calendar", "/water", "/doctor", "/market", "/crops"].includes(result.href || "")) go(result.href || "");
    });
  }
  return (
    <Cards>
      <Card title={t("You", "మీరు")}>
        {q || t("Type in Telugu or English", "తెలుగు లేదా ఇంగ్లీషులో రాయండి")}
      </Card>
      <Card title="Vignan AI">
        {a.busy ? (
          <div className="skeleton" />
        ) : (
          answer ||
          t(
            "Ask about a crop symptom, your last photo check, field tasks or the rain forecast.",
            "పంట లక్షణాలు, చివరి ఫోటో పరీక్ష, పొలం పనులు లేదా వర్ష సూచన గురించి అడగండి.",
          )
        )}
        {destination && <Link className="row" href={destination}>
          {destination === "/crops" ? t("Compare seasonal crops", "సీజన్ పంటలను పోల్చండి") :
            destination === "/doctor" ? t("Open Crop Doctor", "పంట వైద్యుడు తెరవండి") :
            destination === "/calendar" ? t("Open calendar", "క్యాలెండర్ తెరవండి") :
            destination === "/water" ? t("Check water needs", "నీటి అవసరం చూడండి") : t("Compare prices", "ధరలు పోల్చండి")} →
        </Link>}
        {a.notice}
      </Card>
      <Card title={t("Message", "సందేశం")}>
        <div style={{display:"flex", flexWrap:"wrap", gap:8}}>
          {[t("What should I plant?", "ఏ పంట వేయాలి?"), t("My farm", "నా పొలం"), t("Yield history", "దిగుబడి చరిత్ర"), t("Rain forecast", "వర్ష సూచన"), t("My last scan", "చివరి పరీక్ష"),
            t("Open tasks", "పనులు"), t("Water needs", "నీటి అవసరం")].map(prompt =>
            <button type="button" className="secondary" key={prompt} disabled={a.busy}
              onClick={() => send(prompt)}>{prompt}</button>)}
        </div>
        <form onSubmit={e => {
          e.preventDefault();
          send(String(new FormData(e.currentTarget).get("text") || ""));
        }}>
          <Input
            name="text"
            label={t("Type in Telugu or English", "తెలుగు లేదా ఇంగ్లీషులో రాయండి")}
          />
          <small>
            {t(
              "Photo matches are experimental. Cloud answers require optional IBM setup.",
              "ఫోటో పోలికలు ప్రయోగాత్మకం. క్లౌడ్ జవాబులకు ఐచ్ఛిక IBM అమరిక అవసరం.",
            )}
          </small>
          <button disabled={a.busy}>{t("Send", "పంపండి")}</button>
        </form>
      </Card>
    </Cards>
  );
}
type Storm = {
  id: string;
  name: string;
  points: { lat: number; lon: number; time: string; wind: string }[];
};
export function Cyclone() {
  const t = useText(),
    [history, set] = useState(false),
    [index, select] = useState(0),
    [step, seek] = useState<number | null>(null);
  const { data, state } = useData<{ tracks: Storm[]; updated: string }>(
    "cyclones?historical=" + history,
  );
  const storm = data?.tracks[index],
    p = storm?.points[step ?? storm.points.length - 1];
  return (
    <Cards>
      <Card title={t("Recorded cyclone tracks", "నమోదైన తుఫాను మార్గాలు")}>
        <a className="row" href="https://mausam.imd.gov.in/responsive/districtWiseWarning.php">{t("Official IMD district warnings", "జిల్లా వాతావరణ హెచ్చరికలు")}</a>
        <select
          aria-label="Archive"
          value={String(history)}
          onChange={(e) => {
            select(0);
            seek(null);
            set(e.target.value === "true");
          }}
        >
          <option value="false">{t("Active archive", "ప్రస్తుత రికార్డులు")}</option>
          <option value="true">{t("Historical replay", "గత తుఫానులు")}</option>
        </select>
        {state ||
          (storm && p ? (
            <>
              <select
                aria-label="Cyclone"
                onChange={(e) => {
                  select(Number(e.target.value));
                  seek(null);
                }}
                value={index}
              >
                {data?.tracks.map((s, i) => (
                  <option key={s.id} value={i}>
                    {s.name} · {s.id}
                  </option>
                ))}
              </select>
              <Field point={p} path={storm.points} place={p.time} />
              <input
                type="range"
                aria-label="Track time"
                min={0}
                max={storm.points.length - 1}
                value={step ?? storm.points.length - 1}
                onChange={(e) => seek(Number(e.target.value))}
              />
              <p>
                {p.time} · {p.wind || "?"} kn
              </p>
            </>
          ) : (
            t("No matching tracks", "మార్గాలు లేవు")
          ))}
        <small>NOAA IBTrACS · {data?.updated}</small>
      </Card>
      <Card title={t("Status", "స్థితి")}>
        {t(
          "Official feed not connected. Forecast path unavailable.",
          "అధికారిక సేవ అందుబాటులో లేదు. అంచనా మార్గం లేదు.",
        )}
      </Card>
      <Card title={t("Prepare early", "ముందుగా సిద్ధం అవ్వండి")}>
        <Row
          icon={<House size={20} />}
          title={t("Secure equipment", "పరికరాలు భద్రపరచండి")}
          detail={t("Tie down pumps and sheets", "పంపులు, షీట్లు కట్టండి")}
        />
        <Row
          icon={<Phone size={20} />}
          title={t("Keep phone charged", "ఫోన్ ఛార్జ్ చేయండి")}
          detail={t("Save local helpline numbers", "స్థానిక సహాయ నంబర్లు సేవ్ చేయండి")}
        />
      </Card>
    </Cards>
  );
}
