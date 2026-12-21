"use client";
import { Brand, Landing } from "./landing";
import { requestedService } from "./services";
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
  House,
  CloudRain,
  Plant,
  Bell,
  UserCircle,
  NotePencil,
  Shield,
  Camera,
  Storefront,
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
    [done, finish] = useState(false);
  useEffect(() => {
    let lang = false;
    try {
      lang = localStorage.getItem("lang") === "te";
    } catch {
      /* Storage disabled */
    }
    queueMicrotask(() => set(lang));
    document.documentElement.lang = lang ? "te" : "en";
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    const online = () => void sync().catch(() => {});
    window.addEventListener("online", online);
    if (!secure && path === "/offline" && navigator.onLine) online();
    if (path === "/")
      void api<User>("me")
        .then(setUser)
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
    [bell, setBell] = useState(0);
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
  const mobileFarmer = [farmer[0], farmer[1], farmer[2], farmer[3]] as const;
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
    (mobile ? (officer ? mobileStaff : mobileFarmer) : officer ? staff : farmer)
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
          <div className="lang">
            {["EN", "తెలుగు"].map((l, i) => (
              <span key={l}>
                <button
                  onClick={() => changeLanguage(!!i)}
                  aria-pressed={!!i === te}
                >
                  {l}
                </button>
              </span>
            ))}
          </div>
        </header>
        <div className="page-heading">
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
          <h1>
            {path === "/home"
              ? te
                ? "పొలం సమాచారం"
                : "Farm overview"
              : title[te ? 1 : 0]}
          </h1>
          {path === "/home" && user?.farm && (
            <p className="farm-detail">
              {user.farm.village} · {user.farm.district} · {user.farm.crop}
            </p>
          )}
        </div>
        {secure && !done ? (
          <div className="skeleton" />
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
                <strong>{te ? "మరిన్ని" : "More"}</strong>
                <button
                  className="plain"
                  aria-label={te ? "మూసివేయండి" : "Close"}
                  onClick={() => menu.current?.close()}
                >
                  <X size={20} />
                </button>
              </div>
              {extras.map(([url, en, t]) => (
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
