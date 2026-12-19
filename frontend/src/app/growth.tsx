"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Camera,
  Storefront,
  CloudRain,
  Drop,
  Plant,
  Waves,
  Wind,
  CalendarCheck,
  Wallet,
  Bank,
  ChatsCircle,
  Bell,
  Leaf,
  Bug,
  Flask,
  Info,
  SealCheck,
  Trash,
  Warning,
  SpeakerHigh,
  FirstAidKit,
  MapPin,
  Download,
} from "@phosphor-icons/react";
import { Card, Cards, Input, Row, Stat, Language, useAction, useData, useText } from "./ui";
import { api, upload, User } from "./lib";

// ----------------------------------------------------------------- shared helpers
const money = (v: number) => "Rs " + Math.round(v).toLocaleString("en-IN");
export function useQuery(name: string) {
  const [value, set] = useState<string | null>(null);
  useEffect(() => {
    queueMicrotask(() => set(new URLSearchParams(location.search).get(name) || ""));
  }, [name]);
  return value;
}
function Series({ labels, values, title }: { labels: string[]; values: number[]; title: string }) {
  const el = useRef<HTMLDivElement>(null),
    te = useContext(Language);
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    import("echarts").then((lib) => {
      if (disposed || !el.current) return;
      const chart = lib.init(el.current),
        css = getComputedStyle(document.documentElement);
      chart.setOption({
        animationDuration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200,
        grid: { top: 16, left: 6, right: 6, bottom: 28 },
        tooltip: { trigger: "axis" },
        xAxis: {
          type: "category",
          axisTick: { show: false },
          axisLine: { show: false },
          axisLabel: { color: css.getPropertyValue("--muted"), interval: "auto" },
          data: labels,
        },
        yAxis: { type: "value", show: false, scale: true },
        series: [
          {
            type: "bar",
            barWidth: "60%",
            data: values.map((value, i) => ({
              value,
              itemStyle: {
                borderRadius: 5,
                color: css.getPropertyValue(i % 2 ? "--green" : "--blue"),
              },
            })),
          },
        ],
      });
      const observer = new ResizeObserver(() => chart.resize());
      observer.observe(el.current);
      cleanup = () => {
        observer.disconnect();
        chart.dispose();
      };
    });
    return () => {
      disposed = true;
      cleanup();
    };
  }, [labels, values]);
  return (
    <>
      <div ref={el} style={{ height: 150 }} role="img" aria-label={title} />
      <details>
        <summary>{te ? "పట్టిక" : "Data table"}</summary>
        <table className="tbl">
          <tbody>
            {labels.map((l, i) => (
              <tr key={l + i}>
                <td>{l}</td>
                <td>{values[i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
function Empty({ en, te }: { en: string; te: string }) {
  const t = useText();
  return <p className="muted">{t(en, te)}</p>;
}

// ----------------------------------------------------------------- home: hero, explore
type Promo = {
  id: number;
  title_en: string;
  title_te: string;
  body_en: string;
  body_te: string;
  cta_en: string;
  cta_te: string;
  url: string;
  theme: "blue" | "green" | "aqua";
  sponsor: string;
  crop: string;
};
const promoIcon = (url: string) =>
  url.startsWith("/doctor") ? <Camera size={34} /> : url.startsWith("/market") ? <Storefront size={34} /> : url.startsWith("/calendar") ? <CalendarCheck size={34} /> : <Leaf size={34} />;
export function Hero({ user }: { user: User }) {
  const t = useText(),
    te = useContext(Language),
    { data } = useData<Promo[]>("promos", "promos"),
    [index, setIndex] = useState(0),
    [paused, setPaused] = useState(false),
    track = useRef<HTMLDivElement>(null);
  const crop = user.farm?.crop.toLowerCase();
  const slides = useMemo(
    () => (data || []).filter((p) => !p.crop || p.crop.toLowerCase() === crop),
    [data, crop],
  );
  const go = (i: number) => {
    const el = track.current;
    if (!el || !slides.length) return;
    const n = (i + slides.length) % slides.length;
    el.scrollTo({ left: n * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setIndex(n);
  };
  useEffect(() => {
    if (paused || slides.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => go(index + 1), 6500);
    return () => clearInterval(timer);
  });
  useEffect(() => {
    const p = slides[index];
    if (!p) return;
    let seen = "";
    try {
      seen = sessionStorage.getItem("promo" + p.id) || "";
      if (!seen) sessionStorage.setItem("promo" + p.id, "1");
    } catch {
      /* Session storage disabled */
    }
    if (!seen) void api("promos/" + p.id + "/view", "POST").catch(() => {});
  }, [slides, index]);
  const hour = new Date().getHours();
  const hello =
    hour < 12 ? t("Good morning", "శుభోదయం") : hour < 17 ? t("Good afternoon", "శుభ మధ్యాహ్నం") : t("Good evening", "శుభ సాయంత్రం");
  return (
    <div className="hero" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="greet">
        <strong>
          {hello}, {user.name.split(" ")[0]}
        </strong>
        {user.farm && (
          <small>
            {user.farm.village} · {user.farm.crop}
          </small>
        )}
      </div>
      {slides.length > 0 && (
        <>
          <div
            className="slides"
            ref={track}
            role="region"
            aria-roledescription="carousel"
            aria-label={t("Announcements", "ప్రకటనలు")}
            onScroll={(e) => {
              const el = e.currentTarget;
              const n = Math.round(el.scrollLeft / el.clientWidth);
              if (n !== index) setIndex(n);
            }}
          >
            {slides.map((p, i) => (
              <article className="slide" data-theme={p.theme} style={{ "--banner": "url(/" + (p.url.startsWith("/doctor") ? "crop" : p.theme === "blue" ? "water" : "farm") + ".webp)" } as React.CSSProperties} key={p.id} aria-label={i + 1 + " / " + slides.length}>
                <div className="slidetext">
                  <span className="tag">{p.sponsor ? t("Ad", "ప్రకటన") + " · " + p.sponsor : "Vignan AI"}</span>
                  <h2>{te ? p.title_te : p.title_en}</h2>
                  <p>{te ? p.body_te : p.body_en}</p>
                  {p.url.startsWith("https://") ? (
                    <a
                      className="primary"
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      onClick={() => void api("promos/" + p.id + "/click", "POST").catch(() => {})}
                    >
                      {te ? p.cta_te : p.cta_en}
                    </a>
                  ) : (
                    <Link
                      prefetch={false}
                      className="primary"
                      href={p.url}
                      onClick={() => void api("promos/" + p.id + "/click", "POST").catch(() => {})}
                    >
                      {te ? p.cta_te : p.cta_en}
                    </Link>
                  )}
                </div>
                <div className="slideicon" aria-hidden="true">
                  {promoIcon(p.url)}
                </div>
              </article>
            ))}
          </div>
          {slides.length > 1 && (
            <div className="dots" role="group" aria-label={t("Choose announcement", "ప్రకటన ఎంచుకోండి")}>
              {slides.map((p, i) => (
                <button key={p.id} className="plain" aria-label={String(i + 1)} aria-current={i === index} onClick={() => go(i)} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
const tiles = [
  ["/doctor", "Crop Doctor", "Crop Doctor", Camera],
  ["/market", "Market prices", "మార్కెట్ ధరలు", Storefront],
  ["/weather", "Weather", "వాతావరణం", CloudRain],
  ["/water", "Water", "నీరు", Drop],
  ["/crops", "Crops", "పంటలు", Plant],
  ["/flood-risk", "Flood risk", "వరద", Waves],
  ["/cyclone", "Cyclone", "తుఫాను", Wind],
  ["/calendar", "Calendar", "క్యాలెండర్", CalendarCheck],
  ["/ledger", "Ledger", "ఖాతా", Wallet],
  ["/schemes", "Schemes", "పథకాలు", Bank],
  ["/assistant", "Assistant", "సహాయకుడు", ChatsCircle],
  ["/alerts", "Alerts", "సూచనలు", Bell],
] as const;
export function Explore() {
  const t = useText();
  return (
    <section>
      <h2>{t("Explore", "అన్వేషించండి")}</h2>
      <div className="tiles">
        {tiles.map(([url, en, te, Icon]) => (
          <Link prefetch={false} href={url} key={url} className="tile">
            <span className="tileicon">
              <Icon size={24} />
            </span>
            {t(en, te)}
          </Link>
        ))}
      </div>
    </section>
  );
}
export function TopPrice({ user }: { user: User }) {
  const t = useText(),
    crop = user.farm?.crop || "",
    { data } = useData<{ items: { name: string; te: string | null; modal: number }[] }>(crop ? "market/commodities?q=" + encodeURIComponent(crop.split(" ")[0]) : "");
  const top = data?.items[0];
  if (!top) return null;
  return (
    <Link prefetch={false} className="row" href={"/market/item?c=" + encodeURIComponent(top.name)}>
      <Storefront size={20} />
      <div>
        {top.name} · {money(top.modal)} {t("per quintal", "క్వింటాల్‌కు")}
        <small>{t("Wholesale mandi price. See details", "టోకు మండి ధర. వివరాలు చూడండి")}</small>
      </div>
    </Link>
  );
}

// ----------------------------------------------------------------- notices
type Notice = { id: number; en: string; te: string; state: string; at: string };
export function Notices() {
  const t = useText(),
    te = useContext(Language),
    { data } = useData<{ unread: number; items: Notice[] }>("notices", "notices");
  useEffect(() => {
    if (data?.unread) void api("notices/read", "POST").catch(() => {});
  }, [data?.unread]);
  if (!data?.items.length) return null;
  return (
    <section>
      <h2>{t("Updates", "కొత్త సమాచారం")}</h2>
      {data.items.slice(0, 8).map((n) => (
        <Row key={n.id} icon={<Bell size={20} />} title={te ? n.te : n.en} detail={new Date(n.at).toLocaleString()} />
      ))}
    </section>
  );
}

// ----------------------------------------------------------------- crop doctor
type Possibility = { label: string; prob: number };
type Guidance = {
  id: number;
  name_en: string;
  name_te: string | null;
  cause: string;
  part: string;
  symptoms_en: string;
  symptoms_te: string | null;
  lookalikes: string;
  conditions: string;
  spread: string;
  damage: string;
  severity_notes: string;
  cultural_en: string[];
  cultural_te: string[] | null;
  organic_en: string[];
  organic_te: string[] | null;
  chemical: { active: string; product_class: string; dose: string; interval: string; phi_days: number | null; source: string }[];
  prevention_en: string[];
  prevention_te: string[] | null;
  expert_when: string;
  sources: { title: string; publisher: string; year: string }[];
  te_reviewed: boolean;
  reviewed: string;
};
type Check = {
  id: number;
  state: "result" | "unsure" | "review" | "answered";
  at: string;
  crop: string;
  photos: string[];
  top3: Possibility[];
  label: string | null;
  reason: string | null;
  weather: { humidity: number | null; rain3: number; updated: string } | null;
  evidence?: { recorded: string; lat: number | null; lon: number | null; weather: { humidity: number | null; rain3: number } | null };
  officer?: { label: string; severity: string; note_en: string; note_te: string; by: string; at: string };
  guidance?: Guidance | null;
  model?: string;
  feedback?: { correct: boolean };
};
const pretty = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
export function Doctor({ user }: { user: User }) {
  const t = useText(),
    router = useRouter(),
    a = useAction(),
    [files, setFiles] = useState<File[]>([]),
    [error, setError] = useState(""),
    history = useData<Check[]>("doctor/checks", "doctor-history");
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  return (
    <Cards>
      <Card title={t("Scan your crop", "మీ పంటను పరిశీలించండి")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            f.delete("images");
            files.forEach((x) => f.append("images", x));
            if (!files.length) return setError(t("Add at least one photo", "కనీసం ఒక ఫోటో జోడించండి"));
            setError("");
            void a.run(async () => {
              const r = await upload<Check>("doctor/checks", f);
              router.push("/doctor/result?id=" + r.id);
            });
          }}
        >
          <label className="drop">
            <Camera size={40} />
            <strong>{t("Take a photo or upload one", "ఫోటో తీయండి లేదా అప్‌లోడ్ చేయండి")}</strong>
            <small>{t("Close view of one affected leaf. Up to 3 photos.", "ప్రభావిత ఆకు దగ్గరి ఫోటో. గరిష్ఠం 3 ఫోటోలు.")}</small>
            <input
              className="sr"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              multiple
              aria-label={t("Choose photos", "ఫోటోలు ఎంచుకోండి")}
              onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))}
            />
          </label>
          {previews.length > 0 && (
            <div className="thumbs">
              {previews.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt={t("Selected photo ", "ఎంచుకున్న ఫోటో ") + (i + 1)} />
              ))}
            </div>
          )}
          <Input label={t("Crop", "పంట")} name="crop" value={user.farm?.crop} />
          <Input label={t("Notes (optional)", "గమనికలు (ఐచ్ఛికం)")} name="notes" optional />
          <label className="check">
            <input type="checkbox" name="consent" value="true" />
            <span>{t("Allow photo use to improve Vignan AI", "Vignan AI మెరుగుదలకు ఫోటో వాడకానికి అనుమతి")}</span>
          </label>
          <small>{t("Photos are deleted when you delete your account. If you do not allow use, they are never used for training.", "మీరు ఖాతా తొలగిస్తే ఫోటోలు తొలగుతాయి. అనుమతి ఇవ్వకపోతే శిక్షణకు వాడరు.")}</small>
          <button disabled={a.busy}>{a.busy ? t("Checking…", "పరిశీలిస్తోంది…") : t("Check my crop", "నా పంటను పరిశీలించండి")}</button>
          {error && <p role="alert">{error}</p>}
          {a.notice}
        </form>
      </Card>
      <Card title={t("Tips for a clear result", "స్పష్టమైన ఫలితానికి సూచనలు")}>
        <p>{t("Use daylight. Avoid shadows.", "పగటి వెలుతురులో తీయండి. నీడ వద్దు.")}</p>
        <p>{t("Fill the frame with the leaf.", "ఫోటోలో ఆకు నిండుగా ఉండాలి.")}</p>
        <p>{t("Take a second photo of the whole plant.", "మొక్క మొత్తం రెండో ఫోటో తీయండి.")}</p>
      </Card>
      <Card title={t("Recent checks", "ఇటీవలి పరిశీలనలు")}>
        {history.state ||
          (history.data?.length ? (
            history.data.slice(0, 8).map((c) => (
              <Link prefetch={false} className="row" key={c.id} href={"/doctor/result?id=" + c.id}>
                <Leaf size={20} />
                <div>
                  {c.crop} · {statusText(c, t)}
                  <small>{new Date(c.at).toLocaleDateString()}</small>
                </div>
              </Link>
            ))
          ) : (
            <Empty en="No checks yet." te="ఇంకా పరిశీలనలు లేవు." />
          ))}
      </Card>
    </Cards>
  );
}
function statusText(c: Check, t: (en: string, te: string) => string) {
  if (c.state === "answered") return pretty(c.officer?.label || "") + " · " + t("officer", "అధికారి");
  if (c.state === "result") return pretty(c.label || "");
  if (c.state === "unsure") return t("Not sure", "ఖచ్చితంగా తెలియదు");
  return t("Waiting for officer", "అధికారి కోసం వేచి ఉంది");
}
function List({ items }: { items: string[] }) {
  return (
    <ul className="plainlist">
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}
export function Result() {
  const t = useText(),
    te = useContext(Language),
    id = useQuery("id"),
    { data: c, state, retry } = useData<Check>(id ? "doctor/checks/" + id : ""),
    a = useAction();
  if (id === "") return <Empty en="No result selected." te="ఫలితం ఎంచుకోలేదు." />;
  if (!c) return <>{state}</>;
  const g = c.guidance,
    label = c.state === "answered" ? c.officer?.label : c.label,
    pick = (en: string[] | undefined, tl: string[] | null | undefined) => (te && tl?.length ? tl : en || []);
  const speak = () => {
    if (!("speechSynthesis" in window) || !g) return;
    const text = [te && g.name_te ? g.name_te : g.name_en, te && g.symptoms_te ? g.symptoms_te : g.symptoms_en, ...pick(g.cultural_en, g.cultural_te)].join(". ");
    const u = new SpeechSynthesisUtterance(text);
    u.lang = te ? "te-IN" : "en-IN";
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  };
  return (
    <Cards>
      <Card title={t("Your photo", "మీ ఫోటో")}>
        <div className="thumbs">
          {c.photos.map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p} src={"/api/doctor/images/" + p} alt={t("Crop photo ", "పంట ఫోటో ") + (i + 1)} />
          ))}
        </div>
        <small>
          {c.crop} · {t("Checked", "పరిశీలించింది")} {new Date(c.at).toLocaleString()}
        </small>
      </Card>
      {(c.state === "result" || c.state === "answered") && label ? (
        <Card title={t("Most likely", "ఎక్కువ అవకాశం")}>
          <div className="stats">
            <Stat title={t("Problem", "సమస్య")} value={g ? (te && g.name_te) || g.name_en : pretty(label)} />
            {c.state === "result" ? (
              <Stat title={t("Confidence", "నమ్మకం")} value={Math.round((c.top3[0]?.prob || 0) * 100) + "%"} />
            ) : (
              <Stat title={t("Severity", "తీవ్రత")} value={c.officer?.severity} />
            )}
          </div>
          {c.state === "answered" && (
            <p>
              <SealCheck size={18} /> {t("Confirmed by an agriculture officer", "వ్యవసాయ అధికారి నిర్ధారించారు")}
              {" · "}
              {te && c.officer?.note_te ? c.officer.note_te : c.officer?.note_en}
            </p>
          )}
          {c.weather && c.weather.humidity != null && (
            <small>
              {t("Humidity now", "ప్రస్తుత తేమ")} {c.weather.humidity}% · {t("Rain next 3 days", "3 రోజుల వర్షం")} {c.weather.rain3} mm
            </small>
          )}
        </Card>
      ) : (
        <Card title={c.state === "unsure" ? t("Not sure", "ఖచ్చితంగా తెలియదు") : t("An officer will review", "అధికారి పరిశీలిస్తారు")}>
          <p>
            {c.state === "unsure"
              ? t("The photo is unclear or does not match a known problem well enough. Retake it in daylight, or ask an officer.", "ఫోటో స్పష్టంగా లేదు లేదా తెలిసిన సమస్యకు సరిపోలలేదు. వెలుతురులో మళ్లీ తీయండి లేదా అధికారిని అడగండి.")
              : c.reason === "not_ready"
                ? t("Crop Doctor is still learning this crop. Your photo has gone to an agriculture officer.", "ఈ పంటను Crop Doctor ఇంకా నేర్చుకుంటోంది. మీ ఫోటో వ్యవసాయ అధికారికి వెళ్లింది.")
                : t("Your photo has gone to an agriculture officer. You will get a notification with the reply.", "మీ ఫోటో వ్యవసాయ అధికారికి వెళ్లింది. సమాధానం వచ్చినప్పుడు తెలియజేస్తాము.")}
          </p>
          <Link prefetch={false} className="primary" href="/doctor">
            {t("Take another photo", "మరో ఫోటో తీయండి")}
          </Link>
        </Card>
      )}
      {c.state === "result" && c.top3.length > 1 && (
        <Card title={t("Other possibilities", "ఇతర అవకాశాలు")}>
          {c.top3.slice(1).map((p) => (
            <Row key={p.label} icon={<Bug size={20} />} title={pretty(p.label)} detail={Math.round(p.prob * 100) + "%"} />
          ))}
        </Card>
      )}
      {g ? (
        <>
          <Card title={t("What it is", "ఇది ఏమిటి")}>
            <p>{te && g.symptoms_te ? g.symptoms_te : g.symptoms_en}</p>
            {g.cause && <p>{t("Cause", "కారణం")}: {g.cause}</p>}
            {g.conditions && <p>{t("Worse when", "ఎప్పుడు ఎక్కువ")}: {g.conditions}</p>}
            {g.spread && <p>{t("How it spreads", "ఎలా వ్యాపిస్తుంది")}: {g.spread}</p>}
            {g.damage && <p>{t("If untreated", "చికిత్స చేయకపోతే")}: {g.damage}</p>}
            {g.lookalikes && <p>{t("Do not confuse with", "వీటితో కలపకండి")}: {g.lookalikes}</p>}
            {!te || g.te_reviewed ? null : <small>{t("", "తెలుగు అనువాదం ఇంకా సమీక్షించలేదు. ఇంగ్లీష్ చూపిస్తున్నాము.")}</small>}
            <button className="secondary" onClick={speak}>
              <SpeakerHigh size={20} /> {t("Read aloud", "చదివి వినిపించు")}
            </button>
          </Card>
          <Card title={t("What to do", "ఏం చేయాలి")}>
            {pick(g.cultural_en, g.cultural_te).length > 0 && (
              <>
                <Row icon={<Plant size={20} />} title={t("Field practices", "పొలంలో చర్యలు")} />
                <List items={pick(g.cultural_en, g.cultural_te)} />
              </>
            )}
            {pick(g.organic_en, g.organic_te).length > 0 && (
              <>
                <Row icon={<Leaf size={20} />} title={t("Natural methods", "సహజ పద్ధతులు")} />
                <List items={pick(g.organic_en, g.organic_te)} />
              </>
            )}
            {g.chemical.length > 0 && (
              <>
                <Row icon={<Flask size={20} />} title={t("Chemical options", "రసాయన ఎంపికలు")} />
                {g.chemical.map((x) => (
                  <p key={x.active}>
                    <strong>{x.active}</strong> {x.product_class && "(" + x.product_class + ")"} · {x.dose}
                    {x.interval && " · " + x.interval}
                    {x.phi_days != null && " · " + t("Wait before harvest", "కోతకు ముందు వేచి ఉండాలి") + " " + x.phi_days + " " + t("days", "రోజులు")}
                    <small>{t("Source", "మూలం")}: {x.source}</small>
                  </p>
                ))}
                <p className="warn">
                  <Warning size={18} /> {t("Read and follow the product label. Wear protective clothing. Keep away from children and water sources.", "ఉత్పత్తి లేబుల్ చదివి పాటించండి. రక్షణ దుస్తులు ధరించండి. పిల్లలు, నీటి వనరులకు దూరంగా ఉంచండి.")}
                </p>
              </>
            )}
            {g.expert_when && <p>{t("Call an expert if", "నిపుణుడిని సంప్రదించండి")}: {g.expert_when}</p>}
          </Card>
          {pick(g.prevention_en, g.prevention_te).length > 0 && (
            <Card title={t("Prevention", "నివారణ")}>
              <List items={pick(g.prevention_en, g.prevention_te)} />
              <small>
                {g.sources.map((s) => s.title + ", " + s.publisher + " " + s.year).join(" · ")} · {t("Reviewed", "సమీక్ష")} {new Date(g.reviewed).toLocaleDateString()}
              </small>
            </Card>
          )}
        </>
      ) : (
        (c.state === "result" || c.state === "answered") && (
          <Card title={t("Guidance", "మార్గదర్శకం")}>
            <p>{t("No expert-approved guidance for this problem yet. Ask an agriculture officer before treating.", "ఈ సమస్యకు నిపుణులు ఆమోదించిన మార్గదర్శకం ఇంకా లేదు. చికిత్సకు ముందు వ్యవసాయ అధికారిని అడగండి.")}</p>
          </Card>
        )
      )}
      {c.state !== "answered" && c.state !== "review" && (
        <Card title={t("Was this correct?", "ఇది సరైనదేనా?")}>
          <div className="actions">
            <button className="secondary" disabled={a.busy} onClick={() => void a.run(async () => { await api("doctor/checks/" + c.id + "/feedback", "POST", { correct: true }); retry(); }, t("Thank you", "ధన్యవాదాలు"))}>
              {t("Yes, this matches", "అవును, సరిపోయింది")}
            </button>
            <button className="secondary" disabled={a.busy} onClick={() => void a.run(async () => { await api("doctor/checks/" + c.id + "/feedback", "POST", { correct: false }); retry(); }, t("Thank you. An officer can review it.", "ధన్యవాదాలు. అధికారి పరిశీలించవచ్చు."))}>
              {t("No, it is something else", "కాదు, వేరే సమస్య")}
            </button>
          </div>
          {a.notice}
        </Card>
      )}
      <Card title={t("Need help?", "సహాయం కావాలా?")}>
        <button disabled={a.busy} onClick={() => void a.run(async () => { await api("doctor/checks/" + c.id + "/officer", "POST"); }, t("Sent to an agriculture officer", "వ్యవసాయ అధికారికి పంపాము"))}>
          <FirstAidKit size={20} /> {t("Ask an agriculture officer", "వ్యవసాయ అధికారిని అడగండి")}
        </button>
        <button
          className="secondary"
          disabled={a.busy}
          onClick={() =>
            void a.run(async () => {
              const pos = await new Promise<GeolocationPosition | null>((ok) =>
                navigator.geolocation ? navigator.geolocation.getCurrentPosition(ok, () => ok(null), { timeout: 8000 }) : ok(null),
              );
              await api("doctor/checks/" + c.id + "/evidence", "POST", { lat: pos?.coords.latitude ?? null, lon: pos?.coords.longitude ?? null });
              retry();
            }, t("Damage recorded", "నష్టం నమోదైంది"))
          }
        >
          <MapPin size={20} /> {t("Record crop damage evidence", "పంట నష్టం ఆధారం నమోదు")}
        </button>
        {c.evidence && (
          <div className="evidence">
            <small>
              {t("Recorded", "నమోదు")} {new Date(c.evidence.recorded).toLocaleString()}
              {c.evidence.lat != null && " · " + c.evidence.lat.toFixed(4) + ", " + c.evidence.lon?.toFixed(4)}
              {c.evidence.weather?.humidity != null && " · " + t("Humidity", "తేమ") + " " + c.evidence.weather.humidity + "%"}
            </small>
            <button className="secondary" onClick={() => window.print()}>
              <Download size={20} /> {t("Print or save as PDF", "ప్రింట్ లేదా PDFగా భద్రపరచండి")}
            </button>
            <small>{t("This is a record, not an insurance claim.", "ఇది రికార్డు మాత్రమే, బీమా క్లెయిమ్ కాదు.")}</small>
          </div>
        )}
        {a.notice}
      </Card>
    </Cards>
  );
}

// ----------------------------------------------------------------- market
type Commodity = { name: string; te: string | null; day: string; markets: number; modal: number };
type Meta = { configured: boolean; updated: string | null; day: string | null; note: string };
type PriceRow = { market: string; district: string; variety: string; min: number; max: number; modal: number; nearby: boolean };
export function useUnit() {
  const prefs = useData<{ pinned: string[]; unit: "kg" | "quintal" }>("prefs", "prefs"),
    a = useAction();
  const unit = prefs.data?.unit || "kg";
  const fmt = (v: number) => (unit === "kg" ? "Rs " + (v / 100).toFixed(1) + " / kg" : money(v) + " / qtl");
  const toggle = () => void a.run(async () => { await api("prefs", "PUT", { pinned: prefs.data?.pinned || [], unit: unit === "kg" ? "quintal" : "kg" }); prefs.retry(); });
  return { unit, fmt, toggle, prefs, busy: a.busy };
}
function Freshness({ m }: { m?: Meta }) {
  const t = useText();
  if (!m) return null;
  return (
    <small>
      {t("Wholesale mandi price", "టోకు మండి ధర")} · {m.day ? t("Latest data", "తాజా సమాచారం") + " " + m.day : ""} · {t("Your selling price can differ.", "మీ అమ్మకం ధర వేరుగా ఉండవచ్చు.")}
    </small>
  );
}
function NotConnected() {
  const t = useText();
  return (
    <Card title={t("Price feed not connected", "ధరల ఫీడ్ అనుసంధానం కాలేదు")}>
      <p>{t("No prices have been loaded yet. The administrator needs to add the data.gov.in key. Prices appear after the next daily update.", "ఇంకా ధరలు లోడ్ కాలేదు. నిర్వాహకుడు data.gov.in కీ జోడించాలి. తదుపరి రోజువారీ నవీకరణ తర్వాత ధరలు కనిపిస్తాయి.")}</p>
    </Card>
  );
}
export function Market({ user }: { user: User }) {
  const t = useText(),
    te = useContext(Language),
    [q, setQ] = useState(""),
    list = useData<{ items: Commodity[] } & Meta>("market/commodities?q=" + encodeURIComponent(q), "market-" + q),
    u = useUnit(),
    farmCrop = (user.farm?.crop || "").toLowerCase();
  const items = list.data?.items || [];
  const mine = items.filter((i) => farmCrop && (i.name.toLowerCase().includes(farmCrop.split(" ")[0]) || (u.prefs.data?.pinned || []).includes(i.name)));
  const row = (i: Commodity) => (
    <Link prefetch={false} className="row" key={i.name} href={"/market/item?c=" + encodeURIComponent(i.name)}>
      <Plant size={20} />
      <div>
        {te && i.te ? i.te + " · " : ""}
        {i.name}
        <small>
          {u.fmt(i.modal)} · {i.markets} {t("mandis", "మండీలు")}
        </small>
      </div>
    </Link>
  );
  return (
    <Cards>
      <Card title={t("Find a crop", "పంట వెతకండి")}>
        <form onSubmit={(e) => e.preventDefault()}>
          <input aria-label={t("Search crop or vegetable", "పంట లేదా కూరగాయ వెతకండి")} placeholder={t("Search crop or vegetable", "పంట లేదా కూరగాయ వెతకండి")} value={q} maxLength={40} onChange={(e) => setQ(e.target.value)} />
        </form>
        <button className="secondary" onClick={u.toggle} disabled={u.busy}>
          {t("Show prices per", "ధరలు చూపించు")} {u.unit === "kg" ? t("quintal", "క్వింటాల్") : t("kg", "కిలో")}
        </button>
        <Link prefetch={false} className="row" href="/market/alerts">
          <Bell size={20} />
          {t("Price alerts", "ధర హెచ్చరికలు")}
        </Link>
      </Card>
      {list.data && !list.data.configured && <NotConnected />}
      {mine.length > 0 && <Card title={t("Your crops", "మీ పంటలు")}>{mine.map(row)}</Card>}
      <Card title={t("Today near you", "ఈ రోజు మీ దగ్గర")}>
        {list.state || (items.length ? items.slice(0, 40).map(row) : <Empty en="No prices found." te="ధరలు కనిపించలేదు." />)}
        <Freshness m={list.data} />
        {list.data?.updated && <small>{t("Last updated", "చివరి నవీకరణ")} {new Date(list.data.updated).toLocaleString()}</small>}
      </Card>
    </Cards>
  );
}
export function PriceDetail({ user }: { user: User }) {
  const t = useText(),
    te = useContext(Language),
    name = useQuery("c"),
    district = user.farm?.district || "",
    prices = useData<{ rows: PriceRow[]; stale: boolean } & Meta>(name ? "market/prices?commodity=" + encodeURIComponent(name) + "&district=" + encodeURIComponent(district) : ""),
    trend = useData<{ series: { day: string; modal: number }[]; position: string | null; msp: { price: number; year: string; source: string; season: string }[] }>(name ? "market/trend?commodity=" + encodeURIComponent(name) + "&days=30" : ""),
    u = useUnit(),
    a = useAction(),
    [dir, setDir] = useState<"above" | "below">("above");
  if (name === "") return <Empty en="No crop selected." te="పంట ఎంచుకోలేదు." />;
  const best = prices.data?.rows[0];
  const labels = (trend.data?.series || []).map((s) => s.day.slice(5));
  const values = (trend.data?.series || []).map((s) => (u.unit === "kg" ? Math.round(s.modal) / 100 : Math.round(s.modal)));
  const position = trend.data?.position;
  return (
    <Cards>
      <Card title={name || ""}>
        {prices.state || (
          <>
            {best ? (
              <div className="stats">
                <Stat title={t("Modal price", "సాధారణ ధర")} value={u.fmt(best.modal)} />
                <Stat title={t("Lowest", "తక్కువ")} value={u.fmt(best.min)} />
                <Stat title={t("Highest", "ఎక్కువ")} value={u.fmt(best.max)} />
                <Stat title={t("Mandis", "మండీలు")} value={prices.data?.rows.length} />
              </div>
            ) : (
              <Empty en="No prices for this crop." te="ఈ పంటకు ధరలు లేవు." />
            )}
            {prices.data?.stale && <p role="status">{t("Prices are older than 3 days.", "ధరలు 3 రోజుల కంటే పాతవి.")}</p>}
            <Freshness m={prices.data} />
            <button className="secondary" onClick={u.toggle} disabled={u.busy}>
              {t("Show per", "చూపించు")} {u.unit === "kg" ? t("quintal", "క్వింటాల్") : t("kg", "కిలో")}
            </button>
          </>
        )}
      </Card>
      <Card title={t("30-day trend", "30 రోజుల ధోరణి")}>
        {trend.state || (labels.length ? <Series labels={labels} values={values} title={name || ""} /> : <Empty en="Not enough days of data yet." te="ఇంకా తగినన్ని రోజుల సమాచారం లేదు." />)}
        {position && (
          <p>
            {position === "higher" ? t("Higher than the 30-day average.", "30 రోజుల సగటు కంటే ఎక్కువ.") : position === "lower" ? t("Lower than the 30-day average.", "30 రోజుల సగటు కంటే తక్కువ.") : t("Close to the 30-day average.", "30 రోజుల సగటుకు దగ్గరగా ఉంది.")}{" "}
            <small>{t("This is information, not a guarantee or advice to sell.", "ఇది సమాచారం మాత్రమే, హామీ కాదు, అమ్మమని సలహా కాదు.")}</small>
          </p>
        )}
        {trend.data?.msp.map((m) => (
          <Row key={m.year} icon={<Info size={20} />} title={t("Minimum support price", "కనీస మద్దతు ధర") + ": " + money(m.price) + " " + t("per quintal", "క్వింటాల్‌కు")} detail={m.season + " " + m.year + " · " + m.source} />
        ))}
      </Card>
      <Card title={t("Mandis", "మండీలు")}>
        {prices.data?.rows.slice(0, 15).map((r) => (
          <Row key={r.market + r.variety} icon={<Storefront size={20} />} title={r.market + (r.nearby ? " · " + t("your district", "మీ జిల్లా") : "")} detail={r.district + " · " + u.fmt(r.modal) + (r.variety ? " · " + r.variety : "")} />
        ))}
      </Card>
      <Card title={t("Price alert", "ధర హెచ్చరిక")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const raw = Number(f.get("target"));
            void a.run(async () => {
              await api("market/alerts", "POST", { commodity: name, district: String(f.get("district") || ""), direction: dir, target: u.unit === "kg" ? raw * 100 : raw });
            }, t("Alert saved", "హెచ్చరిక భద్రపరిచాము"));
          }}
        >
          <select aria-label={t("Direction", "దిశ")} value={dir} onChange={(e) => setDir(e.target.value as "above" | "below")}>
            <option value="above">{t("Alert me when price is above", "ధర దీని కంటే పైన ఉన్నప్పుడు తెలపండి")}</option>
            <option value="below">{t("Alert me when price is below", "ధర దీని కంటే కింద ఉన్నప్పుడు తెలపండి")}</option>
          </select>
          <label className="field">
            <span>{u.unit === "kg" ? t("Rs per kg", "కిలోకు రూ.") : t("Rs per quintal", "క్వింటాల్‌కు రూ.")}</span>
            <input name="target" type="number" step="0.1" min="0.1" required aria-label={u.unit === "kg" ? "Rs per kg" : "Rs per quintal"} placeholder={u.unit === "kg" ? t("Rs per kg", "కిలోకు రూ.") : t("Rs per quintal", "క్వింటాల్‌కు రూ.")} />
          </label>
          <input name="district" defaultValue={district} aria-label={t("District (optional)", "జిల్లా (ఐచ్ఛికం)")} placeholder={t("District (optional)", "జిల్లా (ఐచ్ఛికం)")} />
          <button disabled={a.busy}>{t("Save alert", "హెచ్చరిక భద్రపరచండి")}</button>
          {a.notice}
        </form>
      </Card>
    </Cards>
  );
}
type PAlert = { id: number; commodity: string; district: string; direction: "above" | "below"; target: number; hit?: string };
export function PriceAlerts() {
  const t = useText(),
    list = useData<PAlert[]>("market/alerts", "market-alerts"),
    a = useAction(),
    [dir, setDir] = useState<"above" | "below">("above");
  const waiting = list.data?.filter((x) => !x.hit) || [],
    hit = list.data?.filter((x) => x.hit) || [];
  return (
    <Cards>
      <Card title={t("Active alerts", "చురుకైన హెచ్చరికలు")}>
        {list.state ||
          (waiting.length ? (
            waiting.map((x) => (
              <div className="row" key={x.id}>
                <Bell size={20} />
                <div>
                  {x.commodity} {x.direction === "above" ? t("above", "పైన") : t("below", "కింద")} {money(x.target)}
                  <small>{x.district || t("All districts", "అన్ని జిల్లాలు")} · {t("per quintal", "క్వింటాల్‌కు")}</small>
                </div>
                <button className="plain" aria-label={t("Delete alert", "హెచ్చరిక తొలగించండి")} style={{ width: 44 }} onClick={() => void a.run(async () => { await api("market/alerts/" + x.id, "DELETE"); list.retry(); })}>
                  <Trash size={20} />
                </button>
              </div>
            ))
          ) : (
            <Empty en="No active alerts." te="చురుకైన హెచ్చరికలు లేవు." />
          ))}
      </Card>
      <Card title={t("New alert", "కొత్త హెచ్చరిక")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void a.run(async () => {
              await api("market/alerts", "POST", { commodity: String(f.get("commodity")), district: String(f.get("district") || ""), direction: dir, target: Number(f.get("target")) });
              list.retry();
            }, t("Alert saved", "హెచ్చరిక భద్రపరిచాము"));
          }}
        >
          <Input label={t("Crop name as shown in prices", "ధరల్లో కనిపించే పంట పేరు")} name="commodity" />
          <Input label={t("District (optional)", "జిల్లా (ఐచ్ఛికం)")} name="district" optional />
          <select aria-label={t("Direction", "దిశ")} value={dir} onChange={(e) => setDir(e.target.value as "above" | "below")}>
            <option value="above">{t("Above", "పైన")}</option>
            <option value="below">{t("Below", "కింద")}</option>
          </select>
          <Input label={t("Target, Rs per quintal", "లక్ష్యం, క్వింటాల్‌కు రూ.")} name="target" type="number" />
          <button disabled={a.busy}>{t("Create alert", "హెచ్చరిక సృష్టించండి")}</button>
          {a.notice}
        </form>
      </Card>
      <Card title={t("Triggered", "వచ్చినవి")}>
        {hit.length ? hit.map((x) => <Row key={x.id} icon={<SealCheck size={20} />} title={x.commodity + " " + (x.direction === "above" ? t("above", "పైన") : t("below", "కింద")) + " " + money(x.target)} detail={x.hit} />) : <Empty en="Nothing triggered yet." te="ఇంకా ఏదీ రాలేదు." />}
      </Card>
    </Cards>
  );
}
