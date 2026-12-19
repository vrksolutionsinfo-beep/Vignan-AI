"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, CaretLeft, CaretRight, CaretDown, Globe, House, SquaresFour, UserCircle, Leaf, Plant, Translate, MapPin, CloudSun, Camera, ShieldCheck } from "@phosphor-icons/react";
import { services } from "./services";

export function Brand() {
  return <span className="wordmark">
    <Image src="/icon.svg" width={46} height={46} alt="" unoptimized />
    <span>VIGNAN <b>AI</b></span>
  </span>;
}

const banners = [
  ["/farm.webp", "Smarter farming.", "తెలివైన సాగు.", "Better harvests.", "మెరుగైన పంట.",
    "Plan your day with local weather, AI crop checks and irrigation advice tailored to your farm.",
    "స్థానిక వాతావరణం, AI పంట పరీక్షలు, నీటి సలహాలతో మీ పొలం పనులను ప్లాన్ చేయండి.",
    "#services", "Explore services", "సేవలు చూడండి"],
  ["/crop.webp", "Spot trouble", "పంట సమస్యను", "in your crop.", "గుర్తించండి.",
    "Take a close photo of a leaf and use Crop Doctor to check for signs of disease.",
    "ఆకు ఫోటో తీసి పంట వైద్యుడితో వ్యాధి లక్షణాలను పరిశీలించండి.",
    "/doctor", "Open Crop Doctor", "పంట పరీక్ష"],
  ["/water.webp", "Know when", "నీరు ఎప్పుడు", "to water.", "పెట్టాలి?",
    "See how the rainfall forecast affects your irrigation plan for the week.",
    "ఈ వారం వర్ష సూచనల ఆధారంగా నీటి అవసరాలను తెలుసుకోండి.",
    "/water", "Plan irrigation", "నీటి ప్రణాళిక"],
] as const;

