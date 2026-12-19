"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Globe, Bell, MapPin, Trash, WifiSlash, Download, ShieldCheck, FileText, Broom } from "@phosphor-icons/react";
import { Cards, Card, Row, Input, useAction, useText, useData } from "./ui";
import { User, api, clear, read, save, Weather, Entry } from "./lib";
import { GoogleButton } from "./access";
import { Rate } from "./farmer";
import { EraseForm } from "./tools";
export function Settings({ user }: { user: User }) {
  const t = useText(),
    a = useAction(),
    b = useAction(),
    { data, retry } = useData<{ enabled: boolean; key: string | null }>("push");
  async function push() {
    if (!data?.key) return;
    if (data.enabled) {
      await api("push", "DELETE");
    } else {
      if (
        !("Notification" in window) ||
        (await Notification.requestPermission()) !== "granted"
      )
        throw Error("Permission required");
      const worker = await navigator.serviceWorker.ready;
      const sub =
        (await worker.pushManager.getSubscription()) ||
        (await worker.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: data.key,
        }));
      await api("push", "POST", {
        endpoint: sub.endpoint,
        ...sub.toJSON().keys,
        lang: t("en", "te"),
      });
    }
    retry();
  }
  const initials = user.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const roles: Record<string, [string, string]> = {
    farmer: ["Farmer", "రైతు"],
    agriculture_officer: ["Agriculture officer", "వ్యవసాయ అధికారి"],
    disaster_officer: ["Disaster officer", "విపత్తు అధికారి"],
    admin: ["Administrator", "నిర్వాహకుడు"],
  };
  const [en, tel] = roles[user.role] || [user.role, user.role];
  return (
    <Cards>
      <Card title={t("Account", "ఖాతా")}>
        <div className="identity">
          <span className="avatar" aria-hidden="true">{initials}</span>
          <div>
            <strong>{user.name}</strong>
            <small>{user.email}</small>
            <small>{t(en, tel)}</small>
          </div>
        </div>
        {user.farm ? (
          <Row icon={<MapPin size={20} />} title={user.farm.village + ", " + user.farm.mandal} detail={user.farm.district + " · " + user.farm.crop + " · " + user.farm.soil + " · " + user.farm.water} />
        ) : (
          <Link prefetch={false} className="primary" href="/onboarding">{t("Set up your farm", "మీ పొలం నమోదు చేయండి")}</Link>
        )}
      </Card>
      <Card title={t("Profile", "వివరాలు")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget));
            void a.run(
              async () => {
                await save("me", await api("profile", "PUT", d));
              },
              t("Saved", "భద్రపరిచాం"),
            );
          }}
        >
          <Input name="name" label={t("Name", "పేరు")} value={user.name} />
          {user.farm && (
            <Input
              name="village"
              label={t("Village", "గ్రామం")}
              value={user.farm.village}
            />
          )}
          <button disabled={a.busy}>{t("Save changes", "భద్రపరచండి")}</button>
          {a.notice}
        </form>
        <div className="actions">
          <Link prefetch={false} href="/onboarding">
            {t("Edit farm", "పొలం వివరాలు")}
          </Link>
          {user.role === "admin" && (
            <Link prefetch={false} href="/admin">
              {t("Administration", "నిర్వహణ")}
            </Link>
          )}
        </div>
        <GoogleButton />
      </Card>
      <Card title={t("Preferences", "ప్రాధాన్యతలు")}>
        <Row
          icon={<Globe size={20} />}
          title={t("Language", "భాష")}
          detail={t("English", "తెలుగు")}
        />
        <Row
          icon={<Bell size={20} />}
          title={t("Push alerts", "హెచ్చరికలు")}
          detail={
            data?.key
              ? t("Allow alerts for your area", "మీ ప్రాంత సూచనలు అనుమతించండి")
              : t("Push service unavailable", "పుష్ సేవ అందుబాటులో లేదు")
          }
        />
        {data?.key && (
          <button disabled={b.busy} onClick={() => void b.run(push)}>
            {data.enabled ? t("Turn off", "ఆపండి") : t("Turn on", "ప్రారంభించండి")}
          </button>
        )}
        <Link prefetch={false} href="/onboarding">
          <Row
            icon={<MapPin size={20} />}
            title={t("Location access", "స్థానం")}
            detail={t("Choose GPS or map pin", "GPS లేదా పటంలో ఎంచుకోండి")}
          />
        </Link>
        <Link prefetch={false} href="/privacy"><Row icon={<ShieldCheck size={20} />} title={t("Privacy Policy", "గోప్యతా విధానం")} /></Link>
        <Link prefetch={false} href="/terms"><Row icon={<FileText size={20} />} title={t("Terms of Service", "సేవా నిబంధనలు")} /></Link>
        <button className="secondary" disabled={b.busy} onClick={() => void b.run(async () => {
          const data = await api<unknown>("account/export");
          const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
          const link = document.createElement("a");
          link.href = url;
          link.download = "vignan-ai-my-data.json";
          link.click();
          URL.revokeObjectURL(url);
        })}>
          <Download size={20} /> {t("Download my data", "నా సమాచారం డౌన్‌లోడ్")}
        </button>
        <button className="secondary" disabled={b.busy} onClick={() => void b.run(async () => { await clear(); }, t("Saved offline data cleared", "ఆఫ్‌లైన్ సమాచారం తొలగించాము"))}>
          <Broom size={20} /> {t("Clear saved offline data", "ఆఫ్‌లైన్ సమాచారం తొలగించండి")}
        </button>
        <details>
          <summary><Trash size={20} /> {t("Delete account", "ఖాతా తొలగించండి")}</summary>
          <EraseForm />
        </details>
        <button
          disabled={b.busy}
          onClick={() =>
            void b.run(async () => {
              await api("logout", "POST");
              await clear();
              location.replace("/");
            })
          }
        >
          {t("Sign out", "నిష్క్రమించండి")}
        </button>
        {b.notice}
      </Card>
    </Cards>
  );
}
export function Offline() {
  const t = useText(),
    [data, set] = useState<{
      user?: User;
      weather?: Weather;
      alerts?: Entry[];
      advice?: Entry[];
    }>({});
  useEffect(() => {
    Promise.all([
      read<User>("me"),
      read<Weather>("weather"),
      read<Entry[]>("alerts"),
      read<Entry[]>("advice"),
    ]).then(([user, weather, alerts, advice]) =>
      set({ user, weather, alerts, advice }),
    ).catch(() => set({}));
  }, []);
  return (
    <Cards>
      <Card title={t("Saved information", "భద్రపరచిన సమాచారం")}>
        <Row
          icon={<WifiSlash size={20} />}
          title={t(
            "Offline · Saved data may be stale",
            "ఆఫ్‌లైన్ · పాత సమాచారం కావచ్చు",
          )}
          detail={data.user?.farm?.updated}
        />
        <p>
          {data.user?.farm?.village} {data.user?.farm?.crop}
        </p>
        {data.weather && (
          <>
            <strong>{t("Last forecast", "చివరి అంచనా")}</strong>
            <small>
              {data.weather.source} · {data.weather.updated}
            </small>
            {data.weather.forecast.slice(0, 8).map((r) => (
              <p key={r.time}>
                {r.time} · {r.temp ?? "…"} °C · {r.rain ?? "…"} mm
              </p>
            ))}
          </>
        )}
        {[...(data.alerts || []), ...(data.advice || [])].map((r) => (
          <div key={r.id}>
            <p>
              {t(r.en, r.te)} {t(r.action, r.actionTe)}
            </p>
            <small>
              {r.source} · {r.at} · {r.until}
            </small>
            {data.user && <Rate user={data.user} id={r.id} />}
          </div>
        ))}
      </Card>
      <Card title={t("Connection", "కనెక్షన్")}>
        <Link prefetch={false} className="primary" href="/home">
          {t("Try again", "మళ్లీ ప్రయత్నించండి")}
        </Link>
      </Card>
    </Cards>
  );
}
