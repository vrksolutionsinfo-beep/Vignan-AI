"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { Users, Globe, List, Warning } from "@phosphor-icons/react";
import { api, Report, Admin, User, Weather, active, Entry } from "./lib";
import {
  Card,
  Cards,
  Stat,
  Row,
  Input,
  useAction,
  useText,
  useData,
} from "./ui";
import { AlertText } from "./farmer";
import { Field } from "./visuals";

export function Administration({ user }: { user: User }) {
  const t = useText(),
    [filter, search] = useState(""),
    [roleFilter, chooseRole] = useState(""),
    coverage = useData<{pilots:string[];active:string[];unavailable:string[]}>("doctor/coverage"),
    { data, state, retry } = useData<Admin>("admin"),
    a = useAction();
  if (!data) return <section>{state}</section>;
  const accounts = data.users.filter(u=>(!roleFilter || u.role===roleFilter) &&
    (u.name+" "+u.email).toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <>
    <section className="jr-admin">
      <div className="stats">
        <Stat title={t("Accounts","ఖాతాలు")} value={data.users.length} />
        <Stat title={t("Source errors","సేవా లోపాలు")} value={data.sources.filter(s=>s.error).length} />
        <Stat title={t("Active models","క్రియాశీల మోడళ్లు")} value={coverage.data?.active.length ?? "—"} />
        <Stat title={t("Pilot crops","ప్రయోగాత్మక పంటలు")} value={coverage.data?.pilots.length ?? "—"} />
      </div>
      {coverage.state}
      {coverage.data?.unavailable?.length ? <p role="alert">{t("Missing model files", "మోడల్ ఫైళ్లు లేవు")} · {coverage.data.unavailable.join(", ")}</p> : null}
      <div className="actions">
        <Link href="/admin/models">{t("Manage models","మోడళ్లు")}</Link>
        <Link href="/officer/photos">{t("Photo reviews","ఫోటో సమీక్షలు")}</Link>
        <Link href="/admin/promotions">{t("Market data","మార్కెట్ సమాచారం")}</Link>
        <button className="secondary" onClick={()=>{retry();coverage.retry()}}>{t("Refresh","తాజా సమాచారం")}</button>
      </div>
    </section>
    <Cards>
      <Card title={t("Users and roles", "ఖాతాలు మరియు పాత్రలు")}>
        <div className="jr-filters">
          <input type="search" aria-label={t("Find accounts","ఖాతాలు వెతకండి")} placeholder={t("Name or email","పేరు లేదా ఇమెయిల్")} value={filter} onChange={e=>search(e.target.value)}/>
          <select aria-label={t("Filter by role","పాత్ర")} value={roleFilter} onChange={e=>chooseRole(e.target.value)}>
            <option value="">{t("All roles","అన్ని పాత్రలు")}</option>
            {[...new Set(data.users.map(u=>u.role))].map(role=><option key={role} value={role}>{role.replaceAll("_"," ")}</option>)}
          </select>
        </div>
        {!accounts.length && <p>{t("No matching accounts","సరిపోయే ఖాతాలు లేవు")}</p>}
        {accounts.map((u) => (
          <label key={u.id}>
            <Row icon={<Users size={20} />} title={u.name} detail={u.email} />
            <select
              aria-label={u.name}
              value={u.role}
              disabled={u.id === user.id || a.busy}
              onChange={(e) => {
                const role = e.target.value;
                if (!window.confirm(t("Change role for ","పాత్ర మార్చాలా? ")+u.email+" · "+u.role+" → "+role+"?")) return;
                void a.run(async () => {
                  await api("roles/" + u.id + "?role=" + role, "PUT");
                  retry();
                });
              }}
            >
              {[
                "farmer",
                "agriculture_officer",
                "disaster_officer",
                "admin",
              ].map((r, i) => (
                <option key={r} value={r}>
                  {t(
                    r.replaceAll("_", " "),
                    ["రైతు", "వ్యవసాయ అధికారి", "విపత్తు అధికారి", "నిర్వాహకులు"][i],
                  )}
                </option>
              ))}
            </select>
          </label>
        ))}
        {a.notice}
      </Card>
      <Card title={t("Data source health", "సమాచార సేవల స్థితి")}>
        {data.sources.map((s) => (
          <Row
            key={s.source}
            icon={<Globe size={20} />}
            title={s.source}
            detail={[s.error ? t(s.error, "సేవ అందుబాటులో లేదు") : "", s.success]
              .filter(Boolean)
              .join(" · ")}
          />
        ))}
      </Card>
      <Card title={t("Audit log", "చర్యల చరిత్ర")}>
        {data.logs.map((l) => (
          <Row
            key={l.id}
            icon={<List size={20} />}
            title={l.event}
            detail={l.at}
          />
        ))}
        {!data.logs.length && t("No entries", "నమోదులు లేవు")}
      </Card>
    </Cards>
    </>
  );
}
function Review({ r, retry }: { r: Entry; retry: () => void }) {
  const t = useText(),
    a = useAction();
  return (
    <details>
      <summary>
        {r.village} · {r.crop}
      </summary>
      <p>{[r.district, r.mandal, r.soil, r.water, r.stage].join(" · ")}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const body = Object.fromEntries(new FormData(e.currentTarget));
          void a.run(async () => {
            await api("review/" + r.id, "POST", body);
            retry();
          });
        }}
      >
        {[
          ["crop", "Suggested crop", "సూచించిన పంట"],
          ["en", "Advice in English", "ఇంగ్లీషు సలహా"],
          ["te", "Advice in Telugu", "తెలుగు సలహా"],
          ["reason", "Reason", "కారణం"],
          ["risks", "Risks", "ప్రమాదాలు"],
          ["source", "Source", "మూలం"],
        ].map(([k, en, te]) => (
          <Input key={k} name={k} label={t(en, te)} />
        ))}
        <select name="confidence" aria-label="Confidence">
          <option>Low</option>
          <option>Medium</option>
          <option>High</option>
        </select>
        <button disabled={a.busy}>{t("Approve advice", "సలహా ఆమోదించండి")}</button>
        {a.notice}
      </form>
    </details>
  );
}
function Dashboard({
  data,
  retry,
  user,
}: {
  data: Report;
  retry: () => void;
  user: User;
}) {
  const t = useText(),
    [index, set] = useState(0),
    area = data.areas[index];
  const w = useData<Weather>(
    area ? "weather?lat=" + area.lat + "&lon=" + area.lon : "",
  );
  const percent = (x: number) =>
    data.delivered ? Math.round((100 * x) / data.delivered) + "%" : "?";
  return (
    <Cards>
      <Card title={t("Risk by mandal", "మండలాల వారీగా ప్రమాదం")}>
        {area ? (
          <>
            <select
              aria-label="District and mandal"
              value={index}
              onChange={(e) => set(Number(e.target.value))}
            >
              {data.areas.map((r, i) => (
                <option key={i} value={i}>
                  {r.district} / {r.mandal}
                </option>
              ))}
            </select>
            <Field
              point={area}
              place={
                t("Estimate", "అంచనా") +
                " · " +
                (w.data?.score ?? "?") +
                " / 100"
              }
            />
            {w.state}
            <small>Open-Meteo · GloFAS · {w.data?.updated}</small>
          </>
        ) : (
          t("No registered farms", "నమోదైన పొలాలు లేవు")
        )}
      </Card>
      <Card title={t("Today", "ఈ రోజు")}>
        <div className="stats">
          <Stat
            title={t("Pending approvals", "పెండింగ్ ఆమోదాలు")}
            value={
              data.alerts.filter((a) => a.state === "pending" && active(a))
                .length
            }
          />
          <Stat
            title={t("Farmers with active alerts", "సూచనలు పొందిన రైతులు")}
            value={data.affected}
          />
          <Stat
            title={t("In-app delivery", "యాప్‌లో అందాయి")}
            value={
              data.target
                ? Math.round((data.delivered * 100) / data.target) + "%"
                : "?"
            }
          />
          <Stat
            title={t("Acknowledged", "స్వీకరించారు")}
            value={percent(data.ack)}
          />
        </div>
        <small>
          Jalaraksha AI · {data.updated} · {data.delivered} {t("delivered", "అందాయి")}
        </small>
      </Card>
      <Card title={t("Mandals to watch", "గమనించాల్సిన మండలాలు")}>
        {data.areas.map((r, i) => (
          <button className="plain" key={i} onClick={() => set(i)}>
            {r.mandal} · {r.count} {t("farmers", "రైతులు")}
          </button>
        ))}
        <div className="actions">
          <Link prefetch={false} href="/officer/compose">
            {t("Compose an alert", "సూచన రాయండి")}
          </Link>
          <Link prefetch={false} href="/officer/approvals">
            {t("Review alerts", "సూచనల సమీక్ష")}
          </Link>
        </div>
      </Card>
      <Card title={t("Report", "నివేదిక")}>
        <a className="primary" href="/api/export" download>
          {t("Export CSV", "CSV డౌన్‌లోడ్")}
        </a>
        <details>
          <summary>{t("Approval log", "ఆమోద చరిత్ర")}</summary>
          {data.alerts
            .filter((a) => a.state !== "pending")
            .map((a) => (
              <p key={a.id}>
                {a.issued} · {a.state} · {a.note}
              </p>
            ))}
        </details>
      </Card>
      {user.role !== "disaster_officer" && (
        <Card title={t("Officer review", "అధికారి సమీక్ష")}>
          {data.reviews.length
            ? data.reviews.map((r) => <Review key={r.id} r={r} retry={retry} />)
            : t("No requests", "అభ్యర్థనలు లేవు")}
        </Card>
      )}
    </Cards>
  );
}
function Compose({ data }: { data: Report }) {
  const router = useRouter();
  const t = useText(),
    a = useAction(),
    [district, set] = useState(data.areas[0]?.district || ""),
    [preview, update] = useState<string[]>([]);
  return (
    <Cards>
      <Card title={t("Alert", "సూచన")}>
        <form
          onChange={(e) => {
            const d = new FormData(e.currentTarget);
            update(
              ["severity", "en", "action", "te", "actionTe"].map((k) =>
                String(d.get(k) || ""),
              ),
            );
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            void a.run(async () => {
              await api("alerts", "POST", {
                ...Object.fromEntries(d),
                mandals: d.getAll("mandals"),
                until: new Date(String(d.get("until"))).toISOString(),
              });
              router.push("/officer/approvals");
            });
          }}
        >
          <label className="field">
            <span>{t("Alert type", "సూచన రకం")}</span>
            <select name="kind">
              {[
                "heavy_rain",
                "flood",
                "cyclone",
                "heat",
                "dry_spell",
                "irrigation",
              ].map((v, i) => (
                <option value={v} key={v}>
                  {t(
                    v.replaceAll("_", " "),
                    ["భారీ వర్షం", "వరద", "తుఫాను", "వేడి", "వర్షాభావం", "సాగునీరు"][i],
                  )}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("Severity", "తీవ్రత")}</span>
            <select name="severity">
              {["Advisory", "Warning", "Danger"].map((v, i) => (
                <option key={v} value={v}>
                  {t(v, ["సూచన", "హెచ్చరిక", "ప్రమాదం"][i])}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("District", "జిల్లా")}</span>
            <select
              required
              name="district"
              value={district}
              onChange={(e) => set(e.target.value)}
            >
              {Array.from(new Set(data.areas.map((r) => r.district))).map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
          </label>
          <label>
            {t("Target mandals", "మండలాలు")}
            <select required name="mandals" multiple>
              {data.areas
                .filter((r) => r.district === district)
                .map((r) => (
                  <option key={r.mandal}>{r.mandal}</option>
                ))}
            </select>
          </label>
          <Input
            label={t("Valid until", "గడువు")}
            type="datetime-local"
            name="until"
          />
          {["Message in English", "What to do", "తెలుగు సందేశం", "ఏం చేయాలి"].map(
            (v, i) => (
              <label className="field" key={v}>
                <span>{v}</span>
                <textarea
                  name={["en", "action", "te", "actionTe"][i]}
                  placeholder={v}
                  required
                  maxLength={1200}
                />
              </label>
            ),
          )}
          {!district && t("No registered farms", "నమోదైన పొలాలు లేవు")}
          <button disabled={!district || a.busy}>
            {t("Send for approval", "ఆమోదం కోసం పంపండి")}
          </button>
          {a.notice}
        </form>
      </Card>
      <Card title={t("Preview", "ముందస్తు వీక్షణ")}>
        <div className="advisory-preview">
          <strong>{district}</strong>
          {!preview.some((v, i) => i > 0 && v) && (
            <p className="entry-note">
              {t(
                "Your English and Telugu messages will appear here as you type.",
                "మీరు రాస్తున్న ఇంగ్లీష్, తెలుగు సందేశాలు ఇక్కడ కనిపిస్తాయి.",
              )}
            </p>
          )}
          {preview.map(
            (v, i) =>
              v && (
                <p key={i} lang={i >= 3 ? "te" : "en"}>
                  {v}
                </p>
              ),
          )}
        </div>
      </Card>
    </Cards>
  );
}
export function Officer({ path, user }: { path: string; user: User }) {
  const { data, state, retry } = useData<Report>("officer"),
    [id, select] = useState(0),
    [note, set] = useState(""),
    a = useAction(),
    t = useText();
  if (!data) return <section>{state}</section>;
  if (path === "/officer")
    return <Dashboard user={user} data={data} retry={retry} />;
  if (path.endsWith("compose")) return <Compose data={data} />;
  const waiting = data.alerts.filter((r) => r.state === "pending" && active(r)),
    r = waiting.find((v) => v.id === id) || waiting[0];
  function decide(approve: boolean) {
    void a.run(
      async () => {
        await api("decide/" + r.id, "POST", { approve, note });
        set("");
        retry();
      },
      approve
        ? t("Approved and sent", "ఆమోదించి పంపారు")
        : t("Rejected", "తిరస్కరించారు"),
    );
  }
  return (
    <Cards>
      <Card title={t("Waiting", "వేచి ఉన్నాయి")}>
        {waiting.length
          ? waiting.map((v) => (
              <button key={v.id} className="plain" onClick={() => select(v.id)}>
                <Warning size={20} />
                {v.kind} · {v.mandals.join(", ")}
              </button>
            ))
          : t("No pending approvals", "పెండింగ్ ఆమోదాలు లేవు")}
      </Card>
      <Card title={t("Selected alert", "ఎంచుకున్న సూచన")}>
        {r && (
          <>
            <AlertText a={r} />
            <p>
              {t(r.te, r.en)} · {t(r.actionTe, r.action)}
            </p>
            <small>
              {r.target} {t("farmers", "రైతులు")}
            </small>
          </>
        )}
      </Card>
      <Card title={t("Decision", "నిర్ణయం")}>
        <div className="stack">
          <input
            aria-label="Note"
            placeholder={t("Note for the log", "గమనిక")}
            maxLength={160}
            value={note}
            onChange={(e) => set(e.target.value)}
          />
          <button disabled={!r || a.busy} onClick={() => decide(true)}>
            {t("Approve and send", "ఆమోదించి పంపండి")}
          </button>
          {a.notice}
        </div>
      </Card>
      <Card title={t("Or", "లేదా")}>
        <button disabled={!r || a.busy} onClick={() => decide(false)}>
          {t("Reject draft", "తిరస్కరించండి")}
        </button>
      </Card>
    </Cards>
  );
}
