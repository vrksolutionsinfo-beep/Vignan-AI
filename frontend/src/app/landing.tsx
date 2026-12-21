"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CaretLeft,
  CaretRight,
  CaretDown,
  Globe,
  House,
  SquaresFour,
  UserCircle,
  Waves,
  Translate,
  CloudSun,
  Camera,
  ShieldCheck,
  Drop,
  Pause,
  Play,
  Sparkle,
  UsersThree,
  Buildings,
  Plant,
} from "@phosphor-icons/react";
import { services } from "./services";
import { LiveIntel } from "./intel";

export function Brand() {
  return (
    <span className="wordmark">
      <Image src="/icon.svg" width={40} height={40} alt="" unoptimized />
      <span>
        Vignan <b>AI</b>
      </span>
    </span>
  );
}

const banners = [
  [
    "/hero-intelligence.webp",
    "Weather & flood",
    "వాతావరణం, వరద",
    "intelligence for all.",
    "అందరి కోసం సమాచారం.",
    "Real-time forecasts, GloFAS river discharge screening, cyclone paths, and crop tools in one unified platform for citizens, officers, and growers.",
    "పౌరులు, అధికారులు, రైతుల కోసం ప్రత్యక్ష వాతావరణం, GloFAS నదీ ప్రవాహ అంచనాలు, తుఫాను పటాలు, పంట సాధనాలు ఒకే చోట.",
    "#intelligence",
    "Check live risk",
    "ప్రత్యక్ష పరిస్థితి",
  ],
  [
    "/hero-flood.webp",
    "Track rivers & rain",
    "నదులు, వర్షాలను",
    "before water rises.",
    "ముందుగానే గుర్తించండి.",
    "Monitor 7-day rainfall anomalies, past 3-day accumulation, and river discharge rankings across Andhra Pradesh regions.",
    "ఆంధ్రప్రదేశ్ అంతటా 7 రోజుల వర్ష సూచనలు, గత 3 రోజుల వర్షం, నదీ ప్రవాహ స్థాయులను గమనించండి.",
    "/flood-risk",
    "Open flood system",
    "వరద అంచనా",
  ],
  [
    "/hero-community.webp",
    "Climate-smart tools",
    "వాతావరణ ఆధారిత",
    "from city to farm.",
    "నగరం నుంచి పొలం వరకు.",
    "Built for families, disaster response teams, analysts, and farmers — with AI leaf checks, irrigation estimates, and market tracking.",
    "కుటుంబాలు, విపత్తు నిర్వహణ బృందాలు, విశ్లేషకులు, రైతుల కోసం AI పంట పరీక్ష, నీటి అంచనా, మార్కెట్ ధరలు.",
    "#services",
    "Explore platform",
    "సేవలు చూడండి",
  ],
] as const;

