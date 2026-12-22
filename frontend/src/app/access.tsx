"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState, useRef, useContext } from "react";
import Script from "next/script";
import {
  Card,
  Cards,
  Input,
  Language,
  useText,
  useAction,
} from "./ui";
import { api, User, clear } from "./lib";
import { Field } from "./visuals";
import { requestedService, services } from "./services";
import {
  Crosshair,
  Drop,
  MapPin,
  Plant,
} from "@phosphor-icons/react";
type Google = {
  initialize: (data: {
    client_id: string;
    nonce: string;
    callback: (v: { credential: string }) => void;
  }) => void;
  renderButton: (el: HTMLElement, config: object) => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: Google } };
  }
}
async function login(path: string, body: object) {
  const res = await api<User & { confirmEmail?: boolean }>(path, "POST", body);
  if (res.confirmEmail) return false;
  await clear();
  const next = requestedService(location.search);
  location.replace(
    res.role === "admin"
      ? "/admin"
      : res.role !== "farmer"
        ? "/officer"
        : res.farm
          ? next || "/home"
          : next ? "/onboarding?next=" + next : "/onboarding",
  );
  return true;
}
export function GoogleButton() {
  const [ready, set] = useState(false),
    [challenge, setChallenge] = useState<{
      nonce: string;
      client_id: string;
      oauth?: boolean;
    } | null>(null),
    [loadError, setLoadError] = useState(""),
    [oauthError, setOauthError] = useState(""),
    [next, setNext] = useState(""),
    node = useRef<HTMLDivElement>(null),
    t = useText(),
    te = useContext(Language),
    { run, notice } = useAction();
  const callback = useRef(run);
  const refreshChallenge = useRef<() => void>(() => {});
  useEffect(() => {
    callback.current = run;
  }, [run]);
  useEffect(() => {
    if (window.google?.accounts.id) queueMicrotask(() => set(true));
    const params = new URLSearchParams(location.search);
    const err = params.get("oauth_error");
    if (err) queueMicrotask(() => setOauthError(err));
    const requested = requestedService(location.search);
    if (requested) queueMicrotask(() => setNext(requested));
  }, []);
  useEffect(() => {
    let active = true;
    const load = () => {
      api<{ nonce: string; client_id: string; oauth?: boolean }>(
        "challenge",
        "POST",
      )
        .then((res) => {
          if (active) {
            setLoadError("");
            setChallenge(res);
          }
        })
        .catch((e: unknown) => {
          if (active) {
            setLoadError(
              e instanceof Error ? e.message : "Google unavailable",
            );
          }
        });
    };
    refreshChallenge.current = load;
    load();
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const div = node.current;
    const id = window.google?.accounts.id;
    if (!div || !ready || !id || !challenge) return;
    id.initialize({
      client_id: challenge.client_id,
      nonce: challenge.nonce,
      callback: ({ credential }) =>
        void callback.current(async () => {
          try {
            await login("google", { credential });
          } catch (e) {
            refreshChallenge.current();
            throw e;
          }
        }),
    });
    id.renderButton(div, {
      theme: "filled_blue",
      size: "large",
      width: Math.max(200, Math.min(398, div.clientWidth || 320)),
      locale: te ? "te" : "en",
      text: "continue_with",
    });
    return () => {
      div.replaceChildren();
    };
  }, [challenge, ready, te]);
  const oauthUrl = challenge?.oauth
    ? "/api/google/login" + (next ? "?next=" + encodeURIComponent(next) : "")
    : "";
  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        onReady={() => set(true)}
        onLoad={() => set(true)}
        onError={() =>
          setLoadError(t("Google unavailable", "Google అందుబాటులో లేదు"))
        }
      />
      <div
        ref={node}
        aria-label={t("Continue with Google", "Googleతో కొనసాగండి")}
      />
      {oauthUrl && (
        <a className="plain" href={oauthUrl}>
          {t("Continue with Google OAuth", "Google OAuth ద్వారా కొనసాగండి")}
        </a>
      )}
      {oauthError && <small role="alert">{oauthError}</small>}
      {loadError && !oauthUrl && <p role="status">{loadError}</p>}
      {notice}
    </>
  );
}
export function Access({ signup }: { signup: boolean }) {
  const [next, setNext] = useState("");
  const service = services.find(([url]) => url === next);
  const suffix = next ? "?next=" + next : "";
  useEffect(() => {
    const next = requestedService(location.search);
    if (next) queueMicrotask(() => setNext(next));
  }, []);
  const t = useText(),
    { run, busy, notice } = useAction();
  return (
    <>
      {service && <p className="next-service">{t("Continue to ", "తర్వాత ")}<strong>{t(service[2],service[3])}</strong></p>}
    <section className="auth-panel">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const body = Object.fromEntries(new FormData(e.currentTarget));
            void run(
              async () => {
                const ok = await login(signup ? "signup" : "signin", body);
                if (!ok) return;
              },
              signup
                ? t(
                    "Check your email to confirm your account, then sign in.",
                    "మీ ఇమెయిల్‌ను నిర్ధారించి, ఆపై ప్రవేశించండి.",
                  )
                : undefined,
            );
          }}
        >
          {signup && <Input label={t("Full name", "పూర్తి పేరు")} name="name" />}
          <Input label={t("Email", "ఇమెయిల్")} name="email" type="email" />
          <Input
            name="password"
            label={t("Password", "పాస్‌వర్డ్")}
            type="password"
          />
          <button disabled={busy}>
            {signup
              ? t("Create account", "ఖాతా సృష్టించండి")
              : t("Sign in", "ప్రవేశించండి")}
          </button>
          {notice}
        </form>
      <div className="auth-google"><GoogleButton /></div>
      <div className="auth-links">
      {signup ? (
        <>
          <p>
            {t("You agree to the", "మీరు అంగీకరిస్తున్నవి")}{" "}
            <Link prefetch={false} href="/terms">
              {t("Terms", "నిబంధనలు")}
            </Link>{" "}
            {t("and", "మరియు")}{" "}
            <Link prefetch={false} href="/privacy">
              {t("Privacy Policy.", "గోప్యతా విధానం.")}
            </Link>
          </p>
          <Link prefetch={false} href={"/sign-in" + suffix}>
            {t("Sign in", "ప్రవేశించండి")}
          </Link>
        </>
      ) : (
        <>
          <p>
            <Link prefetch={false} href="/reset-password">
              {t(
                "Forgot password? Reset it by email.",
                "పాస్‌వర్డ్ మర్చిపోయారా? ఇమెయిల్ ద్వారా మార్చండి.",
              )}
            </Link>
          </p>
          <p>
            <Link prefetch={false} href={"/sign-up" + suffix}>
              {t("New here? Create an account.", "కొత్తవారా? ఖాతా సృష్టించండి.")}
            </Link>
          </p>
        </>
      )}
      </div>
    </section>
    </>
  );
}
export function Reset() {
  const t = useText(),
    [token, set] = useState(""),
    a = useAction(),
    b = useAction();
  useEffect(() => {
    const handle = requestAnimationFrame(() => set(location.hash.slice(1)));
    return () => cancelAnimationFrame(handle);
  }, []);
  return (
    <Cards>
      <Card title={t("Step 1: request link", "1. లింక్ కోరండి")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            void a.run(
              async () => {
                await api("forgot", "POST", data);
              },
              t("If registered, check your email.", "మీ ఇమెయిల్ చూడండి."),
            );
          }}
        >
          <Input type="email" name="email" label={t("Email", "ఇమెయిల్")} />
          <button disabled={a.busy}>{t("Send reset link", "లింక్ పంపండి")}</button>
          {a.notice}
        </form>
      </Card>
      <Card title={t("Step 2: new password", "2. కొత్త పాస్‌వర్డ్")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            void b.run(async () => {
              if (d.get("password") !== d.get("confirm"))
                throw Error("Passwords differ");
              await api("reset", "POST", {
                token,
                password: d.get("password"),
              });
              location.replace("/sign-in");
            });
          }}
        >
          <Input
            name="password"
            type="password"
            label={t("New password", "కొత్త పాస్‌వర్డ్")}
          />
          <Input
            name="confirm"
            type="password"
            label={t("Confirm password", "పాస్‌వర్డ్ నిర్ధారించండి")}
          />
          <button disabled={!token || b.busy}>
            {t("Save password", "భద్రపరచండి")}
          </button>
          {!token && (
            <small>
              {t("Open the link from your email.", "ఇమెయిల్ లింక్ తెరవండి.")}
            </small>
          )}
          {b.notice}
        </form>
      </Card>
    </Cards>
  );
}
export function Onboarding({ user }: { user: User }) {
  const router = useRouter();
  const t = useText(),
    f = user.farm,
    [pin, set] = useState<{ lat: number; lon: number } | null>(f),
    [cropPick, setCropPick] = useState(f?.crop || ""),
    { run, busy, notice } = useAction();
  const quickCrops = [
    ["Rice", "వరి"],
    ["Tomato", "టమోటా"],
    ["Chilli", "మిర్చి"],
    ["Cotton", "పత్తి"],
    ["Groundnut", "వేరుశనగ"],
    ["Maize", "మొక్కజొన్న"],
  ] as const;
  return (
    <div className="onboard-shell">
      <div className="onboard-hero">
        <div className="onboard-badge">
          <Plant size={16} weight="fill" aria-hidden="true" />
          {t("Step 1 · Farm & Crop Setup", "దశ 1 · పొలం, పంట వివరాలు")}
        </div>
        <h2>
          {t("Personalize Jalaraksha AI for your field", "మీ పొలానికి Jalaraksha AI ని సిద్ధం చేయండి")}
        </h2>
        <p>
          {t(
            "Pin your field location and enter your crop details to unlock FAO 56 irrigation balance, local rainfall alerts, and nearby mandi prices.",
            "FAO 56 నీటి అంచనా, స్థానిక వర్ష సూచనలు, దగ్గరి మండి ధరల కోసం మీ పొలం స్థానం, పంట వివరాలను నమోదు చేయండి.",
          )}
        </p>
      </div>
      <Cards>
        <Card title={t("Pin your farm", "పొలం గుర్తించండి")}>
          <div className="onboard-step-head">
            <MapPin size={18} weight="duotone" aria-hidden="true" />
            <span>
              {pin
                ? t("Pinned at ", "గుర్తించిన స్థానం: ") +
                  pin.lat.toFixed(4) +
                  ", " +
                  pin.lon.toFixed(4)
                : t("Drag pin or use GPS to mark your field", "పిన్‌ను లాగండి లేదా GPS వాడండి")}
            </span>
          </div>
          <div className="onboard-map-wrap">
            <Field
              greenery
              point={pin || { lat: 16.506, lon: 80.648 }}
              pin={set}
              place={
                pin
                  ? pin.lat.toFixed(4) + ", " + pin.lon.toFixed(4)
                  : t("Drag pin to your field", "పిన్‌ను పొలానికి లాగండి")
              }
            />
          </div>
          <button
            type="button"
            className="secondary onboard-gps"
            onClick={() =>
              void run(async () => {
                const p = await new Promise<GeolocationPosition>(
                  (resolve, reject) =>
                    navigator.geolocation.getCurrentPosition(resolve, reject, {
                      timeout: 12000,
                    }),
                );
                set({ lat: p.coords.latitude, lon: p.coords.longitude });
              })
            }
          >
            <Crosshair size={18} weight="bold" aria-hidden="true" />
            {t("Use GPS to locate my field", "నా పొలం కోసం GPS వాడండి")}
          </button>
          <div className="stats onboard-coords">
            {(["lat", "lon"] as const).map((key) => (
              <label key={key} className="field">
                <span>{key === "lat" ? t("Latitude", "అక్షాంశం") : t("Longitude", "రేఖాంశం")}</span>
                <input
                  aria-label={key}
                  placeholder={key}
                  type="number"
                  step="any"
                  value={pin?.[key] ?? ""}
                  onChange={(e) =>
                    set({
                      ...(pin || { lat: 0, lon: 0 }),
                      [key]: Number(e.target.value),
                    })
                  }
                />
              </label>
            ))}
          </div>
        </Card>
        <Card title={t("Crop details", "పంట వివరాలు")}>
          <div className="onboard-quick-wrap">
            <span className="onboard-quick-label">
              <Plant size={16} weight="duotone" aria-hidden="true" />
              {t("Quick select crop", "త్వరిత పంట ఎంపిక")}
            </span>
            <div className="onboard-chips">
              {quickCrops.map(([en, te]) => (
                <button
                  type="button"
                  key={en}
                  className={
                    cropPick.toLowerCase() === en.toLowerCase()
                      ? "onboard-chip active"
                      : "onboard-chip"
                  }
                  onClick={() => setCropPick(en)}
                >
                  {t(en, te)}
                </button>
              ))}
            </div>
          </div>
          <form
            className="onboard-form"
            onSubmit={(e) => {
              e.preventDefault();
              const d = Object.fromEntries(new FormData(e.currentTarget));
              void run(async () => {
                if (!pin) throw Error("Pin your farm");
                await api("farm", "PUT", { ...d, lat: pin.lat, lon: pin.lon });
                await clear();
                router.push(requestedService(location.search) || "/home");
              });
            }}
          >
            <div className="onboard-grid">
              {(
                [
                  ["district", "District", "జిల్లా"],
                  ["mandal", "Mandal", "మండలం"],
                  ["village", "Village", "గ్రామం"],
                  ["crop", "Crop", "పంట"],
                  ["sowing", "Sowing date", "విత్తిన తేదీ"],
                  ["stage", "Growth stage", "దశ"],
                  ["soil", "Soil type", "నేల రకం"],
                  ["water", "Irrigation source", "నీటి వనరు"],
                ] as const
              ).map(([k, en, te]) =>
                k === "crop" ? (
                  <label className="field" key={k}>
                    <span>{t(en, te)}</span>
                    <input
                      aria-label={t(en, te)}
                      placeholder={t(en, te)}
                      name={k}
                      value={cropPick}
                      onChange={(e) => setCropPick(e.target.value)}
                      required
                      maxLength={160}
                      minLength={1}
                    />
                  </label>
                ) : (
                  <Input
                    key={k}
                    name={k}
                    label={t(en, te)}
                    type={k === "sowing" ? "date" : "text"}
                    optional={k === "stage"}
                    value={f?.[k]}
                  />
                ),
              )}
            </div>
            <button className="onboard-submit" disabled={busy}>
              <Drop size={18} weight="fill" aria-hidden="true" />
              {t("Save farm & continue", "పొలం భద్రపరచండి")}
            </button>
            {notice}
          </form>
        </Card>
      </Cards>
    </div>
  );
}