export function Landing({te, changeLanguage, dashboard}: {
  te: boolean;
  changeLanguage: (telugu: boolean) => void;
  dashboard?: string;
}) {
  const t = (a: string, b: string) => te ? b : a;
  const [index, select] = useState(0);
  const [expanded, expand] = useState(false);
  const [active, activate] = useState("home");
  const start = useRef<number | null>(null);
  const [photo, a, at, b, bt, description, dt, href, label, lt] = banners[index];
  const move = (step: number) => select(i => (i + step + banners.length) % banners.length);
  const account = dashboard || "/sign-in";
  const tabs = [
    ["home", t("Home","హోమ్")],
    ["services", t("Services","సేవలు")],
    ["why", t("Why Vignan AI","మా ప్రత్యేకత")],
    ["about", t("About us","మా గురించి")],
  ];
  useEffect(() => {
    const parts = ["home", "services", "why", "about"].map(id => document.getElementById(id));
    function update() {
      const end = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
      activate(end ? "about" : parts.filter(p => p && p.getBoundingClientRect().top < 160).pop()?.id || "home");
    }
    update();
    window.addEventListener("scroll",update,{passive:true});
    return () => window.removeEventListener("scroll",update);
  }, []);
  const reasons = [
    [MapPin, t("Specific to your field","మీ పొలానికి తగిన సలహా"), t("Pin your plot once. Forecasts and water estimates use its location and the crop you grow.","మీ పొలాన్ని పటంలో గుర్తిస్తే ఆ ప్రాంతం, పంట ఆధారంగా సూచనలు అందుతాయి.")],
    [Translate, t("English and Telugu","ఇంగ్లీష్, తెలుగు"), t("Switch languages on any screen, from a rainfall chart to your farm records.","వర్షపాతం నుంచి పొలం ఖాతా వరకు ఏ తెరలోనైనా భాష మార్చండి.")],
    [ShieldCheck, t("Sources you can check","పరిశీలించగల మూలాలు"), t("See the source and update time for forecasts. Official warnings are marked separately from estimates.","అంచనాల మూలం, సమయం చూడండి. అధికారిక హెచ్చరికలకు ప్రత్యేక గుర్తింపు ఉంటుంది.")],
  ] as const;
  return <main className="welcome" id="home">
    <header className="site-head">
      <div className="wrap">
        <a href="#home"><Brand /></a>
        <nav aria-label={t("Website","వెబ్‌సైట్")}>
          {tabs.map(([id,text]) => <a key={id} href={"#"+id} aria-current={active===id ? "location":undefined}>{text}</a>)}
        </nav>
        <div className="head-actions">
          <button className="language-switch" onClick={() => changeLanguage(!te)} aria-label={t("Switch to తెలుగు","Switch to English")}>
            <Globe size={20}/>{t("తెలుగు","English")}
          </button>
          <Link prefetch={false} className="cta login" href={account}>
            <UserCircle size={21}/>{dashboard ? t("Dashboard","నా ఖాతా") : t("Sign in","ప్రవేశం")}
          </Link>
        </div>
      </div>
    </header>
    <div className="panorama" role="region" aria-label={t("Featured services","ప్రత్యేక సేవలు")}
      onTouchStart={e => {start.current=e.touches[0].clientX;}}
      onTouchEnd={e => {
        const dx = e.changedTouches[0].clientX - (start.current ?? e.changedTouches[0].clientX);
        if (Math.abs(dx)>50) move(dx<0?1:-1);
        start.current=null;
      }}>
      <Image className="scene" key={photo} src={photo} fill alt="" unoptimized fetchPriority="high" />
      <div className="wrap">
        <div className="pitch" aria-live="polite" aria-atomic="true">
          <div className="kicker"><Leaf size={20} weight="fill" />{t("AI for agriculture","వ్యవసాయానికి AI")}</div>
          <h1>{t(a,at)}<span>{t(b,bt)}</span></h1>
          <p>{t(description,dt)}</p>
          <Link prefetch={false} className="cta" href={href}>{t(label,lt)} <ArrowRight weight="bold" size={21}/></Link>
        </div>
        <div className="slider-controls">
          <button aria-label={t("Previous banner","మునుపటి బ్యానర్")} onClick={()=>move(-1)}><CaretLeft weight="bold"/></button>
          {banners.map(([src],i)=><button className="indicator" key={src} aria-label={t("Banner ","బ్యానర్ ")+(i+1)} aria-pressed={index===i} onClick={()=>select(i)}/>)}
          <button aria-label={t("Next banner","తదుపరి బ్యానర్")} onClick={()=>move(1)}><CaretRight weight="bold"/></button>
        </div>
      </div>
    </div>
    <div className="wrap catalog" id="services">
      <div className="section-heading">
        <h2>{t("Our services","మా సేవలు")}</h2>
        <button aria-expanded={expanded} aria-controls="tools" onClick={()=>expand(!expanded)}>
          {expanded?t("Show less","తక్కువ చూపించు"):t("View all","అన్నీ చూడండి")} <CaretDown weight="bold" size={16}/>
        </button>
      </div>
      <div id="tools" className={expanded ? "service-list expanded" : "service-list"}>
        {services.map(([url,Icon,en,telugu,detail,detailTe])=>
          <Link prefetch={false} key={url} href={url}>
            <span className="pictogram"><Icon size={34} weight="duotone"/></span>
            <ArrowUpRight className="open-tool" size={21}/>
            <strong>{t(en,telugu)}</strong>
            <p>{t(detail,detailTe)}</p>
          </Link>)}
      </div>
    </div>
    <div className="reasons" id="why">
      <div className="wrap">
        <h2>{t("Why Vignan AI?","Vignan AI ఎందుకు?")}</h2>
        <div className="benefits">
          {reasons.map(([Icon,title,body])=><div key={title}><Icon size={30} weight="duotone"/><h3>{title}</h3><p>{body}</p></div>)}
        </div>
      </div>
    </div>
    <div className="wrap story" id="about">
      <div><Image fill unoptimized src="/crop.webp" alt={t("Farmer inspecting a tomato plant","టమాటా పంటను పరిశీలిస్తున్న రైతు")}/></div>
      <div>
        <div className="kicker"><Plant size={21} weight="fill"/>{t("About us","మా గురించి")}</div>
        <h2>{t("From sowing to market","విత్తనం నుంచి మార్కెట్ వరకు")}</h2>
        <p>{t("Vignan AI brings weather, crop health and market information together for farmers. Check the rain before watering, keep a record of a damaged leaf or compare prices before you sell.","Vignan AI రైతుల కోసం వాతావరణం, పంట ఆరోగ్యం, మార్కెట్ ధరలను ఒకే చోట అందిస్తుంది. నీరు పెట్టే ముందు వర్ష సూచనలు చూడండి, పంట నష్టాన్ని నమోదు చేయండి, అమ్మకానికి ముందు ధరలు పోల్చండి.")}</p>
        <Link prefetch={false} className="cta" href={dashboard || "/sign-up"}>{dashboard?t("My dashboard","నా ఖాతా"):t("Create an account","ఖాతా సృష్టించండి")}<ArrowRight size={20}/></Link>
      </div>
    </div>
    <footer className="wrap"><a href="#home"><Brand/></a><Link prefetch={false} href="/privacy">{t("Privacy","గోప్యత")}</Link><Link prefetch={false} href="/terms">{t("Terms","నిబంధనలు")}</Link></footer>
    <nav className="app-tabs" aria-label={t("App navigation","యాప్ మెనూ")}>
      {([["#home", House, t("Home","హోమ్")],["#services", SquaresFour,t("Services","సేవలు")],["/weather",CloudSun,t("Weather","వాతావరణం")],["/doctor",Camera,t("Doctor","డాక్టర్")],[account,UserCircle,t("Profile","ఖాతా")]] as const).map(([url,Icon,name])=>
        <Link key={url} prefetch={false} href={url} aria-current={url==="#"+active?"location":undefined}><Icon weight={url==="#"+active?"fill":"regular"} size={23}/>{name}</Link>)}
    </nav>
  </main>;
}
