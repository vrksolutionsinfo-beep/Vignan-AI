"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Translate,
  CloudSun,
  Plant,
  ChartLineUp,
  Newspaper,
  House,
  Camera,
  ChatCircleDots,
  Bell,
  Storefront,
  CalendarDots,
  ArrowClockwise,
  MapPin,
  ShieldCheck,
} from "@phosphor-icons/react";
import { services } from "./services";
import { Outlook, useFeed } from "./outlook";
import { Planner } from "./planner";
import { CropLogo } from "./crop-logo";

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
  return (
    <main className="portal" id="overview">
      <header className="site-head">
        <div className="portal-wrap">
          <a href="#overview" aria-label="Vignan AI">
            <Brand />
          </a>
          <nav>{navigate(false)}</nav>
          <button
            className="language-switch"
            onClick={() => changeLanguage(!te)}
          >
            <Translate size={21} />
            {te ? "English" : "తెలుగు"}
          </button>
          <Link
            prefetch={false}
            className="login"
            href={dashboard || "/sign-in"}
          >
            {dashboard ? t("Dashboard", "డ్యాష్‌బోర్డ్") : t("Sign in", "ప్రవేశం")}{" "}
            <ArrowRight size={18} />
          </Link>
        </div>
      </header>
      <Outlook
        te={te}
        city={city}
        choose={choose}
        forecast={forecast}
        expand={expand}
      />
      <div className="portal-wrap">
        <div className="fast-actions">
          {(
            [
              ["/doctor", Camera, t("Crop Doctor", "పంట వైద్యుడు")],
              ["/assistant", ChatCircleDots, t("Ask Vignan AI", "AIని అడగండి")],
              ["/calendar", CalendarDots, t("Calendar", "క్యాలెండర్")],
              ["/alerts", Bell, t("Alerts", "సూచనలు")],
            ] as const
          ).map(([path, Glyph, title]) => (
            <Link key={path} prefetch={false} href={path}>
              <Glyph size={24} weight="duotone" />
              {title}
            </Link>
          ))}
        </div>
        <div className="portal-grid">
          <Prices te={te} />
          <Planner te={te} key={city} initial={district[city]} />
        </div>
        <div className="doctor-feature">
          <div>
            <Camera size={32} weight="duotone" />
            <h2>{t("What’s happening to my crop?", "నా పంటకు ఏమైంది?")}</h2>
            <p>
              {t(
                "Check a leaf photo for possible disease signs or ask a question in English or Telugu.",
                "ఆకుల ఫోటోలో వ్యాధి లక్షణాలను పరిశీలించండి లేదా తెలుగులో ప్రశ్న అడగండి.",
              )}
            </p>
            <div>
              <Link prefetch={false} className="cyan" href="/doctor">
                {t("Open Crop Doctor", "పంట వైద్యుడు")} <ArrowRight size={18} />
              </Link>
              <Link prefetch={false} href="/assistant">
                <ChatCircleDots size={18} />
                {t("Ask Vignan AI", "AIని అడగండి")}
              </Link>
            </div>
          </div>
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
      <nav className="app-tabs">{navigate(true)}</nav>
    </main>
  );
}
