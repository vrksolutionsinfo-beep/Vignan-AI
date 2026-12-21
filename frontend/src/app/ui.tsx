"use client";
import { Brand, Landing } from "./landing";
import { SplashScreen } from "./splash";
import { requestedService, services } from "./services";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  createContext,
  useContext,
  useCallback,
  useRef,
  ReactNode,
  useSyncExternalStore,
  Children,
  useState,
  useEffect,
} from "react";
import {
  MapPin, CaretRight,
  House,
  CloudRain,
  CloudSun,
  Plant,
  Bell,
  UserCircle,
  NotePencil,
  Shield,
  Camera,
  Storefront,
  SquaresFour,
  ChatCircleDots,
  DotsThree,
  CaretDown,
  X,
} from "@phosphor-icons/react";
import { User, api, clear, save, read, sync } from "./lib";
export const Language = createContext(false);
export const useText = () => {
  const te = useContext(Language);
  return useCallback((en: string, telugu: string) => (te ? telugu : en), [te]);
};
export function Card({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Stat({ title, value }: { title: string; value: ReactNode }) {
  return (
    <div>
      <div className="number">{value ?? "?"}</div>
      <small>{title}</small>
    </div>
  );
}
export function Row({
  icon,
  title,
  detail,
}: {
  icon: ReactNode;
  title: string;
  detail?: ReactNode;
}) {
  return (
    <div className="row">
      {icon}
      <div>
        {title}
        <small>{detail}</small>
      </div>
    </div>
  );
}
const wide = () => matchMedia("(min-width:1024px)").matches;
function listen(fn: () => void) {
  window.addEventListener("resize", fn);
  return () => window.removeEventListener("resize", fn);
}
export function Cards({ children }: { children: ReactNode }) {
  const desktop = useSyncExternalStore(listen, wide, () => false);
  const cards = Children.toArray(children);
  return desktop ? (
    <div className="columns">
      {[0, 1].slice(0, cards.length).map((i) => (
        <div className="column" key={i}>
          {cards.filter((_, j) => j % 2 === i)}
        </div>
      ))}
    </div>
  ) : (
    <>{children}</>
  );
}
export function Input({
  label,
  name,
  type = "text",
  value,
  optional = false,
}: {
  label: string;
  name: string;
  type?: string;
  value?: string;
  optional?: boolean;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        aria-label={label}
        placeholder={label}
        name={name}
        defaultValue={value}
        type={type}
        required={!optional}
        maxLength={type === "password" ? 256 : 160}
        minLength={type === "password" ? 8 : 1}
      />
    </label>
  );
}
export function message(e: unknown, te: boolean) {
  const msg = e instanceof Error ? e.message : "Data unavailable";
  if (!te) return msg;
  return (
    (
      {
        "Sign in": "ప్రవేశించండి",
        "Check your email and password": "ఇమెయిల్, పాస్‌వర్డ్ తనిఖీ చేయండి",
        "Access denied": "అనుమతి లేదు",
        "Account already exists": "ఖాతా ఇప్పటికే ఉంది",
        "Email service unavailable": "ఇమెయిల్ సేవ అందుబాటులో లేదు",
        "Check all fields": "అన్ని వివరాలు తనిఖీ చేయండి",
        "Choose a future expiry": "భవిష్యత్తు తేదీ ఎంచుకోండి",
        "No matching farms": "సరిపోలే పొలాలు లేవు",
        "Passwords differ": "పాస్‌వర్డ్‌లు సరిపోలలేదు",
        "Already submitted": "ఇప్పటికే పంపారు",
        "Check photo lighting": "వెలుతురు సరిచేసి మళ్లీ ఫోటో తీయండి",
        "Check photo size": "ఫోటో పరిమాణం 8 MB లోపు ఉండాలి",
        "Unsupported image": "ఫోటో తెరవలేకపోయాము",
        "Use JPEG, PNG or WebP": "JPEG, PNG లేదా WebP ఫోటో వాడండి",
        "Photo too small": "ఫోటో చాలా చిన్నది. దగ్గరగా తీయండి",
        "Photo too dark": "ఫోటో చాలా చీకటిగా ఉంది. వెలుతురులో తీయండి",
        "Photo too bright": "ఫోటో చాలా ప్రకాశవంతంగా ఉంది",
        "Photo too blurry": "ఫోటో అస్పష్టంగా ఉంది. స్థిరంగా పట్టుకొని తీయండి",
        "Photo too large": "ఫోటో చాలా పెద్దది",
        "Use a JPEG or PNG photo": "JPEG లేదా PNG ఫోటో వాడండి",
        "Add 1 to 3 photos": "1 నుండి 3 ఫోటోలు జోడించండి",
        "Too many alerts": "హెచ్చరికలు చాలా ఉన్నాయి",
        "Release gate not met": "విడుదల ప్రమాణాలు చేరలేదు",
        "A second person must approve": "మరొకరు ఆమోదించాలి",
        "Chemical advice needs a named source": "రసాయన సలహాకు మూలం అవసరం",
        "Chemical not allowed": "ఈ రసాయనం అనుమతించబడదు",
        "Assign another administrator first": "ముందు మరో నిర్వాహకుడిని నియమించండి",
        "Expired or invalid link": "లింక్ గడువు ముగిసింది లేదా చెల్లదు",
      } as Record<string, string>
    )[msg] || "సేవ అందుబాటులో లేదు. మళ్లీ ప్రయత్నించండి."
  );
}
export function useAction() {
  const te = useContext(Language),
    [busy, setBusy] = useState(false),
    [msg, set] = useState("");
  async function run(fn: () => Promise<void>, success = "") {
    if (busy) return;
    setBusy(true);
    set("");
    try {
      await fn();
      set(success);
    } catch (e) {
      set(message(e, te));
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, notice: msg ? <p role="status">{msg}</p> : null };
}
export function useData<T>(path: string, cache?: string) {
  const te = useContext(Language),
    [result, set] = useState<{ path: string; data?: T; error?: string }>(),
    [n, bump] = useState(0);
  useEffect(() => {
    if (!path) return;
    let active = true;
    const load = async () => {
      try {
        const data = await api<T>(path);
        if (active) {
          set({ path, data });
          if (cache) void save(cache, data).catch(() => {});
        }
      } catch (e) {
        if (active) set({ path, error: message(e, te) });
      }
    };
    void load();
    const timer = setInterval(load, path === "alerts" ? 30000 : 900000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [path, n, cache, te]);
  const retry = () => bump((x) => x + 1);
  const selected = result?.path === path ? result : undefined;
  return {
    data: selected?.data,
    retry,
    state: selected?.error ? (
      <p role="alert">
        {selected.error}{" "}
        <button className="plain" onClick={retry}>
          {te ? "మళ్లీ ప్రయత్నించండి" : "Retry"}
        </button>
      </p>
    ) : !selected ? (
      <div className="skeleton" role="status">
        {te ? "లోడ్ అవుతోంది" : "Loading…"}
      </div>
    ) : null,
  };
}
const introductions: Record<string, [string,string]> = {
  "/sign-in": ["Your smart assistant for healthier crops", "ఆరోగ్యకరమైన పంటలకు మీ సహాయకుడు"],
  "/sign-up": ["Your AI partner for healthier crops", "ఆరోగ్యకరమైన పంటలకు మీ AI సహాయకుడు"],
  "/delete-account": ["Your data, your choice", "మీ సమాచారం, మీ నిర్ణయం"],
  "/privacy": ["How we handle your information", "మీ సమాచారాన్ని ఎలా ఉపయోగిస్తాం"],
  "/terms": ["Terms", "నిబంధనలు"],
};

function ServiceDirectory({te,close}:{te:boolean;close:()=>void}) {
  const groups = [
    ["Farm tools", "పొలం పనిముట్లు", [2,3,6,9,1,4]],
    ["Weather & risk", "వాతావరణం, ప్రమాదాలు", [0,7,8]],
    ["Support", "సహాయం", [10,5,11]],
  ] as const;
  return <>
    <div className="jr-intro">{te ? "వ్యవసాయ సేవలన్నీ ఒకే చోట" : "Farm services in one place"}</div>
    {groups.map(([en,tel,ids]) => <div className="jr-group" key={en}>
      <h3>{te ? tel : en}</h3>
      {ids.map(i => {
        const [url,Icon,label,name,description,detail] = services[i];
        return <Link key={url} href={url} prefetch={false} onClick={close}>
          <Icon size={26} weight="duotone"/><span>{te ? name : label}<small>{te ? detail : description}</small></span><CaretRight/>
        </Link>
      })}
      {en==="Support" && <Link href="/settings" prefetch={false} onClick={close}><UserCircle size={26}/>{te ? "వివరాలు, అమరికలు" : "Profile and settings"}<CaretRight/></Link>}
    </div>)}
  </>
}

export function Shell({
  path,
  title,
  children,
  secure = false,
}: {
  path: string;
  title: [string, string];
  children: (user: User | null) => ReactNode;
  secure?: boolean;
}) {
  const router = useRouter();
  function changeLanguage(value: boolean) {
    set(value);
    try {
      localStorage.setItem("lang", value ? "te" : "en");
    } catch {
      /* Session only */
    }
    document.documentElement.setAttribute("lang", value ? "te" : "en");
  }
  const [te, set] = useState(false),
    [user, setUser] = useState<User | null>(null),
    [error, fail] = useState(""),
    [done, finish] = useState(false),
    [hour, setHour] = useState<number | null>(null);
  useEffect(() => {
    let lang = false;
    try {
      lang = localStorage.getItem("lang") === "te";
    } catch {
      /* Storage disabled */
    }
    queueMicrotask(() => {
      set(lang);
      setHour(new Date().getHours());
    });
    document.documentElement.lang = lang ? "te" : "en";
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    const online = () => void sync().catch(() => {});
    window.addEventListener("online", online);
    if (!secure && path === "/offline" && navigator.onLine) online();
    if (path === "/")
      void read<User>("me")
        .then((cached) => (cached ? api<User>("me").then(setUser) : undefined))
        .catch(() => {});
    if (secure)
      api<User>("me")
        .then(async (u) => {
          try {
            const old = await read<User>("me");
            if (old && old.key !== u.key) await clear();
            await save("me", u);
            online();
          } catch {
            /* Offline storage is optional. */
          }
          setUser(u);
        })
        .catch((e) => {
          if (!navigator.onLine) location.replace("/offline");
          else if (
            e instanceof Error &&
            e.message === "Sign in" &&
            path !== "/home"
          ) {
            const next = requestedService("?next=" + path);
            router.replace(next ? "/sign-in?next=" + next : "/sign-in");
          } else fail(message(e, lang));
        })
        .finally(() => finish(true));
    return () => window.removeEventListener("online", online);
  }, [secure, path, router]);
  const officer = user && user.role !== "farmer";
  const nav = (secure && path !== "/onboarding") || path === "/offline";
  const menu = useRef<HTMLDialogElement>(null);
  const [more, setMore] = useState(false),
    [bell, setBell] = useState(0),
    [splash, setSplash] = useState<"off" | "show" | "fade">("off");
  useEffect(() => {
    if (path !== "/home" && !new URLSearchParams(location.search).has("splash"))
      return;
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
  }, [path]);
  useEffect(() => {
    if (!user || !secure) return;
    let on = true;
    const poll = async () => {
      try {
        const [n, a] = await Promise.all([
          api<{ unread: number }>("notices"),
          api<{ opened: string | null; until: string }[]>("alerts"),
        ]);
        if (on)
          setBell(
            n.unread +
              a.filter((x) => !x.opened && Date.parse(x.until) > Date.now())
                .length,
          );
      } catch {
        /* Offline or signed out */
      }
    };
    void poll();
    const timer = setInterval(poll, 60000);
    return () => {
      on = false;
      clearInterval(timer);
    };
  }, [user, path, secure]);
  const farmer = [
    ["/home", "Home", "హోమ్", House],
    ["/weather", "Weather", "వాతావరణం", CloudRain],
    ["/doctor", "Doctor", "డాక్టర్", Camera],
    ["/market", "Market", "మార్కెట్", Storefront],
    ["/crops", "Crops", "పంటలు", Plant],
    ["/alerts", "Alerts", "సూచనలు", Bell],
    ["/settings", "Profile", "వివరాలు", UserCircle],
  ] as const;
  const staff = [
    ["/officer", "Dashboard", "జిల్లా", House],
    ["/officer/compose", "Compose", "రాయండి", NotePencil],
    ["/officer/approvals", "Approvals", "ఆమోదాలు", Shield],
    ["/officer/photos", "Photos", "ఫోటోలు", Camera],
    ["/alerts", "Alerts", "సూచనలు", Bell],
    ["/settings", "Profile", "వివరాలు", UserCircle],
  ] as const;
  const canReview =
    user?.role === "admin" || user?.role === "agriculture_officer";
  const mobileStaff = [
    staff[0],
    staff[1],
    staff[2],
    canReview ? staff[3] : staff[4],
  ] as const;
  const current = (url: string) =>
    path === url ||
    (["/market", "/doctor"].includes(url) && path.startsWith(url + "/"));
  const links = (mobile: boolean) =>
    (mobile ? mobileStaff : officer ? staff : farmer)
      .filter(([url]) => url !== "/officer/photos" || canReview)
      .map(([url, en, t, Icon]) => (
        <Link
          prefetch={false}
          key={url}
          href={url}
          aria-current={current(url) ? "page" : undefined}
        >
          {mobile && <Icon size={22} />}
          {te ? t : en}
        </Link>
      ));
  const sheet: [string, string, string][] = officer
    ? [
        ["/officer/outbreaks", "Outbreak map", "వ్యాధి పటం"],
        ["/expert/knowledge-base", "Knowledge base", "జ్ఞాన భాండారం"],
        ["/alerts", "Alerts", "సూచనలు"],
        ["/settings", "Profile and settings", "వివరాలు, అమరికలు"],
        ...(user?.role === "admin"
          ? ([
              ["/admin", "Administration", "నిర్వహణ"],
              ["/admin/models", "Crop Doctor models", "Crop Doctor మోడల్స్"],
              ["/admin/promotions", "Promotions", "ప్రచారాలు"],
            ] as [string, string, string][])
          : []),
      ]
    : [
        ["/crops", "Crops", "పంటలు"],
        ["/water", "Water", "నీరు"],
        ["/flood-risk", "Flood risk", "వరద ప్రమాదం"],
        ["/cyclone", "Cyclone", "తుఫాను"],
        ["/calendar", "Crop calendar", "పంట క్యాలెండర్"],
        ["/ledger", "Farm ledger", "పొలం ఖాతా"],
        ["/schemes", "Schemes", "పథకాలు"],
        ["/assistant", "Assistant", "సహాయకుడు"],
        ["/alerts", "Alerts", "సూచనలు"],
        ["/settings", "Profile and settings", "వివరాలు, అమరికలు"],
      ];
  const extras = sheet.filter(
    ([url]) => url !== "/expert/knowledge-base" || canReview,
  );
  const intro = introductions[path]?.[te ? 1 : 0] ??
    services.find(([url])=>url===path && !["/weather","/doctor","/market","/crops"].includes(url))?.[te ? 5 : 4];
  if (path === "/" || (path === "/home" && done && !user))
    return (
      <Landing
        te={te}
        changeLanguage={changeLanguage}
        dashboard={
          user
            ? user.role === "admin"
              ? "/admin"
              : officer
                ? "/officer"
                : "/home"
            : undefined
        }
      />
    );
  return (
    <Language.Provider value={te}>
      <main
        data-page={path}
        className={
          path === "/sign-in" || path === "/sign-up" ? "entry" : "workspace"
        }
        onClickCapture={(event) => {
          if (navigator.onLine || !(event.target instanceof Element)) return;
          const link = event.target.closest("a");
          if (
            link &&
            link.origin === location.origin &&
            !link.download &&
            link.pathname !== location.pathname
          ) {
            event.preventDefault();
            event.stopPropagation();
            // A full navigation lets the service worker serve its cached HTML without an RSC request.
            location.assign(new URL("/offline", location.origin));
          }
        }}
      >
        <header>
          <Link prefetch={false} className="brand" href="/">
            <Brand />
          </Link>
          {nav && (
            <nav className="links">
              {links(false)}
              <details
                className="desktop-more"
                onKeyDown={(e) => {
                  if (e.key === "Escape") e.currentTarget.open = false;
                }}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget))
                    e.currentTarget.open = false;
                }}
              >
                <summary>
                  {te ? "మరిన్ని" : "More"} <CaretDown size={14} />
                </summary>
                <div>
                  {extras
                    .filter(
                      ([url]) =>
                        !(officer ? staff : farmer).some(
                          ([primary]) => primary === url,
                        ) && url !== "/admin",
                    )
                    .map(([url, en, tel]) => (
                      <Link prefetch={false} key={url} href={url}>
                        {te ? tel : en}
                      </Link>
                    ))}
                </div>
              </details>
              {user?.role === "admin" && (
                <Link prefetch={false} href="/admin">
                  {te ? "నిర్వహణ" : "Admin"}
                </Link>
              )}
            </nav>
          )}
          {nav && user && (
            <Link
              prefetch={false}
              href="/alerts"
              className="bell"
              aria-label={
                (te ? "సూచనలు" : "Alerts") +
                (bell ? " · " + bell + (te ? " కొత్తవి" : " new") : "")
              }
            >
              <Bell size={20} />
              {bell > 0 && <span className="dot" aria-hidden="true" />}
            </Link>
          )}
          {nav && user && !officer && (
            <Link
              prefetch={false}
              href="/settings"
              className="jr-avatar-link"
              aria-label={te ? "వివరాలు" : "Profile"}
              title={user.name}
            >
              <span className="jr-avatar-circle" aria-hidden="true">
                {user.name.trim().charAt(0).toUpperCase() || "F"}
              </span>
            </Link>
          )}
          <div className="lang">
            {["EN", "తెలుగు"].map((l, i) => (
              <span key={l}>
                <button
                  aria-label={l}
                  onClick={() => changeLanguage(!!i)}
                  aria-pressed={!!i === te}
                >
                  {i ? l : <><span className="jr-english" aria-hidden="true">English</span><span className="jr-en">EN</span></>}
                </button>
              </span>
            ))}
          </div>
        </header>
        <div className={path === "/home" && user && !officer ? "page-heading jr-home-heading" : "page-heading"}>
          {path === "/home" && user && !officer ? (
            <>
              <h1 className="jr-greeting">
                {(() => {
                  const greet =
                    hour === null
                      ? te
                        ? "స్వాగతం"
                        : "Welcome"
                      : hour < 12
                        ? te
                          ? "శుభోదయం"
                          : "Good morning"
                        : hour < 17
                          ? te
                            ? "శుభ మధ్యాహ్నం"
                            : "Good afternoon"
                          : te
                            ? "శుభ సాయంత్రం"
                            : "Good evening";
                  const first = user.name.trim().split(/\s+/)[0] || (te ? "రైతు" : "Farmer");
                  return `${greet}, ${first}`;
                })()}
              </h1>
              <p className="jr-greeting-sub">
                <span>{te ? "మీ వ్యవసాయ సహాయకుడు" : "Your farming assistant"}</span>
                <svg className="jr-swash" viewBox="0 0 120 12" fill="none" aria-hidden="true">
                  <path d="M2 7C26 2 52 11 82 5C98 2 110 4 118 6" stroke="#8CE835" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </p>
            </>
          ) : (
            <>
              {nav && user && (
                <Link
                  prefetch={false}
                  href={
                    user.role === "admin"
                      ? "/admin"
                      : officer
                        ? "/officer"
                        : "/home"
                  }
                >
                  {officer
                    ? te
                      ? "సిబ్బంది"
                      : "Staff workspace"
                    : te
                      ? "నా పొలం"
                      : "My farm"}
                </Link>
              )}
              <h1>{title[te ? 1 : 0]}</h1>
            </>
          )}
        </div>
        {user?.farm && !officer && path!=="/weather" && (
          <Link prefetch={false} href="/onboarding" className="jr-place">
            <MapPin size={17} weight="fill"/>{[user.farm.village,user.farm.district].filter(Boolean).join(", ")}
          </Link>
        )}
        {intro && (!secure || user) && <div className="jr-intro">{intro}</div>}
        {splash !== "off" && (
          <SplashScreen
            te={te}
            fading={splash === "fade"}
            onDismiss={() => setSplash("off")}
          />
        )}
        {secure && !done ? (
          <SplashScreen te={te} />
        ) : secure && !user ? (
          <section>
            {error}
            <Link prefetch={false} href="/sign-in" className="primary">
              {te ? "ప్రవేశించండి" : "Sign in"}
            </Link>
          </section>
        ) : (
          children(user)
        )}
        {nav && (
          <nav className="bottom">
            {officer ? (
              <>
                {links(true)}
                {user && (
                  <button
                    className="plain"
                    aria-haspopup="dialog"
                    aria-expanded={more}
                    onClick={() => {
                      menu.current?.showModal();
                      setMore(true);
                    }}
                  >
                    <DotsThree size={22} weight="bold" />
                    {te ? "మరిన్ని" : "More"}
                  </button>
                )}
              </>
            ) : (
              <>
                <Link
                  prefetch={false}
                  href="/home"
                  aria-current={current("/home") ? "page" : undefined}
                >
                  <House size={22} weight={current("/home") ? "fill" : "regular"} />
                  {te ? "హోమ్" : "Home"}
                </Link>
                {user && (
                  <button
                    className="plain"
                    aria-haspopup="dialog"
                    aria-expanded={more}
                    onClick={() => {
                      menu.current?.showModal();
                      setMore(true);
                    }}
                  >
                    <SquaresFour size={22} weight={more ? "fill" : "regular"} />
                    {te ? "సేవలు" : "Services"}
                  </button>
                )}
                <Link
                  prefetch={false}
                  href="/weather"
                  aria-current={current("/weather") ? "page" : undefined}
                >
                  <CloudSun size={22} weight={current("/weather") ? "fill" : "regular"} />
                  {te ? "వాతావరణం" : "Weather"}
                </Link>
                <Link
                  prefetch={false}
                  href="/assistant"
                  aria-current={current("/assistant") ? "page" : undefined}
                >
                  <ChatCircleDots size={22} weight={current("/assistant") ? "fill" : "regular"} />
                  {te ? "AI అడగండి" : "Ask AI"}
                </Link>
                <Link
                  prefetch={false}
                  href="/settings"
                  aria-current={current("/settings") ? "page" : undefined}
                >
                  <UserCircle size={22} weight={current("/settings") ? "fill" : "regular"} />
                  {te ? "వివరాలు" : "Profile"}
                </Link>
              </>
            )}
          </nav>
        )}
        {nav && user && (
          <dialog
            ref={menu}
            className="scrim"
            onClose={() => setMore(false)}
            onClick={() => menu.current?.close()}
            aria-label={te ? "మరిన్ని" : "More"}
          >
            <div className="sheet" onClick={(e) => e.stopPropagation()}>
              <div className="sheethead">
                <strong>{officer ? (te ? "మరిన్ని" : "More") : (te ? "సేవలు" : "Services")}</strong>
                <button
                  className="plain"
                  aria-label={te ? "మూసివేయండి" : "Close"}
                  onClick={() => menu.current?.close()}
                >
                  <X size={20} />
                </button>
              </div>
              {!officer ? <ServiceDirectory te={te} close={()=>menu.current?.close()}/> : extras.map(([url, en, t]) => (
                <Link
                  prefetch={false}
                  key={url}
                  href={url}
                  className="sheetlink"
                  onClick={() => menu.current?.close()}
                >
                  {te ? t : en}
                </Link>
              ))}
            </div>
          </dialog>
        )}
      </main>
    </Language.Provider>
  );
}
