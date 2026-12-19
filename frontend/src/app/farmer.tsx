"use client";
import Link from "next/link";
import { useContext, useState, useEffect } from "react";
import {
  Plant,
  Warning,
  Drop,
  House,
  Phone,
  CloudRain,
  Mountains,
  Waves,
  Info,
} from "@phosphor-icons/react";
import { Field, Bars } from "./visuals";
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
import { active, api, feedback, User, Weather, Entry, Farm, coefficient, need } from "./lib";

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
    te = useContext(Language),
    { data: w, state } = useData<Weather>(
      "weather?lat=" + f.lat + "&lon=" + f.lon,
      "weather",
    );
  const advice = useData<Entry[]>("advice", "advice");
  const empty = t("Unavailable", "అందుబాటులో లేదు");
  const unit = (v: number | null | undefined, u: string) =>
    v == null ? empty : v + " " + u;
  const source = w && (
    <small>
      Open-Meteo {w.score != null ? "· GloFAS" : ""} ·{" "}
      {t("Last updated", "చివరి నవీకరణ")} {new Date(w.updated).toLocaleString()}
    </small>
  );
  const current = w?.current;
  const risk = w?.score == null ? empty : w.score + " / 100";
  const suggestion = advice.data?.[0];
  const kc = coefficient(f)?.toFixed(2);
  const irrigation = w?.days.map((d) => ({ ...d, rain: need(d, f) })) || [];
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
            {t("Request crop advice", "పంట సలహా కోరండి")}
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
      <Hero user={user} />
      <Explore />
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
      </Cards>
      </>
    );
  if (path === "/weather")
    return (
      <Cards>
        <Card title={t("Rain forecast, mm", "వర్ష సూచన, మి.మీ.")}>
          {state || (w?.days.length ? <Bars days={w.days} te={te} /> : empty)}
        </Card>
        <Card title={t("Now", "ఇప్పుడు")}>
          {state || (
            <div className="stats">
              <Stat
                title={t("Temperature", "ఉష్ణోగ్రత")}
                value={unit(current?.temperature_2m, "°C")}
              />
              <Stat
                title={t("Wind", "గాలి")}
                value={unit(current?.wind_speed_10m, "km/h")}
              />
            </div>
          )}
        </Card>
        <Card title={t("Rain map", "వర్ష పటం")}>
          <Field point={f} place={f.village} farm />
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
    );
  if (path === "/water")
    return (
      <Cards>
        <Card title={t("Irrigation need, mm", "సాగునీటి అవసరం, మి.మీ.")}>
          {state ||
            (irrigation.some((d) => d.rain != null) ? (
              <>
                <Bars days={irrigation} te={te} />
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
          <Row
            icon={<Waves size={20} />}
            title={t("Reservoir level", "జలాశయ స్థాయి")}
            detail={empty}
          />
          <Row
            icon={<Drop size={20} />}
            title={t("Groundwater depth", "భూగర్భ జల లోతు")}
            detail={empty}
          />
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
            {t("Request review", "సమీక్ష కోరండి")}
          </Link>
        </Card>
      </Cards>
    );
  return (
    <Cards>
      <Card title={t("Risk map", "ప్రమాద పటం")}>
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
export function Crops({ user }: { user: User }) {
  const t = useText(),
    { data = [], state } = useData<Entry[]>("advice", "advice"),
    [index, set] = useState(0),
    a = useAction(),
    r = data[index];
  return (
    <Cards>
      <Card title={t("Suggested for this season", "ఈ కాలానికి సూచనలు")}>
        {state ||
          (!data.length
            ? t("No approved recommendations", "ఆమోదించిన సిఫార్సులు లేవు")
            : data.map((v, i) => (
                <button key={v.id} className="plain" onClick={() => set(i)}>
                  <Plant size={20} />
                  {v.crop} · {v.confidence}
                </button>
              )))}
      </Card>
      <Card title={t("Why", "కారణం") + " " + (r?.crop || "")}>
        {r ? (
          <>
            <p>{t(r.en, r.te)}</p>
            <p>{r.reason}</p>
            <p>
              {t("Risks", "ప్రమాదాలు")} · {r.risks}
            </p>
            <small>
              {r.source} · {r.at}
            </small>
            <Rate id={r.id} user={user} />
          </>
        ) : (
          t(
            "Request an officer review for your field.",
            "మీ పొలం కోసం అధికారి సమీక్ష కోరండి.",
          )
        )}
      </Card>
      <Card title={t("Officer review", "అధికారి సమీక్ష")}>
        <button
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
          {t("Request review", "సమీక్ష కోరండి")}
        </button>
        {a.notice}
      </Card>
    </Cards>
  );
}
export function Assistant() {
  const [q, ask] = useState(""),
    [answer, set] = useState(""),
    t = useText(),
    a = useAction();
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
            "Answers use forecasts and approved advice.",
            "జవాబులకు వాతావరణ అంచనాలు, ఆమోదించిన సలహాలు ఉపయోగిస్తాం.",
          )
        )}
        {a.notice}
      </Card>
      <Card title={t("Message", "సందేశం")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const text = String(new FormData(e.currentTarget).get("text"));
            ask(text);
            set("");
            void a.run(async () =>
              set(
                (
                  await api<{ text: string }>("ask", "POST", {
                    text,
                    lang: t("en", "te"),
                  })
                ).text,
              ),
            );
          }}
        >
          <Input
            name="text"
            label={t("Type in Telugu or English", "తెలుగు లేదా ఇంగ్లీషులో రాయండి")}
          />
          <small>
            {t(
              "Questions may be processed by IBM watsonx.",
              "ప్రశ్నలను IBM watsonx ప్రాసెస్ చేయవచ్చు.",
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
      <Card title={t("Track and forecast path", "తుఫాను మార్గం")}>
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
