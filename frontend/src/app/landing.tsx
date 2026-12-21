"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ChartLineUp,
  Newspaper,
  Storefront,
  ArrowClockwise,
  MapPin,
  ShieldCheck,
  Translate,
  CloudSun,
  Plant,
  House,
  Camera,
  ChatCircleDots,
  Bell,
  Sun,
  Cloud,
  Leaf,
  MagnifyingGlass,
  Drop,
  Waves,
  Coins,
  SquaresFour,
  UserCircle,
} from "@phosphor-icons/react";
import { SplashScreen } from "./splash";

import { services } from "./services";
import { Outlook, useFeed } from "./outlook";
import { Planner } from "./planner";
import { CropLogo } from "./crop-logo";

export function Brand() {
  return (
    <span className="wordmark">
      <Image src="/icon.svg" width={40} height={40} alt="" unoptimized />
      <span>
        Jalaraksha <b>AI</b>
      </span>
    </span>
  );
}

type Price = {
  commodity: string;
  market: string;
  variety: string;
  day: string;
  modal: number;
  te?: string;
};
function Prices({ te }: { te: boolean }) {
  const t = (a: string, b: string) => (te ? b : a);
  const { data, loading, refresh } = useFeed<Price[]>("prices");
  const [all, show] = useState(false);
  return (
    <section id="markets">
      <div className="panel-title">
        <ChartLineUp size={26} weight="bold" />
        <h2>{t("Market prices", "మార్కెట్ ధరలు")}</h2>
        <button
          className="reload"
          disabled={loading}
          aria-label={t("Refresh prices", "ధరలు తాజాపరచండి")}
          onClick={refresh}
        >
          <ArrowClockwise size={19} />
        </button>
      </div>
      <p>
        {t(
          "Andhra Pradesh mandis · ₹ per quintal",
          "ఆంధ్రప్రదేశ్ మార్కెట్లు · క్వింటాలుకు ₹",
        )}
      </p>
      {loading ? (
        <div role="status" className="skeleton">
          {t("Checking prices…", "ధరలు చూస్తున్నాం…")}
        </div>
      ) : data?.length ? (
        <>
          <table>
            <thead>
              <tr>
                <th>{t("Crop", "పంట")}</th>
                <th>{t("Mandi", "మార్కెట్")}</th>
                <th>{t("Modal price", "మోడల్ ధర")}</th>
              </tr>
            </thead>
            <tbody>
              {data.slice(0, all ? data.length : 4).map((row) => (
                <tr key={row.commodity}>
                  <td>
                    <span className="crop-cell">
                      <CropLogo name={row.commodity} size={36} />
                      <span>
                        {(te && row.te) || row.commodity}
                        <small>{row.variety}</small>
                      </span>
                    </span>
                  </td>
                  <td>
                    {row.market}
                    <small>{row.day}</small>
                  </td>
                  <td>₹{Number(row.modal).toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <small>
            {t(
              "Agmarknet · One recent report per crop from the last seven days.",
              "అగ్‌మార్క్‌నెట్ · గత ఏడు రోజుల్లో ఒక్కో పంటకు ఒక తాజా ధర.",
            )}
          </small>
          {data.length > 4 && (
            <button className="plain" onClick={() => show(!all)}>
              {all
                ? t("Show fewer", "తక్కువ చూపించు")
                : t("View all prices", "అన్ని ధరలు")}
            </button>
          )}
        </>
      ) : (
        <div className="market-empty">
          <Storefront size={44} weight="duotone" />
          <div>
            <strong>
              {t("No recent quotes available", "తాజా ధరలు అందుబాటులో లేవు")}
            </strong>
            <p>
              {t(
                "Check the official markets for the latest reported prices.",
                "తాజా ధరల కోసం అధికారిక మార్కెట్లలో చూడండి.",
              )}
            </p>
          </div>
        </div>
      )}
      <div className="market-sources">
        <a href="https://www.enam.gov.in/web/dashboard/live_price">
          e-NAM <ArrowUpRight />
        </a>
        <a href="https://agmarknet.gov.in/">
          Agmarknet <ArrowUpRight />
        </a>
      </div>
    </section>
  );
}
function News({ te }: { te: boolean }) {
  const t = (a: string, b: string) => (te ? b : a);
  const { data, loading } = useFeed<
    { link: string; title: string; published: number }[]
  >("news?lang=" + (te ? "te" : "en"));
  return (
    <section id="news">
      <div className="panel-title">
        <Newspaper weight="duotone" size={26} />
        <h2>{t("Agriculture news", "వ్యవసాయ వార్తలు")}</h2>
      </div>
      {loading ? (
        <p role="status">{t("Checking headlines…", "వార్తలు చూస్తున్నాం…")}</p>
      ) : data?.length ? (
        data.map((article) => (
          <a
            className="story-link"
            key={article.link}
            href={article.link}
            rel="noreferrer"
          >
            <span>
              <small>
                {new Date(article.published).toLocaleDateString(
                  te ? "te-IN" : "en-IN",
                  {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    timeZone: "Asia/Kolkata",
                  },
                )}
              </small>
              {article.title}
            </span>
            <ArrowUpRight size={18} />
          </a>
        ))
      ) : (
        <p>
          {t(
            "No headlines available from the past week.",
            "గత వారపు వార్తలు అందుబాటులో లేవు.",
          )}
        </p>
      )}
      <a
        className="story-link"
        href={
          "https://news.google.com/search?q=Andhra%20Pradesh%20agriculture&gl=IN&hl=" +
          (te ? "te" : "en") +
          "-IN"
        }
      >
        Google News <ArrowUpRight />
      </a>
    </section>
  );
}
const district: Record<string, string> = {
  vijayawada: "Krishna",
  amaravati: "Guntur",
  guntur: "Guntur",
  visakhapatnam: "Visakhapatnam",
  tirupati: "Chittoor",
  kurnool: "Kurnool",
  nellore: "SPSR Nellore",
  rajahmundry: "East Godavari",
};
export function HomeServices({ te }: { te: boolean }) {
  const t = (en: string, tel: string) => (te ? tel : en);
  const description = (path: string) =>
    services.find(([url]) => url === path)?.[te ? 5 : 4];
  return (
    <div className="jr-home">
      <section
        className="jr-home-hero"
        aria-label={t("Crop Doctor", "పంట వైద్యుడు")}
      >
        <div className="jr-home-hero-body">
          <h2>{t("Your smart farm companion", "మీ స్మార్ట్ పొలం సహాయకుడు")}</h2>
          <Link prefetch={false} href="/doctor" className="jr-hero-cta">
            <Camera size={22} weight="bold" aria-hidden="true" />
            <span>{t("Crop Doctor", "పంట వైద్యుడు")}</span>
          </Link>
          <p>
            {t(
              "Scan a leaf or upload a photo",
              "ఆకును స్కాన్ చేయండి లేదా ఫోటో అప్‌లోడ్ చేయండి",
            )}
          </p>
        </div>
      </section>

      <div className="jr-services" id="services">
        <h2>{t("Services", "సేవలు")}</h2>
        <div className="jr-services-grid fast-actions">
          <Link
            prefetch={false}
            href="/weather"
            className="jr-svc-card jr-tone-weather"
          >
            <span className="jr-svc-icon jr-svc-weather" aria-hidden="true">
              <Sun size={24} weight="fill" className="jr-sun" />
              <Cloud size={26} weight="duotone" className="jr-cloud" />
            </span>
            <span>{t("Weather", "వాతావరణం")}</span>
            <small>{description("/weather")}</small>
          </Link>
          <Link
            prefetch={false}
            href="/doctor"
            className="jr-svc-card jr-tone-doctor"
          >
            <span className="jr-svc-icon jr-svc-doctor" aria-hidden="true">
              <Leaf size={28} weight="duotone" className="jr-leaf" />
              <MagnifyingGlass size={18} weight="bold" className="jr-lens" />
            </span>
            <span>{t("Crop Doctor", "పంట వైద్యుడు")}</span>
            <small>{description("/doctor")}</small>
          </Link>
          <Link
            prefetch={false}
            href="/crops"
            className="jr-svc-card jr-tone-crops"
          >
            <span className="jr-svc-icon jr-svc-crops" aria-hidden="true">
              <Plant size={30} weight="duotone" />
            </span>
            <span>{t("Crop Advice", "పంట సలహాలు")}</span>
            <small>{description("/crops")}</small>
          </Link>
          <Link
            prefetch={false}
            href="/water"
            className="jr-svc-card jr-tone-water"
          >
            <span className="jr-svc-icon jr-svc-water" aria-hidden="true">
              <Drop size={24} weight="duotone" className="jr-drop" />
              <Waves size={26} weight="bold" className="jr-waves" />
            </span>
            <span>{t("Water Management", "నీటి నిర్వహణ")}</span>
            <small>{description("/water")}</small>
          </Link>
          <Link
            prefetch={false}
            href="/market"
            className="jr-svc-card jr-tone-market"
          >
            <span className="jr-svc-icon jr-svc-market" aria-hidden="true">
              <Coins size={28} weight="duotone" />
            </span>
            <span>{t("Market Prices", "మార్కెట్ ధరలు")}</span>
            <small>{description("/market")}</small>
          </Link>
          <Link
            prefetch={false}
            href="/assistant"
            className="jr-svc-card jr-tone-assistant"
          >
            <span className="jr-svc-icon jr-svc-ai" aria-hidden="true">
              <ChatCircleDots size={28} weight="duotone" className="jr-chat" />
              <Leaf size={14} weight="fill" className="jr-badge-leaf" />
            </span>
            <span>{t("Ask Jalaraksha AI", "Jalaraksha AIని అడగండి")}</span>
            <small>{description("/assistant")}</small>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function Landing({
  te,
  changeLanguage,
  dashboard,
}: {
  te: boolean;
  changeLanguage: (value: boolean) => void;
  dashboard?: string;
}) {
  const t = (a: string, b: string) => (te ? b : a);
  const [city, choose] = useState("vijayawada");
  const [active, setActive] = useState("overview");
  const [forecast, expand] = useState(false);
  const tabs = [
    ["overview", House, t("Overview", "ముఖ్యాంశాలు")],
    ["weather", CloudSun, t("Weather", "వాతావరణం")],
    ["markets", ChartLineUp, t("Markets", "మార్కెట్లు")],
    ["planner", Plant, t("Crop planner", "పంట ప్రణాళిక")],
    ["news", Newspaper, t("News", "వార్తలు")],
  ] as const;
  useEffect(() => {
    const update = () => {
      const id = location.hash.slice(1) || "overview";
      setActive(id);
      if (id === "weather") expand(true);
    };
    window.addEventListener("hashchange", update);
    const first = setTimeout(update, 0);
    return () => {
      clearTimeout(first);
      window.removeEventListener("hashchange", update);
    };
  }, []);
  const navigate = (mobile: boolean) =>
    tabs.map(([id, Glyph, text]) => (
      <a
        key={id}
        href={"#" + id}
        aria-current={active === id ? "location" : undefined}
        onClick={() => {
          setActive(id);
          if (id === "weather" || id === "overview") expand(id === "weather");
        }}
      >
        {mobile && (
          <Glyph size={23} weight={active === id ? "fill" : "regular"} />
        )}
        {mobile && id === "overview"
          ? t("Home", "హోమ్")
          : mobile && id === "planner"
            ? t("Crops", "పంటలు")
            : text}
      </a>
    ));
  const [splash, setSplash] = useState<"off" | "show" | "fade">("off");

  useEffect(() => {
    const force = new URLSearchParams(location.search).has("splash");
    if (
      !force &&
      (navigator.webdriver ||
        matchMedia("(prefers-reduced-motion: reduce)").matches)
    )
      return;
    try {
      if (!force && sessionStorage.getItem("jr_splashed") === "1") return;
      sessionStorage.setItem("jr_splashed", "1");
    } catch {
      /* Storage disabled */
    }
    queueMicrotask(() => setSplash("show"));
    const t1 = setTimeout(() => setSplash("fade"), 1150);
    const t2 = setTimeout(() => setSplash("off"), 1550);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => {
    queueMicrotask(() => setHour(new Date().getHours()));
  }, []);
  const greeting =
    hour === null
      ? t("Welcome", "స్వాగతం")
      : hour < 12
        ? t("Good morning", "శుభోదయం")
        : hour < 17
          ? t("Good afternoon", "శుభ మధ్యాహ్నం")
          : t("Good evening", "శుభ సాయంత్రం");

  return (
    <main className="portal jr-portal" id="overview">
      {splash !== "off" && (
        <SplashScreen
          te={te}
          fading={splash === "fade"}
          onDismiss={() => setSplash("off")}
        />
      )}
      <header className="site-head jr-site-head">
        <div className="portal-wrap jr-head-inner">
          <Link
            prefetch={false}
            href="/"
            aria-label="Jalaraksha AI"
            className="jr-brand-link"
          >
            <Brand />
          </Link>
          <nav>{navigate(false)}</nav>
          <div className="jr-head-right">
            <button
              className="language-switch jr-lang-pill"
              onClick={() => changeLanguage(!te)}
              aria-label={te ? "Switch to English" : "తెలుగులోకి మార్చండి"}
            >
              <Translate size={18} />
              <span>{te ? "EN" : "తెలుగు"}</span>
            </button>
            <Link
              prefetch={false}
              href="/alerts"
              className="jr-head-bell"
              aria-label={t("Alerts", "సూచనలు")}
            >
              <Bell size={22} />
            </Link>
            <Link
              prefetch={false}
              href={
                dashboard === "/home" ? "/settings" : dashboard || "/sign-in"
              }
              className="jr-avatar-link"
              aria-label={
                dashboard ? t("Profile", "వివరాలు") : t("Sign in", "ప్రవేశం")
              }
            >
              <span className="jr-avatar-circle" aria-hidden="true">
                <UserCircle size={30} />
              </span>
            </Link>
          </div>
        </div>
      </header>

      <div className="portal-wrap jr-portal-home">
        <div className="jr-home-heading">
          <h2 className="jr-greeting">{greeting}</h2>
          <p className="jr-greeting-sub">
            <span>{t("Your farming assistant", "మీ వ్యవసాయ సహాయకుడు")}</span>
            <svg
              className="jr-swash"
              viewBox="0 0 120 12"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 7C26 2 52 11 82 5C98 2 110 4 118 6"
                stroke="#8CE835"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>
          </p>
        </div>

        <HomeServices te={te} />
      </div>
      <Outlook
        te={te}
        city={city}
        choose={choose}
        forecast={forecast}
        expand={expand}
      />
      <div className="portal-wrap">
        <div className="portal-grid">
          <Prices te={te} />
          <Planner te={te} key={city} initial={district[city]} />
        </div>
        <div className="portal-grid">
          <News te={te} />
          <section>
            <div className="panel-title">
              <ShieldCheck weight="duotone" size={26} />
              <h2>{t("Official bulletins", "అధికారిక ప్రకటనలు")}</h2>
            </div>
            {[
              [
                "https://mausam.imd.gov.in/amaravati/",
                t("IMD Amaravati", "IMD అమరావతి"),
                t(
                  "Weather warnings for Andhra Pradesh",
                  "ఆంధ్రప్రదేశ్ వాతావరణ హెచ్చరికలు",
                ),
              ],
              [
                "https://mausam.imd.gov.in/responsive/agromet_adv_ser_block_current_en.php",
                t("IMD Agromet", "IMD వ్యవసాయ వాతావరణం"),
                t("Local crop and weather advisories", "స్థానిక పంట, వాతావరణ సలహాలు"),
              ],
              [
                "https://pmkisan.gov.in/",
                "PM-KISAN",
                t("Farmer support and payment status", "రైతు సాయం, చెల్లింపుల స్థితి"),
              ],
            ].map(([url, org, title]) => (
              <a key={url} href={url} className="story-link">
                <span>
                  <small>{org}</small>
                  {title}
                </span>
                <ArrowUpRight size={18} />
              </a>
            ))}
          </section>
        </div>
      </div>
      <footer>
        <div className="portal-wrap">
          <div>
            <Brand />
            <p>
              <MapPin size={18} />
              {t("Andhra Pradesh, India", "ఆంధ్రప్రదేశ్, భారతదేశం")}
            </p>
          </div>
          <div className="footer-links">
            {services.map(([path, , en, tel]) => (
              <Link prefetch={false} key={path} href={path}>
                {t(en, tel)}
              </Link>
            ))}
          </div>
          <div id="credits">
            <a href="https://www.geonames.org/">GeoNames</a>
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
            <span>
              {t("Map adapted from", "పటం ఆధారం")}{" "}
              <a href="https://registry.opendata.aws/terrain-tiles/">Mapzen</a>{" "}
              ·{" "}
              <a href="https://www.geoboundaries.org/">
                geoBoundaries / DataMeet
              </a>{" "}
              ·{" "}
              <a href="https://creativecommons.org/licenses/by/2.5/in/">
                CC BY 2.5 IN
              </a>
            </span>
            <Link prefetch={false} href="/terms">
              {t("Terms", "నిబంధనలు")}
            </Link>
            <Link prefetch={false} href="/privacy">
              {t("Privacy", "గోప్యత")}
            </Link>
          </div>
        </div>
      </footer>

      <nav className="app-tabs jr-app-tabs">
        <Link prefetch={false} href="/" aria-current="location">
          <House size={22} weight="fill" />
          {t("Home", "హోమ్")}
        </Link>
        <a href="#services">
          <SquaresFour size={22} weight="regular" />
          {t("Services", "సేవలు")}
        </a>
        <Link prefetch={false} href="/weather">
          <CloudSun size={22} weight="regular" />
          {t("Weather", "వాతావరణం")}
        </Link>
        <Link prefetch={false} href="/assistant">
          <ChatCircleDots size={22} weight="regular" />
          {t("Ask AI", "AI అడగండి")}
        </Link>
        <Link
          prefetch={false}
          href={dashboard === "/home" ? "/settings" : dashboard || "/sign-in"}
        >
          <UserCircle size={22} weight="regular" />
          {t("Profile", "వివరాలు")}
        </Link>
      </nav>
    </main>
  );
}