export function Landing({
  te,
  changeLanguage,
  dashboard,
}: {
  te: boolean;
  changeLanguage: (telugu: boolean) => void;
  dashboard?: string;
}) {
  const t = (a: string, b: string) => (te ? b : a);
  const [index, select] = useState(0);
  const [paused, setPaused] = useState(false);
  const [expanded, expand] = useState(false);
  const [active, activate] = useState("home");
  const start = useRef<number | null>(null);
  const [photo, a, at, b, bt, description, dt, href, label, lt] = banners[index];
  const move = (step: number) =>
    select((i) => (i + step + banners.length) % banners.length);
  const account = dashboard || "/sign-in";
  const tabs = [
    ["home", t("Home", "హోమ్")],
    ["intelligence", t("Live Intel", "ప్రత్యక్ష డేటా")],
    ["services", t("Platform", "సేవలు")],
    ["why", t("Who it serves", "ఎవరి కోసం")],
    ["about", t("About", "మా గురించి")],
  ];

  useEffect(() => {
    const parts = ["home", "intelligence", "services", "why", "about"].map((id) =>
      document.getElementById(id),
    );
    function update() {
      const end =
        window.scrollY + innerHeight >=
        document.documentElement.scrollHeight - 4;
      activate(
        end
          ? "about"
          : parts.filter((p) => p && p.getBoundingClientRect().top < 170).pop()
              ?.id || "home",
      );
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    if (
      paused ||
      typeof window === "undefined" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setInterval(() => {
      select((i) => (i + 1) % banners.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [paused]);

  const highlights = [
    [Waves, t("Inbuilt flood screening", "అంతర్నిర్మిత వరద అంచనా"), t("Open-Meteo + GloFAS discharge", "Open-Meteo + GloFAS ప్రవాహం")],
    [CloudSun, t("Live weather telemetry", "ప్రత్యక్ష వాతావరణం"), t("7-day rain, wind & anomaly", "7 రోజుల వర్షం, గాలి, సగటు")],
    [Translate, t("English & Telugu", "ఇంగ్లీష్ & తెలుగు"), t("Bilingual for every citizen", "ప్రతి పౌరుడికి రెండు భాషలు")],
    [Camera, t("6 Crop Doctor models", "6 Crop Doctor మోడళ్లు"), t("Plus 16 FAO 56 water crops", "మరియు 16 FAO 56 పంటలు")],
  ] as const;

  const audiences = [
    [
      UsersThree,
      t("Citizens & families", "పౌరులు, కుటుంబాలు"),
      t(
        "Check local rainfall, humidity, wind, cyclone paths, and flood screening before travelling or planning your day.",
        "ప్రయాణం లేదా దైనందిన ప్రణాళికకు ముందు స్థానిక వర్షపాతం, గాలి, తుఫాను మార్గాలు, వరద అంచనా చూడండి.",
      ),
    ],
    [
      Buildings,
      t("Disaster & agri officers", "విపత్తు, వ్యవసాయ అధికారులు"),
      t(
        "Review district-level advisories, river discharge rankings, satellite acquisitions, and farmer-submitted crop photos.",
        "జిల్లా సూచనలు, నదీ ప్రవాహ స్థాయులు, ఉపగ్రహ సమాచారం, రైతులు పంపిన పంట ఫోటోలను సమీక్షించండి.",
      ),
    ],
    [
      Plant,
      t("Farmers & growers", "రైతులు, సాగుదారులు"),
      t(
        "Pin your field for irrigation balance (FAO 56), AI leaf disease checks, market prices, calendar, and farm ledger.",
        "సాగునీటి అంచనా (FAO 56), AI ఆకు పరీక్ష, మార్కెట్ ధరలు, క్యాలెండర్, పొలం ఖాతా కోసం మీ పొలాన్ని జోడించండి.",
      ),
    ],
  ] as const;

  return (
    <main className="welcome" id="home">
      <header className="site-head">
        <div className="wrap">
          <a href="#home">
            <Brand />
          </a>
          <nav aria-label={t("Website", "వెబ్‌సైట్")}>
            {tabs.map(([id, text]) => (
              <a
                key={id}
                href={"#" + id}
                aria-current={active === id ? "location" : undefined}
              >
                {text}
              </a>
            ))}
          </nav>
          <div className="head-actions">
            <button
              className="language-switch"
              onClick={() => changeLanguage(!te)}
              aria-label={t("Switch to తెలుగు", "Switch to English")}
            >
              <Globe size={18} aria-hidden="true" />
              {t("తెలుగు", "English")}
            </button>
            <Link prefetch={false} className="cta login" href={account}>
              <UserCircle size={20} aria-hidden="true" />
              {dashboard ? t("Dashboard", "నా ఖాతా") : t("Sign in", "ప్రవేశం")}
            </Link>
          </div>
        </div>
      </header>

      <div
        className="panorama"
        role="region"
        aria-roledescription="carousel"
        aria-label={t("Featured intelligence", "ప్రత్యేక సమాచారం")}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={(e) => {
          start.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          const dx =
            e.changedTouches[0].clientX -
            (start.current ?? e.changedTouches[0].clientX);
          if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1);
          start.current = null;
        }}
      >
        <Image
          className="scene"
          key={photo}
          src={photo}
          fill
          alt=""
          unoptimized
          fetchPriority="high"
        />
        <div className="wrap">
          <div className="pitch" key={index} aria-live="polite" aria-atomic="true">
            <div className="kicker">
              <ShieldCheck size={16} weight="fill" aria-hidden="true" />
              {t("Weather · Flood · Climate AI", "వాతావరణం · వరద · వ్యవసాయ AI")}
            </div>
            <h1>
              {t(a, at)}
              <span>{t(b, bt)}</span>
            </h1>
            <p>{t(description, dt)}</p>
            <Link prefetch={false} className="cta" href={href}>
              {t(label, lt)} <ArrowRight weight="bold" size={20} aria-hidden="true" />
            </Link>
          </div>
          <div className="slider-controls">
            <button
              aria-label={t("Previous banner", "మునుపటి బ్యానర్")}
              onClick={() => move(-1)}
            >
              <CaretLeft weight="bold" aria-hidden="true" />
            </button>
            {banners.map(([src], i) => (
              <button
                className="indicator"
                key={src}
                aria-label={t("Banner ", "బ్యానర్ ") + (i + 1)}
                aria-pressed={index === i}
                onClick={() => select(i)}
              />
            ))}
            <button
              aria-label={t("Next banner", "తదుపరి బ్యానర్")}
              onClick={() => move(1)}
            >
              <CaretRight weight="bold" aria-hidden="true" />
            </button>
            <button
              aria-label={paused ? t("Play banners", "బ్యానర్లు కొనసాగించు") : t("Pause banners", "బ్యానర్లు ఆపు")}
              aria-pressed={paused}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? <Play size={14} weight="fill" aria-hidden="true" /> : <Pause size={14} weight="fill" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      <div className="wrap highlights">
        <div className="highlights-grid">
          {highlights.map(([Icon, title, sub]) => (
            <div className="highlight-item" key={title}>
              <span className="highlight-icon" aria-hidden="true">
                <Icon size={22} weight="duotone" />
              </span>
              <div>
                <strong>{title}</strong>
                <span>{sub}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <LiveIntel te={te} />

      <div className="wrap catalog" id="services">
        <div className="section-heading">
          <h2>{t("Platform services", "వేదిక సేవలు")}</h2>
          <button
            aria-expanded={expanded}
            aria-controls="tools"
            onClick={() => expand(!expanded)}
          >
            {expanded
              ? t("Show less", "తక్కువ చూపించు")
              : t("View all", "అన్నీ చూడండి")}{" "}
            <CaretDown weight="bold" size={16} aria-hidden="true" />
          </button>
        </div>
        <div id="tools" className={expanded ? "service-list expanded" : "service-list"}>
          {services.map(([url, Icon, en, telugu, detail, detailTe]) => (
            <Link prefetch={false} key={url} href={url}>
              <span className="pictogram" aria-hidden="true">
                <Icon size={32} weight="duotone" />
              </span>
              <ArrowUpRight className="open-tool" size={20} aria-hidden="true" />
              <strong>{t(en, telugu)}</strong>
              <p>{t(detail, detailTe)}</p>
            </Link>
          ))}
        </div>
      </div>

      <div className="reasons" id="why">
        <div className="wrap">
          <h2>{t("Built for everyone, not just farms", "అందరి కోసం రూపొందించాం")}</h2>
          <div className="benefits">
            {audiences.map(([Icon, title, body]) => (
              <div key={title}>
                <span className="benefit-icon" aria-hidden="true">
                  <Icon size={26} weight="duotone" />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="wrap story" id="about">
        <div>
          <Image
            fill
            unoptimized
            loading="eager"
            src="/intel-command.webp"
            alt={t(
              "Weather and flood analysts reviewing river valley hydrology",
              "నదీ లోయ నీటి ప్రవాహాన్ని పరిశీలిస్తున్న వాతావరణ విశ్లేషకులు",
            )}
          />
          <span className="story-badge">
            <Sparkle size={18} weight="fill" aria-hidden="true" />
            {t("Verified sources · Clear timestamps", "ధృవీకరించిన మూలాలు · స్పష్టమైన సమయాలు")}
          </span>
        </div>
        <div>
          <div className="kicker">
            <Drop size={16} weight="fill" aria-hidden="true" />
            {t("About Vignan AI", "Vignan AI గురించి")}
          </div>
          <h2>{t("One platform for weather, water & crop resilience", "వాతావరణం, నీరు, పంట భద్రతకు ఒకే వేదిక")}</h2>
          <p>
            {t(
              "Vignan AI unites live meteorological feeds, GloFAS river discharge screening, cyclone tracking, and farm advisory tools in English and Telugu. Official warnings are always labelled separately from experimental estimates.",
              "Vignan AI ప్రత్యక్ష వాతావరణ డేటా, GloFAS నదీ ప్రవాహ అంచనా, తుఫాను ట్రాకింగ్, వ్యవసాయ సూచనలను ఇంగ్లీష్, తెలుగులో అందిస్తుంది. అధికారిక హెచ్చరికలకు ప్రయోగాత్మక అంచనాల నుంచి ప్రత్యేక గుర్తింపు ఉంటుంది.",
            )}
          </p>
          <Link prefetch={false} className="cta" href={dashboard || "/sign-up"}>
            {dashboard
              ? t("My dashboard", "నా ఖాతా")
              : t("Create free account", "ఉచిత ఖాతా సృష్టించండి")}
            <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <footer className="wrap">
        <a href="#home">
          <Brand />
        </a>
        <Link prefetch={false} href="/privacy">
          {t("Privacy", "గోప్యత")}
        </Link>
        <Link prefetch={false} href="/terms">
          {t("Terms", "నిబంధనలు")}
        </Link>
      </footer>

      <nav className="app-tabs" aria-label={t("App navigation", "యాప్ మెనూ")}>
        {(
          [
            ["#home", House, t("Home", "హోమ్")],
            ["#intelligence", Waves, t("Floods", "వరదలు")],
            ["/weather", CloudSun, t("Weather", "వాతావరణం")],
            ["/doctor", Camera, t("Doctor", "డాక్టర్")],
            [account, UserCircle, t("Profile", "ఖాతా")],
          ] as const
        ).map(([url, Icon, name]) => (
          <Link
            key={url}
            prefetch={false}
            href={url}
            aria-current={url === "#" + active ? "location" : undefined}
          >
            <Icon
              weight={url === "#" + active ? "fill" : "regular"}
              size={22}
              aria-hidden="true"
            />
            {name}
          </Link>
        ))}
      </nav>
    </main>
  );
}
