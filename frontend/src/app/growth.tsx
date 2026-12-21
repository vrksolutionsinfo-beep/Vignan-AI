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
  ArrowUpRight,
  MagnifyingGlass,
  ArrowsDownUp,
} from "@phosphor-icons/react";
import { Card, Cards, Input, Row, Stat, Language, useAction, useData, useText } from "./ui";
import { api, upload, User } from "./lib";
import { CropLogo } from "./crop-logo";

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
            type: "line",
            symbolSize: 7,
            lineStyle: {color:"#397926",width:3},
            itemStyle: {color:"#397926"},
            areaStyle: {color:"#b6de67",opacity:0.35},
            data: values,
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
  if (!slides.length) return null;
  return (
    <div className="hero" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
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
              <article className="slide" data-theme={p.theme} style={{ "--banner": "url(/" + (p.url.startsWith("/doctor") ? "hero-community" : p.theme === "blue" ? "hero-flood" : "hero-intelligence") + ".webp)" } as React.CSSProperties} key={p.id} aria-label={i + 1 + " / " + slides.length}>
                <div className="slidetext">
                  <span className="tag">{p.sponsor ? t("Ad", "ప్రకటన") + " · " + p.sponsor : "Jalaraksha AI"}</span>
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
    <section className="mobile-explore">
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
    { data } = useData<{ sample?: boolean; items: { name: string; te: string | null; modal: number }[] }>(crop ? "market/commodities?q=" + encodeURIComponent(crop.split(" ")[0]) : "");
  const top = data?.items[0];
  if (!top || data?.sample) return null;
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
  pilot?: boolean;
  publisher?: string;
  url?: string;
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
  pilot?: boolean;
  id: number;
  asked?: string;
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
function FieldGuide({ crop }: { crop?: string }) {
  const t = useText();
  const name = crop?.trim().toLowerCase();
  const rice = !name || ["rice", "paddy", "వరి"].includes(name);
  const tomato = !name || ["tomato", "టమాటా", "టమోటా"].includes(name);
  return (
    <Card title={t("Check symptoms in the field", "పొలంలో లక్షణాలు పరిశీలించండి")}>
      <p>{t("Compare several plants. These clues come from your observations and cannot confirm a diagnosis.", "కొన్ని మొక్కలను పోల్చండి. మీరు గమనించిన లక్షణాలతో మాత్రమే వ్యాధిని నిర్ధారించలేము.")}</p>
      {rice && <details>
        <summary>{t("Rice · Pointed spots with grey centres", "వరి · బూడిద రంగు మధ్యభాగం, కోణాల చివరలు ఉన్న మచ్చలు")}</summary>
        <p>{t("Possible leaf blast. Look for spots that widen in the middle and join into larger patches. Avoid extra nitrogen. Mark affected plants and check nearby leaves tomorrow.", "అగ్గి తెగులు కావచ్చు. మధ్యలో వెడల్పుగా ఉండి కలిసిపోయే మచ్చలను చూడండి. అధిక నత్రజని వేయవద్దు. మొక్కలను గుర్తించి రేపు పక్క ఆకులు చూడండి.")}</p>
        <a href="https://www.agritech.tnau.ac.in/expert_system/paddy/nurserymgmt.html">TNAU · {t("Rice blast", "అగ్గి తెగులు")}</a>
      </details>}
      {tomato && <details>
        <summary>{t("Tomato · Brown rings on older lower leaves", "టమాటా · పాత కింది ఆకులపై గోధుమ వలయాలు")}</summary>
        <p>{t("Possible early blight. Look for rings inside each spot. Water at the base to keep leaves dry. If only a few lower leaves are affected, remove those when dry.", "ముందస్తు ఆకుమాడు తెగులు కావచ్చు. మచ్చలో వలయాలు చూడండి. ఆకులు తడవకుండా మొదలు వద్ద నీరు పోయండి. కొన్ని కింది ఆకులకే ఉంటే అవి పొడిగా ఉన్నప్పుడు తొలగించండి.")}</p>
        <a href="https://extension.colostate.edu/resource/tomato-early-blight/">CSU Extension · {t("Early blight", "ఆకుమాడు తెగులు")}</a>
      </details>}
      <details open={!rice && !tomato}>
        <summary>{t("Other symptoms or crops", "ఇతర లక్షణాలు లేదా పంటలు")}</summary>
        <p>{t("Check both sides of leaves for insects. Compare soil moisture near healthy and affected plants. Note whether damage follows irrigation lines or spreads between plants. Photograph the same patch again tomorrow.", "ఆకు రెండు వైపులా పురుగులు చూడండి. ఆరోగ్యంగా ఉన్న మొక్కల దగ్గర, దెబ్బతిన్న మొక్కల దగ్గర నేల తేమ పోల్చండి. నష్టం నీటి వరుస వెంబడి ఉందా, మొక్కల మధ్య వ్యాపిస్తోందా గమనించండి. రేపు అదే చోట మళ్లీ ఫోటో తీయండి.")}</p>
      </details>
      <small>{t("Avoid spraying based on these clues alone. If damage spreads quickly, seek local diagnostic help promptly.", "ఈ లక్షణాలతో మాత్రమే మందులు పిచికారీ చేయవద్దు. నష్టం వేగంగా వ్యాపిస్తే వెంటనే స్థానిక నిపుణుల సహాయం పొందండి.")}</small>
    </Card>
  );
}

export function Doctor({ user }: { user: User }) {
  const t = useText(),
    router = useRouter(),
    a = useAction(),
    [files, setFiles] = useState<File[]>([]),
    [cropPick, setCropPick] = useState<string>(user.farm?.crop || ""),
    [error, setError] = useState(""),
    coverage = useData<{ pilots: string[]; active: string[] }>("doctor/coverage"),
    history = useData<Check[]>("doctor/checks", "doctor-history");
  const cropNames: Record<string, string> = { Rice:"వరి", Tomato:"టమాటా", Chilli:"మిరప", Cotton:"పత్తి", Groundnut:"వేరుశెనగ", Maize:"మొక్కజొన్న", Apple:"ఆపిల్", Cherry:"చెర్రీ", Grape:"ద్రాక్ష", Peach:"పీచ్", Potato:"బంగాళాదుంప", "Bell pepper":"క్యాప్సికం", Strawberry:"స్ట్రాబెర్రీ" };
  const options = [...new Set([...(coverage.data?.pilots || []), ...(coverage.data?.active || [])])];
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  return (
    <div className="doctor-shell">
      <div className="doctor-hero">
        <div>
          <span className="doctor-pill">
            <Camera size={14} weight="fill" aria-hidden="true" />
            {t("Local image screening", "స్థానిక ఆకు పరీక్ష")}
          </span>
          <h2>{t("Crop Doctor · Instant Leaf Screening", "క్రాప్ డాక్టర్ · తక్షణ ఆకు పరీక్ష")}</h2>
          <p>
            {t(
              "Upload 1 to 3 photos of the same problem. Get a possible match and first steps in English or Telugu. No officer request is needed.",
              "ఒకే సమస్యకు 1 నుండి 3 ఆకు ఫోటోలు పంపండి. సాధ్యమైన పోలిక, తొలి చర్యలు తెలుసుకోండి. అధికారికి పంపాల్సిన అవసరం లేదు.",
            )}
          </p>
        </div>
        {options.length > 0 && (
          <div className="doctor-model-badge">
            <strong>{options.length} {t("supported crops", "పంటలు")}</strong>
            <small>{t("Available for screening", "పరీక్షకు అందుబాటులో ఉన్నాయి")}</small>
          </div>
        )}
      </div>

      <Cards>
        <Card title={t("Scan your crop", "మీ పంటను పరిశీలించండి")}>
          {coverage.state}
          {coverage.data && !options.length && (
            <p>{t("Image analysis unavailable. Check symptoms below without uploading.", "ఫోటో విశ్లేషణ అందుబాటులో లేదు. అప్‌లోడ్ చేయకుండా కింద లక్షణాలు చూడండి.")}</p>
          )}
          <form
            className="doctor-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (files.some(file=>file.size>8388608)) return setError(t("Each photo must be 8 MB or smaller.", "ఒక్కో ఫోటో 8 MB లోపు ఉండాలి."));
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
            <label
              className="drop doctor-drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const chosen = Array.from(e.dataTransfer.files || []).filter((f) =>
                  /^image\/(jpeg|png|webp)$/.test(f.type),
                );
                if (!chosen.length) return;
                setFiles(chosen.length > 3 ? [] : chosen);
                setError(chosen.length > 3 ? t("Choose up to three photos", "మూడు ఫోటోల వరకు ఎంచుకోండి") : "");
              }}
            >
              <span className="doctor-cam-ring">
                <Camera size={32} weight="duotone" />
              </span>
              <strong>{t("Take a photo or upload leaf image", "ఫోటో తీయండి లేదా ఆకు చిత్రం అప్‌లోడ్ చేయండి")}</strong>
              <small>{t("Close view of one affected leaf · Up to 3 photos (JPG/PNG)", "ప్రభావిత ఆకు దగ్గరి ఫోటో · గరిష్ఠం 3 ఫోటోలు")}</small>
              <input
                className="sr"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                aria-label={t("Choose photos", "ఫోటోలు ఎంచుకోండి")}
                onChange={(e) => {
                  const chosen = Array.from(e.target.files || []);
                  setFiles(chosen.length > 3 ? [] : chosen);
                  setError(chosen.length > 3 ? t("Choose up to three photos", "మూడు ఫోటోల వరకు ఎంచుకోండి") : "");
                }}
              />
            </label>
            {previews.length > 0 && (
              <div className="thumbs doctor-thumbs">
                {previews.map((src, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={src} src={src} alt={t("Selected photo ", "ఎంచుకున్న ఫోటో ") + (i + 1)} />
                ))}
              </div>
            )}

            {options.length > 0 && (
              <div className="doctor-crop-select">
                <span className="doctor-label">
                  <Plant size={15} weight="duotone" aria-hidden="true" />
                  {t("Select supported crop", "పంట ఎంచుకోండి")}
                </span>
                <div className="onboard-chips">
                  {options.map((c) => (
                    <button
                      type="button"
                      key={c}
                      className={
                        cropPick.toLowerCase() === c.toLowerCase()
                          ? "onboard-chip active"
                          : "onboard-chip"
                      }
                      onClick={() => setCropPick(c)}
                    >
                      {t(c, cropNames[c] || c)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="field">
              <span>{t("Crop", "పంట")}</span>
              <input
                name="crop"
                required
                maxLength={40}
                list="crop-options"
                value={cropPick}
                onChange={(e) => setCropPick(e.target.value)}
                placeholder={t("e.g. Rice, Tomato, Chilli", "ఉదా: వరి, టమాటా, మిరప")}
              />
              <datalist id="crop-options">
                {options.map((c) => (
                  <option key={c} value={c}>{t(c, cropNames[c] || c)}</option>
                ))}
              </datalist>
            </label>
            <Input label={t("Notes (optional)", "గమనికలు (ఐచ్ఛికం)")} name="notes" optional />
            <label className="check">
              <input type="checkbox" name="consent" value="true" />
              <span>{t("Allow photo use to improve Jalaraksha AI", "Jalaraksha AI మెరుగుదలకు ఫోటో వాడకానికి అనుమతి")}</span>
            </label>
            <small>{t("Photos are deleted when you delete your account. If you do not allow use, they are never used for training.", "మీరు ఖాతా తొలగిస్తే ఫోటోలు తొలగుతాయి. అనుమతి ఇవ్వకపోతే శిక్షణకు వాడరు.")}</small>
            <button className="doctor-submit" disabled={a.busy}>
              <Leaf size={18} weight="fill" aria-hidden="true" />
              {a.busy ? t("Analyzing leaf…", "ఆకును పరిశీలిస్తోంది…") : t("Check my crop", "నా పంటను పరిశీలించండి")}
            </button>
            {error && <p role="alert">{error}</p>}
            {a.notice}
          </form>
        </Card>
        <FieldGuide crop={cropPick} />
        <Card title={t("Tips for a clear result", "స్పష్టమైన ఫలితానికి సూచనలు")}>
          <div className="doctor-tips">
            <div className="doctor-tip">
              <SealCheck size={18} weight="duotone" aria-hidden="true" />
              <span>{t("Use bright daylight and avoid harsh shadows.", "పగటి వెలుతురులో తీయండి. నీడ వద్దు.")}</span>
            </div>
            <div className="doctor-tip">
              <SealCheck size={18} weight="duotone" aria-hidden="true" />
              <span>{t("Fill the frame with one affected leaf.", "ఫోటోలో ప్రభావిత ఆకు నిండుగా ఉండాలి.")}</span>
            </div>
            <div className="doctor-tip">
              <SealCheck size={18} weight="duotone" aria-hidden="true" />
              <span>{t("For a 2nd/3rd photo, capture another angle of the same leaf.", "అదే ఆకును మరో కోణంలో తీయండి.")}</span>
            </div>
          </div>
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
    </div>
  );
}
function statusText(c: Check, t: (en: string, te: string) => string) {
  if (c.state === "answered") return pretty(c.officer?.label || "") + " · " + t("officer", "అధికారి");
  if (c.state === "result") return (c.pilot ? t("Possible match · ", "అవకాశం · ") : "") + pretty(c.label || "");
  if (!c.asked) return t("Check symptoms", "లక్షణాలు చూడండి");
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
        {c.model && <small className="jr-model">{t("Model", "మోడల్")} · {c.model}</small>}
      </Card>
      {(c.state === "result" || c.state === "answered") && label ? (
        <Card title={c.pilot ? t("Possible match", "సాధ్యమైన ఫలితం") + " · " + c.crop : t("Most likely", "ఎక్కువ అవకాశం")}>
          {c.pilot && <p>{t("Experimental photo comparison. Check the signs below before acting. The model can miss disease or confuse different crops.", "ప్రయోగాత్మక ఫోటో పోలిక. చర్య తీసుకునే ముందు కింది లక్షణాలు చూడండి. తెగులు కనిపించకపోవచ్చు లేదా పంటలను తప్పుగా గుర్తించవచ్చు.")}</p>}
          <div className="stats">
            <Stat title={t("Problem", "సమస్య")} value={g ? (te && g.name_te) || g.name_en : pretty(label)} />
            {c.state === "result" ? (
              <Stat title={c.pilot ? t("Match score", "పోలిక స్కోరు") : t("Confidence", "నమ్మకం")} value={Math.round((c.top3[0]?.prob || 0) * 100) + "%"} />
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
        <Card title={t("No confirmed diagnosis", "వ్యాధి నిర్ధారణ కాలేదు")}>
          <p className="jr-uncertain">{c.reason === "model_unavailable" || c.reason === "not_ready"
            ? t("The model could not run. Try again when screening is available.", "మోడల్ పని చేయలేదు. పరీక్ష అందుబాటులో ఉన్నప్పుడు మళ్లీ ప్రయత్నించండి.")
            : c.reason === "low_confidence" || c.feedback?.correct === false
            ? t("No reliable match. Use one close-up of a single affected leaf in daylight, with a plain background.", "నమ్మదగిన ఫలితం లేదు. పగటి వెలుతురులో ఒకే ఆకును దగ్గరగా సాదా నేపథ్యంతో తీయండి.")
            : t("Image diagnosis is unavailable for this crop. Use the symptom guide below.", "ఈ పంటకు ఫోటో ద్వారా నిర్ధారణ అందుబాటులో లేదు. కింద లక్షణాలు చూడండి.")}</p>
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
            {!te || g.te_reviewed || g.pilot ? null : <small>{t("", "తెలుగు అనువాదం ఇంకా సమీక్షించలేదు. ఇంగ్లీష్ చూపిస్తున్నాము.")}</small>}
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
            {g.pilot && <>
              <p>{t("Do not choose a spray or dose from this result. If symptoms spread rapidly, seek a local diagnostic test.", "ఈ ఫలితంతో మందు లేదా మోతాదు నిర్ణయించవద్దు. లక్షణాలు వేగంగా వ్యాపిస్తే స్థానికంగా పరీక్ష చేయించండి.")}</p>
              {g.url && <a href={g.url}>{t("Field reference", "మూలం")} · {g.publisher}</a>}
              <Link className="row" href="/calendar">{t("Plan a follow-up check", "మళ్లీ పరిశీలించేందుకు ప్రణాళిక")}</Link>
            </>}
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
        <FieldGuide crop={c.crop} />
      )}
      {c.state === "result" && (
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
        {c.state !== "answered" && (c.asked ? <p>{t("Review requested", "సమీక్ష కోరారు")}</p> : <>
        <small>{t("Optional review shares your photos, notes, farm area and any recorded location with review staff.", "ఐచ్ఛిక సమీక్ష కోసం ఫోటోలు, గమనికలు, ప్రాంతం, నమోదు చేసిన స్థానం సిబ్బందికి కనిపిస్తాయి.")}</small>
        <button disabled={a.busy} onClick={() => void a.run(async () => { await api("doctor/checks/" + c.id + "/officer", "POST"); retry(); }, t("Sent to an agriculture officer", "వ్యవసాయ అధికారికి పంపాము"))}>
          <FirstAidKit size={20} /> {t("Ask an agriculture officer", "వ్యవసాయ అధికారిని అడగండి")}
        </button>
        </>)}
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
type Meta = { sample?: boolean; configured: boolean; updated: string | null; day: string | null; note: string };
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
      {m.sample ? t("Sample prices only", "నమూనా ధరలు మాత్రమే") : t("Wholesale mandi price", "టోకు మండి ధర")} · {m.day ? t("Latest data", "తాజా సమాచారం") + " " + m.day : ""} · {t("Your selling price can differ.", "మీ అమ్మకం ధర వేరుగా ఉండవచ్చు.")}
    </small>
  );
}
function NotConnected({
  isAdmin,
  onRefresh,
}: {
  isAdmin: boolean;
  onRefresh: () => void;
}) {
  const t = useText(),
    a = useAction();
  return (
    <Card title={t("Live mandi feed not configured", "లైవ్ మండి ఫీడ్ సెటప్ కాలేదు")}>
      <p>
        {t(
          "No prices have been reported here yet. Check e-NAM or Agmarknet below.",
          "ఇంకా ధరలు రాలేదు. ఈ-నామ్ లేదా అగ్‌మార్క్‌నెట్‌లో చూడండి.",
        )}
      </p>
      <a className="row" href="https://www.enam.gov.in/web/dashboard/live_price" target="_blank" rel="noreferrer">
        <Storefront size={20} />
        {t("Check live prices on e-NAM", "ఈ-నామ్‌లో లైవ్ ధరలు చూడండి")}
      </a>
      <a className="row" href="https://agmarknet.gov.in/" target="_blank" rel="noreferrer">
        <Storefront size={20} />
        {t("Check prices on Agmarknet", "Agmarknet లో ధరలు చూడండి")}
      </a>
      {isAdmin && (
        <div className="actions">
          <button
            disabled={a.busy}
            onClick={() =>
              void a.run(async () => {
                await api("market/sync", "POST");
                onRefresh();
              }, t("Live prices synced", "లైవ్ ధరలు లోడ్ అయ్యాయి"))
            }
          >
            {t("Sync live prices", "లైవ్ ధరలు సింక్ చేయండి")}
          </button>
          <button
            className="secondary"
            disabled={a.busy}
            onClick={() =>
              void a.run(async () => {
                await api("market/sample", "POST");
                onRefresh();
              }, t("Sample prices loaded", "నమూనా ధరలు లోడ్ అయ్యాయి"))
            }
          >
            {t("Load sample prices (Dev)", "నమూనా ధరలు లోడ్ చేయండి")}
          </button>
        </div>
      )}
      {a.notice}
    </Card>
  );
}
const MANDI_TONES = [
  "mandi-jade",
  "mandi-sky",
  "mandi-gold",
  "mandi-teal",
  "mandi-indigo",
  "mandi-emerald",
] as const;

function mandiTone(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return MANDI_TONES[h % MANDI_TONES.length];
}

function mandiInitials(name: string) {
  const parts = name
    .replace(/\b(APMC|Mandi|Market|Yard|Rythu|Bazaar)\b/gi, " ")
    .trim()
    .split(/[\s\-(),./]+/)
    .filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  const single = parts[0] || name.trim() || "MN";
  return single.slice(0, 2).toUpperCase();
}

export function MandiLogo({ name, nearby }: { name: string; nearby?: boolean }) {
  return (
    <span className={`mandi-logo ${mandiTone(name)}${nearby ? " nearby" : ""}`} aria-hidden="true">
      <span className="mandi-mono">{mandiInitials(name)}</span>
      <Storefront className="mandi-subicon" size={12} weight="fill" />
    </span>
  );
}

function CropBadge({ name }: { name: string }) {
  return <CropLogo name={name} size={46} />;
}

export function Market({ user }: { user: User }) {
  const t = useText(),
    te = useContext(Language),
    [q, setQ] = useState(""),
    [sort, setSort] = useState<"name" | "high" | "low" | "mandis">("name"),
    list = useData<{ items: Commodity[] } & Meta>("market/commodities?q=" + encodeURIComponent(q), "market-" + q),
    u = useUnit(),
    a = useAction(),
    farmCrop = (user.farm?.crop || "").toLowerCase();
  const items = useMemo(() => {
    const raw = [...(list.data?.items || [])];
    if (sort === "high") raw.sort((x, y) => y.modal - x.modal);
    else if (sort === "low") raw.sort((x, y) => x.modal - y.modal);
    else if (sort === "mandis") raw.sort((x, y) => y.markets - x.markets);
    else raw.sort((x, y) => x.name.localeCompare(y.name));
    return raw;
  }, [list.data?.items, sort]);
  const mine = items.filter(
    (i) =>
      farmCrop &&
      (i.name.toLowerCase().includes(farmCrop.split(" ")[0]) ||
        (u.prefs.data?.pinned || []).includes(i.name)),
  );
  const card = (i: Commodity) => (
    <Link
      prefetch={false}
      className="market-card"
      key={i.name}
      href={"/market/item?c=" + encodeURIComponent(i.name)}
    >
      <div className="market-card-top">
        <CropBadge name={i.name} />
        <ArrowUpRight className="market-card-arrow" size={18} aria-hidden="true" />
      </div>
      <strong className="market-card-name">
        {te && i.te ? i.te + " · " : ""}
        {i.name}
      </strong>
      <div className="market-card-meta">
        <span className="market-price-pill">{u.fmt(i.modal)}</span>
        <span className="market-mandi-count">
          <Storefront size={14} weight="duotone" aria-hidden="true" />
          {i.markets} {t("mandis", "మండీలు")}
        </span>
      </div>
    </Link>
  );
  return (
    <div className="market-shell">
      <div className="market-hero">
        <div className="market-hero-head">
          <div>
            <span className="market-feed-pill">
              <Storefront size={14} weight="fill" aria-hidden="true" />
              {list.data?.sample
                ? t("Sample prices only", "నమూనా ధరలు మాత్రమే")
                : t("Agmarknet Mandis", "అగ్‌మార్క్‌నెట్ మండీలు")}
            </span>
            <h2>{t("Wholesale Mandi Prices", "టోకు మండి ధరలు")}</h2>
          </div>
          <div className="market-hero-actions">
            <button className="secondary" onClick={u.toggle} disabled={u.busy}>
              <ArrowsDownUp size={16} aria-hidden="true" />
              {u.unit === "kg" ? t("Rs / qtl", "రూ / క్వింటాల్") : t("Rs / kg", "రూ / కిలో")}
            </button>
            <Link prefetch={false} className="secondary market-alert-link" href="/market/alerts">
              <Bell size={16} weight="duotone" aria-hidden="true" />
              {t("Price alerts", "ధర హెచ్చరికలు")}
            </Link>
            {user.role === "admin" && list.data?.configured && (
              <button
                disabled={a.busy}
                onClick={() =>
                  void a.run(async () => {
                    await api("market/sync", "POST");
                    list.retry();
                  }, t("Live prices synced", "లైవ్ ధరలు సింక్ అయ్యాయి"))
                }
              >
                {t("Sync live prices", "లైవ్ ధరలు సింక్ చేయండి")}
              </button>
            )}
          </div>
        </div>
        <div className="market-toolbar">
          <label className="market-search">
            <MagnifyingGlass size={18} aria-hidden="true" />
            <input
              aria-label={t("Search crop or vegetable", "పంట లేదా కూరగాయ వెతకండి")}
              placeholder={t("Search crop or vegetable", "పంట లేదా కూరగాయ వెతకండి")}
              value={q}
              maxLength={40}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <select
            aria-label={t("Sort crops", "పంటల క్రమం")}
            value={sort}
            onChange={(e) => setSort(e.target.value as "name" | "high" | "low" | "mandis")}
          >
            <option value="name">{t("Order: A to Z", "క్రమం: A నుండి Z")}</option>
            <option value="high">{t("Price: High to Low", "ధర: ఎక్కువ నుండి తక్కువ")}</option>
            <option value="low">{t("Price: Low to High", "ధర: తక్కువ నుండి ఎక్కువ")}</option>
            <option value="mandis">{t("Most Mandis", "ఎక్కువ మండీలు")}</option>
          </select>
        </div>
        {a.notice}
      </div>

      {list.data && !list.data.configured && (
        <NotConnected isAdmin={user.role === "admin"} onRefresh={list.retry} />
      )}
      {list.data?.sample && (
        <section>
          <div className="warnbox">
            {t(
              "Showing labelled development sample prices. Add DATA_GOV_IN_API_KEY in .env or import an Agmarknet CSV in Administration for live mandi rates.",
              "ప్రస్తుతం డెవలప్‌మెంట్ నమూనా ధరలు చూపుతున్నాము. లైవ్ మండి ధరల కోసం .env లో DATA_GOV_IN_API_KEY జోడించండి లేదా నిర్వహణలో Agmarknet CSV అప్‌లోడ్ చేయండి.",
            )}
          </div>
        </section>
      )}
      {mine.length > 0 && (
        <Card title={t("Your crops", "మీ పంటలు")}>
          <div className="market-grid">{mine.map(card)}</div>
        </Card>
      )}
      <Card title={t("All tracked commodities", "అన్ని పంటల మండి ధరలు") + (items.length ? ` (${items.length})` : "")}>
        {list.state || (
          items.length ? (
            <div className="market-grid">{items.slice(0, 60).map(card)}</div>
          ) : (
            <Empty en="No prices found." te="ధరలు కనిపించలేదు." />
          )
        )}
        <div className="market-foot">
          <Freshness m={list.data} />
          {list.data?.updated && (
            <small>
              {t("Last updated", "చివరి నవీకరణ")} {new Date(list.data.updated).toLocaleString()}
            </small>
          )}
        </div>
      </Card>
    </div>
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
        <div className="mandi-list">
          {prices.data?.rows.slice(0, 30).map((r, idx) => (
            <div className="mandi-item" key={r.market + r.variety + idx}>
              <MandiLogo name={r.market} nearby={r.nearby} />
              <div className="mandi-info">
                <div className="mandi-title">
                  <strong>{r.market}</strong>
                  {r.nearby && (
                    <span className="mandi-nearby">{t("Your district", "మీ జిల్లా")}</span>
                  )}
                </div>
                <small>
                  {r.district}
                  {r.variety ? " · " + r.variety : ""}
                </small>
              </div>
              <div className="mandi-rate">
                <strong>{u.fmt(r.modal)}</strong>
                <small>
                  {u.fmt(r.min)} – {u.fmt(r.max)}
                </small>
              </div>
            </div>
          ))}
        </div>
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
