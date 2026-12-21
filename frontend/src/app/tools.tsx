"use client";
import Link from "next/link";
import { useContext, useEffect, useState } from "react";
import { CalendarCheck, Wallet, Bank, Bug, Trash, Info, CheckCircle, Camera, Leaf, Warning, Download } from "@phosphor-icons/react";
import { Card, Cards, Input, Row, Stat, Language, useAction, useData, useText } from "./ui";
import { api, clear, upload, User } from "./lib";
import { Field } from "./visuals";
import { CropLogo } from "./crop-logo";

const money = (v: number) => "Rs " + Math.round(v).toLocaleString("en-IN");
const lines = (s: FormDataEntryValue | null) =>
  String(s || "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

// ----------------------------------------------------------------- calendar
type Task = { id: number; state: "open" | "done"; title: string; te?: string; due: string; sensitive: boolean; plan: boolean };
type Stage = {
  id: string;
  name_en: string;
  name_te: string;
  start_day: number;
  end_day: number;
  start_date: string;
  end_date: string;
  focus_en: string;
  focus_te: string;
  status: "done" | "current" | "upcoming";
};
type Guide = {
  supported: boolean;
  crop: string;
  crop_te: string | null;
  sowing: string;
  day: number | null;
  adaptation_en: string;
  adaptation_te: string;
  duration_days: [number, number] | null;
  current_stage: Stage | null;
  stages: Stage[];
  assumptions_en: string;
  assumptions_te: string;
  source_name: string | null;
  source_url: string | null;
};
type Cal = { season?: [string, string]; tasks: Task[]; day: number | null; crop: string | null; stage: string | null; rain_soon: number | null; has_plan: boolean; guide?: Guide | null };
export function Calendar() {
  const t = useText(),
    te = useContext(Language),
    cal = useData<Cal>("calendar", "calendar"),
    a = useAction(),
    today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" }),
    tasks = cal.data?.tasks || [],
    open = tasks.filter((x) => x.state === "open"),
    done = tasks.filter((x) => x.state === "done");
  const rain = cal.data?.rain_soon;
  const guide = cal.data?.guide;
  const activeOpen = open.filter((x) => !x.plan || x.due >= today);
  const earlierPlan = open.filter((x) => x.plan && x.due < today);
  const renderTask = (x: Task) => (
    <div className="row" key={x.id}>
      <CalendarCheck size={20} />
      <div>
        {te && x.te ? x.te : x.title}
        <small className={!x.plan && x.due < today ? "Warning" : ""}>
          {x.due < today
            ? x.plan
              ? t("Earlier in season (unconfirmed) · ", "సీజన్‌లో ముందుది (నిర్ధారించలేదు) · ")
              : t("Overdue · ", "గడువు దాటింది · ")
            : ""}
          {x.due}
          {x.sensitive && rain == null ? t(" · Forecast unavailable", " · వాతావరణ సూచన అందుబాటులో లేదు") : ""}
          {x.sensitive && rain != null && rain >= 10 ? " · " + t("Rain expected: " + rain + " mm. Consider waiting.", "వర్షం: " + rain + " మి.మీ. వేచి ఉండటం మంచిది.") : ""}
        </small>
      </div>
      <button className="plain" style={{ width: 44 }} aria-label={t("Mark done", "పూర్తయింది")} onClick={() => set(x, "done")}>
        <CheckCircle size={22} />
      </button>
    </div>
  );
  const set = (x: Task, state: "open" | "done") => void a.run(async () => { await api("calendar/" + x.id + "/" + state, "PUT"); cal.retry(); });
  return (
    <Cards>
      <Card title={cal.data?.crop ? (te && guide?.crop_te ? guide.crop_te : cal.data.crop) + (cal.data.stage ? " · " + cal.data.stage : "") : t("Season", "సీజన్")}>
        {cal.state || (
          <div className="cal-head">
            {cal.data?.crop && <CropLogo name={cal.data.crop} size={46} />}
            <div className="stats" style={{ flex: 1 }}>
              <Stat title={t("Days since sowing", "విత్తిన తర్వాత రోజులు")} value={cal.data?.day != null ? t("Day ", "రోజు ") + cal.data.day : "?"} />
              <Stat title={t("Open tasks", "పెండింగ్ పనులు")} value={open.length} />
              {guide?.current_stage && (
                <Stat
                  title={t("Estimated stage", "అంచనా దశ")}
                  value={te ? guide.current_stage.name_te : guide.current_stage.name_en}
                />
              )}
            </div>
          </div>
        )}
        {cal.data?.season && <Link className="row" href="/crops">{cal.data.season[te ? 1 : 0]} · {t("Compare crops for this season", "ఈ కాలానికి పంటలు పోల్చండి")} →</Link>}
        {guide && (te ? guide.adaptation_te : guide.adaptation_en) && (
          <p className="cal-note">{te ? guide.adaptation_te : guide.adaptation_en}</p>
        )}
        {cal.data?.crop && !guide?.supported && !cal.data.has_plan && (
          <small>{t("No verified stage-by-stage calendar for this crop yet. Start with a field check and add local tasks below.", "ఈ పంటకు నిర్ధారిత దశలవారీ క్యాలెండర్ ఇంకా లేదు. పొలం తనిఖీతో ప్రారంభించి స్థానిక పనులు క్రింద నమోదు చేయండి.")}</small>
        )}
        {cal.data?.crop && <>
          <p>{t("Inspect leaves today, review soil moisture in two days and compare photos in a week.", "ఈరోజు ఆకులు, రెండు రోజుల్లో నేల తేమ చూసి, వారం తర్వాత ఫోటోలు పోల్చండి.")}</p>
          <button className="secondary" disabled={a.busy} onClick={() => void a.run(async () => {
            await api("calendar/field-checks", "POST", {});
            cal.retry();
          }, t("Field checks scheduled", "తనిఖీలు నమోదు చేశాము"))}>
            {t("Schedule three field checks", "మూడు తనిఖీలు నమోదు చేయండి")}
          </button>
        </>}
      </Card>
      {guide?.supported && guide.stages.length > 0 && (
        <Card title={t("Crop stage guide (sowing to harvest)", "పంట దశల మార్గదర్శి (విత్తనం నుండి కోత వరకు)")}>
          {guide.duration_days && (
            <small>
              {t(
                `Typical duration: ${guide.duration_days[0]}–${guide.duration_days[1]} days from ${guide.sowing}.`,
                `సాధారణ కాలపరిమితి: ${guide.sowing} నుండి ${guide.duration_days[0]}–${guide.duration_days[1]} రోజులు.`,
              )}
            </small>
          )}
          <div className="cal-stages">
            {guide.stages.map((s) => (
              <div key={s.id} className={`cal-stage cal-stage-${s.status}`}>
                <div className="cal-stage-top">
                  <strong>{te ? s.name_te : s.name_en}</strong>{" "}
                  <span className="cal-stage-pill">
                    {s.status === "current"
                      ? t("Current", "ప్రస్తుత దశ")
                      : s.status === "done"
                        ? t("Completed", "పూర్తయింది")
                        : t("Upcoming", "రాబోయేది")}
                  </span>
                </div>
                <small className="cal-stage-dates">
                  {s.start_date} – {s.end_date} · {t("Day", "రోజు")} {s.start_day}–{s.end_day}
                </small>
                <p>{te ? s.focus_te : s.focus_en}</p>
              </div>
            ))}
          </div>
          <small className="cal-assumptions">
            <strong>{t("Assumptions & variability: ", "అంచనా పరిమితులు: ")}</strong>
            {te ? guide.assumptions_te : guide.assumptions_en}
          </small>
          {guide.source_url && guide.source_name && (
            <small>
              {t("Source: ", "మూలం: ")}
              <a href={guide.source_url} target="_blank" rel="noreferrer">
                {guide.source_name}
              </a>
            </small>
          )}
        </Card>
      )}
      <Card title={t("Tasks", "పనులు")}>
        {cal.state || (
          <>
            {activeOpen.length ? (
              activeOpen.map(renderTask)
            ) : (
              <p className="muted">
                {earlierPlan.length
                  ? t("No upcoming tasks. Review earlier seasonal tasks below.", "రాబోయే పనులు లేవు. ముందు సీజన్ పనులను క్రింద చూడండి.")
                  : t("No open tasks.", "పెండింగ్ పనులు లేవు.")}
              </p>
            )}
            {earlierPlan.length > 0 && (
              <details>
                <summary>{t("Earlier seasonal tasks (unconfirmed)", "ముందు సీజన్ పనులు (నిర్ధారించనివి)")} ({earlierPlan.length})</summary>
                {earlierPlan.map(renderTask)}
              </details>
            )}
            {done.length > 0 && (
              <details>
                <summary>{t("Done", "పూర్తయినవి")} ({done.length})</summary>
                {done.slice(-20).map((x) => (
                  <div className="row" key={x.id}>
                    <CheckCircle size={20} weight="fill" />
                    <div>
                      {te && x.te ? x.te : x.title}
                      <small>{x.due}</small>
                    </div>
                    <button className="plain" style={{ width: 44 }} aria-label={t("Delete", "తొలగించు")} onClick={() => void a.run(async () => { await api("calendar/" + x.id, "DELETE"); cal.retry(); })}>
                      <Trash size={20} />
                    </button>
                  </div>
                ))}
              </details>
            )}
          </>
        )}
      </Card>
      <Card title={t("Add a task", "పని జోడించండి")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            void a.run(async () => {
              await api("calendar", "POST", { title: String(f.get("title")), due: String(f.get("due")), sensitive: f.get("sensitive") === "on" });
              form.reset();
              cal.retry();
            }, t("Task saved", "పని భద్రపరిచాము"));
          }}
        >
          <Input label={t("Task name", "పని పేరు")} name="title" />
          <Input label={t("Date", "తేదీ")} name="due" type="date" value={today} />
          <label className="check">
            <input type="checkbox" name="sensitive" />
            <span>{t("Spraying or fertiliser (warn me about rain)", "పిచికారీ లేదా ఎరువు (వర్షం గురించి హెచ్చరించండి)")}</span>
          </label>
          <button disabled={a.busy}>{t("Save task", "పని భద్రపరచండి")}</button>
          {a.notice}
        </form>
      </Card>
    </Cards>
  );
}

// ----------------------------------------------------------------- ledger
type Entry = { id: number; kind: "income" | "expense"; amount: number; category: string; day: string; note: string };
type Ledger = { entries: Entry[]; income: number; expense: number; profit: number; acres: number | null; per_acre: number | null; months: { month: string; amount: number }[]; since: string | null };
export function LedgerPage() {
  const t = useText(),
    led = useData<Ledger>("ledger", "ledger"),
    a = useAction(),
    today = new Date().toISOString().slice(0, 10),
    d = led.data,
    peak = Math.max(1, ...(d?.months.map(m => m.amount) ?? []));
  return (
    <Cards>
      <Card title={t("This season", "ఈ సీజన్")}>
        {led.state || (
          <>
            <div className="stats">
              <Stat title={t("Income", "ఆదాయం")} value={d?.income == null ? t("Unavailable","అందుబాటులో లేదు") : money(d.income)} />
              <Stat title={t("Expenses", "ఖర్చులు")} value={d?.expense == null ? t("Unavailable","అందుబాటులో లేదు") : money(d.expense)} />
              <Stat title={t("Profit", "లాభం")} value={d?.profit == null ? t("Unavailable","అందుబాటులో లేదు") : money(d.profit)} />
              <Stat title={t("Profit per acre", "ఎకరాకు లాభం")} value={d?.per_acre != null ? money(d.per_acre) : t("Add acres", "ఎకరాలు జోడించండి")} />
            </div>
            {d?.since && <small>{t("Counted from sowing date", "విత్తిన తేదీ నుండి లెక్క")} {d.since}</small>}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void a.run(async () => { await api("ledger/acres", "PUT", { acres: Number(f.get("acres")) }); led.retry(); }, t("Saved", "భద్రపరిచాము"));
              }}
            >
              <Input label={t("Farm size, acres", "పొలం విస్తీర్ణం, ఎకరాలు")} name="acres" type="number" value={d?.acres ? String(d.acres) : ""} />
              <button className="secondary" disabled={a.busy}>{t("Save acres", "ఎకరాలు భద్రపరచండి")}</button>
            </form>
          </>
        )}
      </Card>
      <Card title={t("Add entry", "నమోదు జోడించండి")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            void a.run(async () => {
              await api("ledger", "POST", { kind: String(f.get("kind")), amount: Number(f.get("amount")), category: String(f.get("category") || ""), day: String(f.get("day")), note: String(f.get("note") || "") });
              form.reset();
              led.retry();
            }, t("Entry saved", "నమోదు భద్రపరిచాము"));
          }}
        >
          <select name="kind" aria-label={t("Type", "రకం")}>
            <option value="expense">{t("Expense", "ఖర్చు")}</option>
            <option value="income">{t("Income", "ఆదాయం")}</option>
          </select>
          <Input label={t("Amount, Rs", "మొత్తం, రూ.")} name="amount" type="number" />
          <Input label={t("Category (seeds, labour…)", "వర్గం (విత్తనాలు, కూలీ…)")} name="category" optional />
          <Input label={t("Date", "తేదీ")} name="day" type="date" value={today} />
          <Input label={t("Note", "గమనిక")} name="note" optional />
          <button disabled={a.busy}>{t("Save entry", "నమోదు భద్రపరచండి")}</button>
          {a.notice}
        </form>
      </Card>
      <Card title={t("Spending by month", "నెలవారీ ఖర్చు")}>
        {led.state || (d?.months.length ? (
          <>
          <div className="jr-spending" aria-hidden="true">
            {d.months.map(m => <div key={m.month}>
              <span>{money(m.amount)}</span>
              <i style={{height: 100 * m.amount / peak}}/>
              <span>{m.month}</span>
            </div>)}
          </div>
          <details><summary>{t("Data table", "పట్టిక")}</summary>
          <table className="tbl">
            <tbody>
              {d.months.map((m) => (
                <tr key={m.month}>
                  <td>{m.month}</td>
                  <td>{money(m.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table></details>
          </>
        ) : (
          <p className="muted">{t("No expenses yet.", "ఇంకా ఖర్చులు లేవు.")}</p>
        ))}
      </Card>
      <Card title={t("Recent entries", "ఇటీవలి నమోదులు")}>
        {d?.entries.slice(0, 25).map((x) => (
          <div className="row" key={x.id}>
            <Wallet size={20} />
            <div>
              {x.kind === "income" ? "+" : "-"} {money(x.amount)} {x.category && "· " + x.category}
              <small>{x.day} {x.note && "· " + x.note}</small>
            </div>
            <button className="plain" style={{ width: 44 }} aria-label={t("Delete entry", "నమోదు తొలగించు")} onClick={() => void a.run(async () => { await api("ledger/" + x.id, "DELETE"); led.retry(); })}>
              <Trash size={20} />
            </button>
          </div>
        ))}
        {d && !d.entries.length && <p className="muted">{t("No entries yet.", "ఇంకా నమోదులు లేవు.")}</p>}
        <a className="row" href="/api/ledger/export" download>
          <Download size={20} /> {t("Download CSV", "CSV డౌన్‌లోడ్")}
        </a>
      </Card>
    </Cards>
  );
}

// ----------------------------------------------------------------- schemes
type Scheme = { id: number; name_en: string; name_te: string; summary_en: string; summary_te: string; tag: string; url: string; verified: string };
export function Schemes() {
  const t = useText(),
    te = useContext(Language),
    list = useData<Scheme[]>("schemes", "schemes"),
    [tag, setTag] = useState("all"),
    shown = (list.data || []).filter((s) => tag === "all" || s.tag === tag);
  return (
    <Cards>
      <Card title={t("Find schemes", "పథకాలు వెతకండి")}>
        <select aria-label={t("Type of scheme", "పథకం రకం")} value={tag} onChange={(e) => setTag(e.target.value)}>
          {[["all", "All", "అన్నీ"], ["income", "Income support", "ఆదాయ మద్దతు"], ["insurance", "Insurance", "బీమా"], ["soil", "Soil", "భూసారం"], ["credit", "Credit", "రుణం"], ["subsidy", "Subsidy", "సబ్సిడీ"], ["other", "Other", "ఇతరాలు"]].map(([v, en, tl]) => (
            <option key={v} value={v}>{t(en, tl)}</option>
          ))}
        </select>
        <small>{t("Rules and dates change. Always confirm on the official website or with your agriculture officer. This list does not decide who is eligible.", "నియమాలు, తేదీలు మారుతాయి. అధికారిక వెబ్‌సైట్‌లో లేదా వ్యవసాయ అధికారితో నిర్ధారించుకోండి. అర్హతను ఈ జాబితా నిర్ణయించదు.")}</small>
      </Card>
      {list.state || shown.map((s) => (
        <Card key={s.id} title={te ? s.name_te : s.name_en}>
          <p>{te ? s.summary_te : s.summary_en}</p>
          <small>{s.verified ? t("Last checked by officers", "అధికారులు చివరిగా తనిఖీ చేసింది") + " " + s.verified : t("Not yet checked by Jalaraksha AI officers", "Jalaraksha AI అధికారులు ఇంకా తనిఖీ చేయలేదు")}</small>
          {s.url ? (
            <a className="primary" href={s.url} target="_blank" rel="noopener noreferrer">
              <Bank size={20} /> {t("Official website", "అధికారిక వెబ్‌సైట్")}
            </a>
          ) : (
            <small>{t("Ask your bank or agriculture officer.", "మీ బ్యాంకు లేదా వ్యవసాయ అధికారిని అడగండి.")}</small>
          )}
        </Card>
      ))}
    </Cards>
  );
}

// ----------------------------------------------------------------- officer: outbreaks and photo reviews
type Outbreaks = { reports: number; clusters: { label: string; name: string; crop: string; district: string; mandal: string; reports: number; farmers: number; lat: number | null; lon: number | null }[]; most: string | null; mandal: string | null; updated: string };
export function OutbreakMap() {
  const t = useText(),
    d = useData<Outbreaks>("officer/outbreaks"),
    top = d.data?.clusters.find((c) => c.lat != null);
  return (
    <Cards>
      <Card title={t("Reported crop problems", "నివేదిత పంట సమస్యలు")}>
        {d.state || (
          <>
            {top && top.lat != null && top.lon != null && <Field point={{ lat: top.lat, lon: top.lon }} place={top.name + " · " + top.mandal} />}
            <div className="stats">
              <Stat title={t("Reports, last 14 days", "గత 14 రోజుల నివేదికలు")} value={d.data?.reports} />
              <Stat title={t("Clusters", "సమూహాలు")} value={d.data?.clusters.length} />
              <Stat title={t("Most reported", "ఎక్కువగా నివేదించినది")} value={d.data?.most || "-"} />
              <Stat title={t("Highest", "అత్యధికం")} value={d.data?.mandal || "-"} />
            </div>
            <small>{t("A cluster needs at least 3 different farmers. No names are shown.", "ఒక సమూహానికి కనీసం 3 వేర్వేరు రైతులు అవసరం. పేర్లు చూపించము.")}</small>
          </>
        )}
      </Card>
      <Card title={t("Clusters to review", "పరిశీలించాల్సిన సమూహాలు")}>
        {d.data?.clusters.length ? (
          d.data.clusters.map((c) => (
            <div key={c.label + c.mandal}>
              <Row icon={<Bug size={20} />} title={c.name + " · " + c.crop} detail={c.mandal + ", " + c.district + " · " + c.reports + " " + t("reports", "నివేదికలు") + ", " + c.farmers + " " + t("farmers", "రైతులు")} />
              <Link prefetch={false} className="actions" href="/officer/compose">
                {t("Write an advisory", "సూచన రాయండి")}
              </Link>
            </div>
          ))
        ) : (
          <p className="muted">{t("No clusters in the last 14 days.", "గత 14 రోజుల్లో సమూహాలు లేవు.")}</p>
        )}
      </Card>
    </Cards>
  );
}
type Q = { id: number; state: string; at: string; crop: string; photos: string[]; top3: { label: string; prob: number }[]; notes: string; mandal: string | null; district: string | null; consent: boolean; reason: string | null; asked?: string };
export function Photos() {
  const t = useText(),
    q = useData<Q[]>("expert/queue"),
    kb = useData<{ id: number; state: string; crop: string; label: string; name_en: string }[]>("expert/kb"),
    a = useAction();
  return (
    <Cards>
      {q.state || (q.data?.length ? (
        q.data.map((c) => (
          <Card key={c.id} title={c.crop + " · " + (c.mandal || "")}>
            <div className="thumbs">
              {c.photos.map((p, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p} src={"/api/doctor/images/" + p} alt={t("Crop photo ", "పంట ఫోటో ") + (i + 1)} />
              ))}
            </div>
            {c.notes && <p>{c.notes}</p>}
            {c.top3.length > 0 && <small>{t("Model suggestion", "మోడల్ సూచన")}: {c.top3.map((x) => x.label + " " + Math.round(x.prob * 100) + "%").join(", ")}</small>}
            <small>{c.asked ? t("Farmer asked for help", "రైతు సహాయం కోరారు") : t("Waiting for review", "సమీక్ష కోసం వేచి ఉంది")} · {new Date(c.at).toLocaleString()}</small>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void a.run(async () => {
                  await api("expert/checks/" + c.id + "/answer", "POST", { label: String(f.get("label")), severity: String(f.get("severity")), note_en: String(f.get("note_en") || ""), note_te: String(f.get("note_te") || ""), training: f.get("training") === "on" });
                  q.retry();
                }, t("Reply sent", "సమాధానం పంపాము"));
              }}
            >
              <input name="label" list={"labels" + c.id} required maxLength={80} aria-label={t("Problem name (use the knowledge base label)", "సమస్య పేరు (జ్ఞాన భాండార లేబుల్)")} placeholder={t("Problem label, e.g. leaf_blast, healthy", "సమస్య లేబుల్, ఉదా. leaf_blast, healthy")} />
              <datalist id={"labels" + c.id}>
                {kb.data?.filter((k) => k.crop.toLowerCase() === c.crop.toLowerCase()).map((k) => <option key={k.id} value={k.label}>{k.name_en}</option>)}
                <option value="healthy" />
                <option value="other" />
              </datalist>
              <select name="severity" aria-label={t("Severity", "తీవ్రత")}>
                {["Low", "Moderate", "High"].map((s) => <option key={s}>{s}</option>)}
              </select>
              <textarea name="note_en" maxLength={800} rows={2} aria-label="English note" placeholder="English note" />
              <textarea name="note_te" maxLength={800} rows={2} aria-label="తెలుగు గమనిక" placeholder="తెలుగు గమనిక" />
              <label className="check">
                <input type="checkbox" name="training" disabled={!c.consent} />
                <span>{c.consent ? t("Add to training data (farmer allowed)", "శిక్షణ డేటాకు జోడించండి (రైతు అనుమతించారు)") : t("Farmer did not allow training use", "శిక్షణకు రైతు అనుమతించలేదు")}</span>
              </label>
              <button disabled={a.busy}>{t("Send reply", "సమాధానం పంపండి")}</button>
            </form>
          </Card>
        ))
      ) : (
        <Card title={t("Photo reviews", "ఫోటో సమీక్షలు")}><p className="muted">{t("No photos waiting.", "ఫోటోలు వేచి లేవు.")}</p></Card>
      ))}
      {a.notice && <Card title={t("Status", "స్థితి")}>{a.notice}</Card>}
    </Cards>
  );
}

// ----------------------------------------------------------------- knowledge base, templates, schemes admin
type KB = { id: number; state: string; author: string; crop: string; label: string; name_en: string; name_te: string; part: string; cause: string; symptoms_en: string; symptoms_te: string; lookalikes: string; conditions: string; spread: string; damage: string; severity_notes: string; cultural_en: string[]; cultural_te: string[]; organic_en: string[]; organic_te: string[]; chemical: { active: string; product_class: string; dose: string; interval: string; phi_days: number | null; source: string }[]; prevention_en: string[]; prevention_te: string[]; expert_when: string; sources: { title: string; publisher: string; year: string }[]; humidity_min: number | null; rain_mm: number | null };
export function Knowledge({ user }: { user: User }) {
  const t = useText(),
    list = useData<KB[]>("expert/kb"),
    banned = useData<{ id: number; name: string }[]>("expert/banned"),
    schemes = useData<Scheme[]>("schemes"),
    a = useAction(),
    [sel, setSel] = useState<KB | null>(null),
    admin = user.role === "admin";
  const join = (x?: string[]) => (x || []).join("\n");
  return (
    <Cards>
      <Card title={t("Entries", "నమోదులు")}>
        {list.state || list.data?.map((k) => (
          <div key={k.id}>
            <Row icon={<Leaf size={20} />} title={k.crop + ": " + k.name_en} detail={k.state + " · " + k.author} />
            <div className="actions">
              <button className="plain" onClick={() => setSel(k)}>{t("Edit", "సవరించు")}</button>
              {k.state === "draft" && <button className="plain" onClick={() => void a.run(async () => { await api("expert/kb/" + k.id + "/submit", "POST"); list.retry(); })}>{t("Submit", "సమర్పించు")}</button>}
              {k.state === "review" && (
                <>
                  <button className="plain" onClick={() => void a.run(async () => { await api("expert/kb/" + k.id + "/approve?te_reviewed=true", "POST"); list.retry(); })}>{t("Approve, Telugu checked", "ఆమోదించు, తెలుగు తనిఖీ")}</button>
                  <button className="plain" onClick={() => void a.run(async () => { await api("expert/kb/" + k.id + "/approve?te_reviewed=false", "POST"); list.retry(); })}>{t("Approve, English only", "ఆమోదించు, ఇంగ్లీష్ మాత్రమే")}</button>
                </>
              )}
              {k.state !== "retired" && <button className="plain" onClick={() => void a.run(async () => { await api("expert/kb/" + k.id + "/retire", "POST"); list.retry(); })}>{t("Retire", "ఆపివేయి")}</button>}
            </div>
          </div>
        ))}
        {list.data && !list.data.length && <p className="muted">{t("No entries yet. Add the first one below.", "ఇంకా నమోదులు లేవు. మొదటిది క్రింద జోడించండి.")}</p>}
        {a.notice}
      </Card>
      <Card title={sel ? t("Edit entry", "నమోదు సవరించు") : t("New entry", "కొత్త నమోదు")}>
        <form
          key={sel?.id || "new"}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              s = (k: string) => String(f.get(k) || "");
            const body = {
              crop: s("crop"), label: s("label"), name_en: s("name_en"), name_te: s("name_te"), part: s("part"), cause: s("cause"),
              symptoms_en: s("symptoms_en"), symptoms_te: s("symptoms_te"), lookalikes: s("lookalikes"), conditions: s("conditions"), spread: s("spread"), damage: s("damage"), severity_notes: s("severity_notes"),
              cultural_en: lines(f.get("cultural_en")), cultural_te: lines(f.get("cultural_te")), organic_en: lines(f.get("organic_en")), organic_te: lines(f.get("organic_te")),
              prevention_en: lines(f.get("prevention_en")), prevention_te: lines(f.get("prevention_te")), expert_when: s("expert_when"),
              sources: lines(f.get("sources")).map((l) => { const [title, publisher, year] = l.split("|").map((x) => x.trim()); return { title, publisher, year }; }),
              chemical: lines(f.get("chemical")).map((l) => { const [active, product_class, dose, interval, phi, source] = l.split("|").map((x) => x.trim()); return { active, product_class, dose, interval, phi_days: phi ? Number(phi) : null, source }; }),
              humidity_min: s("humidity_min") ? Number(s("humidity_min")) : null, rain_mm: s("rain_mm") ? Number(s("rain_mm")) : null,
            };
            void a.run(async () => {
              await (sel ? api("expert/kb/" + sel.id, "PUT", body) : api("expert/kb", "POST", body));
              setSel(null);
              list.retry();
            }, t("Saved as draft", "డ్రాఫ్ట్‌గా భద్రపరిచాము"));
          }}
        >
          <Input label={t("Crop", "పంట")} name="crop" value={sel?.crop} />
          <Input label={t("Label (lowercase, underscores)", "లేబుల్ (చిన్న అక్షరాలు, అండర్‌స్కోర్)")} name="label" value={sel?.label} />
          <Input label={t("Name, English", "పేరు, ఇంగ్లీష్")} name="name_en" value={sel?.name_en} />
          <Input label="పేరు, తెలుగు" name="name_te" value={sel?.name_te} optional />
          <Input label={t("Part affected", "ప్రభావిత భాగం")} name="part" value={sel?.part} optional />
          <Input label={t("Cause", "కారణం")} name="cause" value={sel?.cause} optional />
          <textarea name="symptoms_en" required rows={3} defaultValue={sel?.symptoms_en} aria-label={t("Symptoms, English", "లక్షణాలు, ఇంగ్లీష్")} placeholder={t("Symptoms, English", "లక్షణాలు, ఇంగ్లీష్")} />
          <textarea name="symptoms_te" rows={3} defaultValue={sel?.symptoms_te} aria-label="లక్షణాలు, తెలుగు" placeholder="లక్షణాలు, తెలుగు" />
          {([["lookalikes", "Look-alikes"], ["conditions", "Conditions that favour it"], ["spread", "How it spreads"], ["damage", "Damage if untreated"], ["severity_notes", "Severity levels"]] as const).map(([k, l]) => (
            <Input key={k} label={l} name={k} value={sel?.[k]} optional />
          ))}
          {([["cultural_en", "Field practices, English (one per line)"], ["cultural_te", "Field practices, Telugu"], ["organic_en", "Natural methods, English"], ["organic_te", "Natural methods, Telugu"], ["prevention_en", "Prevention, English"], ["prevention_te", "Prevention, Telugu"]] as const).map(([k, l]) => (
            <textarea key={k} name={k} rows={2} defaultValue={join(sel?.[k])} aria-label={l} placeholder={l} />
          ))}
          <textarea name="chemical" rows={3} defaultValue={(sel?.chemical || []).map((c) => [c.active, c.product_class, c.dose, c.interval, c.phi_days ?? "", c.source].join(" | ")).join("\n")} aria-label="Chemical options" placeholder="Chemical: active | class | dose | interval | days before harvest | source (one per line)" />
          <textarea name="sources" rows={2} defaultValue={(sel?.sources || []).map((x) => [x.title, x.publisher, x.year].join(" | ")).join("\n")} aria-label="Sources" placeholder="Source: title | publisher | year (one per line)" />
          <Input label={t("Call an expert if", "ఎప్పుడు నిపుణుడిని సంప్రదించాలి")} name="expert_when" value={sel?.expert_when} optional />
          <Input label={t("Risk rule: humidity at least %", "ప్రమాద నియమం: తేమ కనీసం %")} name="humidity_min" type="number" value={sel?.humidity_min != null ? String(sel.humidity_min) : ""} optional />
          <Input label={t("Risk rule: rain in 3 days at least mm", "ప్రమాద నియమం: 3 రోజుల వర్షం కనీసం మి.మీ")} name="rain_mm" type="number" value={sel?.rain_mm != null ? String(sel.rain_mm) : ""} optional />
          <small>{t("Chemical advice needs a named source. Every entry needs a second person to approve.", "రసాయన సలహాకు మూలం అవసరం. ప్రతి నమోదును రెండో వ్యక్తి ఆమోదించాలి.")}</small>
          <button disabled={a.busy}>{t("Save draft", "డ్రాఫ్ట్ భద్రపరచండి")}</button>
          {sel && <button type="button" className="secondary" onClick={() => setSel(null)}>{t("Cancel", "రద్దు")}</button>}
        </form>
      </Card>
      <Card title={t("Season calendar template", "సీజన్ క్యాలెండర్ మూస")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const steps = lines(f.get("steps")).map((l) => { const [day, en, tl, sens] = l.split("|").map((x) => x.trim()); return { day: Number(day), en, te: tl, sensitive: sens === "y" }; });
            void a.run(async () => { await api("expert/templates", "PUT", { crop: String(f.get("crop")), steps }); }, t("Template saved", "మూస భద్రపరిచాము"));
          }}
        >
          <Input label={t("Crop", "పంట")} name="crop" />
          <textarea name="steps" required rows={4} aria-label="Steps" placeholder="days after sowing | English | Telugu | y if spraying or fertiliser (one per line)" />
          <button disabled={a.busy}>{t("Save template", "మూస భద్రపరచండి")}</button>
        </form>
      </Card>
      <Card title={t("Government schemes list", "ప్రభుత్వ పథకాల జాబితా")}>
        {schemes.data?.map((s) => (
          <div className="row" key={s.id}>
            <Bank size={20} />
            <div>{s.name_en}<small>{s.verified || t("not verified", "తనిఖీ కాలేదు")}</small></div>
            <button className="plain" style={{ width: 44 }} aria-label={t("Remove", "తొలగించు")} onClick={() => void a.run(async () => { await api("expert/schemes/" + s.id, "DELETE"); schemes.retry(); })}><Trash size={20} /></button>
          </div>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form),
              g = (k: string) => String(f.get(k) || "");
            void a.run(async () => {
              await api("expert/schemes", "POST", { name_en: g("name_en"), name_te: g("name_te"), summary_en: g("summary_en"), summary_te: g("summary_te"), tag: g("tag"), url: g("url"), verified: g("verified") });
              form.reset();
              schemes.retry();
            }, t("Scheme added", "పథకం జోడించాము"));
          }}
        >
          <Input label="Name, English" name="name_en" />
          <Input label="పేరు, తెలుగు" name="name_te" />
          <Input label="Summary, English" name="summary_en" />
          <Input label="సారాంశం, తెలుగు" name="summary_te" />
          <select name="tag" aria-label="Type">{["income", "insurance", "soil", "credit", "subsidy", "other"].map((x) => <option key={x}>{x}</option>)}</select>
          <Input label="Official https link (optional)" name="url" optional />
          <Input label="Last verified (YYYY-MM-DD)" name="verified" optional />
          <button disabled={a.busy}>{t("Add scheme", "పథకం జోడించండి")}</button>
        </form>
      </Card>
      {admin && (
        <Card title={t("Not allowed chemicals", "అనుమతి లేని రసాయనాలు")}>
          <small>{t("Import the current banned and restricted list from the official registration authority. Entries here block saving.", "అధికారిక నమోదు సంస్థ నుండి ప్రస్తుత నిషేధిత జాబితా నమోదు చేయండి. ఇక్కడి నమోదులు భద్రపరచడాన్ని ఆపుతాయి.")}</small>
          {banned.data?.map((b) => (
            <div className="row" key={b.id}>
              <Warning size={20} />
              <div>{b.name}</div>
              <button className="plain" style={{ width: 44 }} aria-label={t("Remove", "తొలగించు")} onClick={() => void a.run(async () => { await api("expert/banned/" + b.id, "DELETE"); banned.retry(); })}><Trash size={20} /></button>
            </div>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; const f = new FormData(form); void a.run(async () => { await api("expert/banned", "POST", { name: String(f.get("name")) }); form.reset(); banned.retry(); }); }}>
            <Input label={t("Active ingredient name", "క్రియాశీల పదార్థం పేరు")} name="name" />
            <button disabled={a.busy}>{t("Add to list", "జాబితాకు జోడించండి")}</button>
          </form>
        </Card>
      )}
    </Cards>
  );
}

// ----------------------------------------------------------------- admin: models, promotions, market data
type Model = { id: number; state: string; crop: string; version: string; file: string; classes: string[]; top1: number; ece: number; reasons: string[]; dataset: string };
type Models = { models: Model[]; labelled: number; per_label: Record<string, number>; queue: number; gate: { accuracy: number; recall: number; ece: number; images: number } };
const pairs = (s: string) => Object.fromEntries(s.split(",").map((x) => x.trim()).filter(Boolean).map((x) => { const [k, v] = x.split(":"); return [k.trim(), Number(v)]; }));
export function Models() {
  const t = useText(),
    m = useData<Models>("admin/models"),
    a = useAction(),
    [note, setNote] = useState("");
  return (
    <Cards>
      <Card title={t("Training data", "శిక్షణ డేటా")}>
        {m.state || (
          <>
            <div className="stats">
              <Stat title={t("Officer-labelled photos", "అధికారులు లేబుల్ చేసిన ఫోటోలు")} value={m.data?.labelled} />
              <Stat title={t("Waiting for review", "సమీక్ష కోసం వేచి ఉన్నవి")} value={m.data?.queue} />
            </div>
            <small>
              {t("Release gate", "విడుదల ప్రమాణం")}: {t("accuracy", "కచ్చితత్వం")} ≥ {m.data?.gate.accuracy}, {t("recall per problem", "ప్రతి సమస్యకు రీకాల్")} ≥ {m.data?.gate.recall}, ECE &lt; {m.data?.gate.ece}, ≥ {m.data?.gate.images} {t("field test photos per problem", "ప్రతి సమస్యకు పొలం పరీక్ష ఫోటోలు")}
            </small>
            <button className="secondary" disabled={a.busy} onClick={() => void a.run(async () => { const r = await api<{ file: string; rows: number }>("admin/dataset/export", "POST"); setNote(r.rows + " rows · " + r.file); })}>
              {t("Export dataset manifest", "డేటాసెట్ మానిఫెస్ట్ ఎగుమతి")}
            </button>
            {note && <small role="status">{note}</small>}
          </>
        )}
      </Card>
      <Card title={t("Models", "మోడల్స్")}>
        {m.data?.models.length ? (
          m.data.models.map((x) => (
            <div key={x.id}>
              <Row icon={<Camera size={20} />} title={x.crop + " · " + x.version + " · " + x.state} detail={t("Accuracy", "కచ్చితత్వం") + " " + x.top1 + " · ECE " + x.ece} />
              {x.reasons.length > 0 && x.state !== "active" && <small className="Warning">{x.reasons.join("; ")}</small>}
              <div className="actions">
                {x.state === "active" ? (
                  <button className="plain" onClick={() => void a.run(async () => { await api("admin/models/" + x.id + "/deactivate", "POST"); m.retry(); })}>{t("Deactivate", "నిలిపివేయి")}</button>
                ) : (
                  <button className="plain" disabled={x.reasons.length > 0} onClick={() => void a.run(async () => { await api("admin/models/" + x.id + "/activate", "POST"); m.retry(); })}>{t("Activate", "ప్రారంభించు")}</button>
                )}
              </div>
            </div>
          ))
        ) : (
          <p className="muted">{t("No production models registered. Check Crop Doctor for pilot availability.", "మోడల్స్ నమోదు కాలేదు. రైతులు లక్షణాలు చూసి అవసరమైతే సమీక్ష కోరవచ్చు.")}</p>
        )}
        {a.notice}
      </Card>
      <Card title={t("Register a trained model", "శిక్షణ పొందిన మోడల్ నమోదు")}>
        <small>{t("Train with the ml/ scripts, copy the .onnx file into the models folder, then register the measured results here.", "ml/ స్క్రిప్ట్‌లతో శిక్షణ ఇచ్చి, .onnx ఫైల్‌ను మోడల్స్ ఫోల్డర్‌లో ఉంచి, కొలిచిన ఫలితాలను ఇక్కడ నమోదు చేయండి.")}</small>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              g = (k: string) => String(f.get(k) || "");
            void a.run(async () => {
              await api("admin/models", "POST", { crop: g("crop"), version: g("version"), file: g("file"), classes: g("classes").split(",").map((x) => x.trim()).filter(Boolean), top1: Number(g("top1")), ece: Number(g("ece")), recall: pairs(g("recall")), test_counts: pairs(g("counts")), temperature: Number(g("temperature") || 1), size: Number(g("size") || 224), dataset: g("dataset") });
              m.retry();
            }, t("Registered", "నమోదైంది"));
          }}
        >
          <Input label={t("Crop", "పంట")} name="crop" />
          <Input label={t("Version", "వెర్షన్")} name="version" />
          <Input label={t("File name, e.g. rice-v1.onnx", "ఫైల్ పేరు, ఉదా. rice-v1.onnx")} name="file" />
          <Input label={t("Classes, comma separated, same order as training", "క్లాసులు, కామాతో, శిక్షణ క్రమంలో")} name="classes" />
          <Input label={t("Field test accuracy (0 to 1)", "పొలం పరీక్ష కచ్చితత్వం (0 నుండి 1)")} name="top1" type="number" />
          <Input label="ECE (0 to 1)" name="ece" type="number" />
          <Input label={t("Recall per class, e.g. leaf_blast:0.9, brown_spot:0.8", "ప్రతి క్లాస్ రీకాల్, ఉదా. leaf_blast:0.9")} name="recall" />
          <Input label={t("Field test photos per class, e.g. leaf_blast:120", "ప్రతి క్లాస్ పరీక్ష ఫోటోలు, ఉదా. leaf_blast:120")} name="counts" />
          <Input label={t("Temperature (from calibration)", "ఉష్ణోగ్రత (క్యాలిబ్రేషన్ నుండి)")} name="temperature" type="number" optional />
          <Input label={t("Image size", "ఇమేజ్ సైజు")} name="size" type="number" optional />
          <Input label={t("Dataset version", "డేటాసెట్ వెర్షన్")} name="dataset" optional />
          <button disabled={a.busy}>{t("Register model", "మోడల్ నమోదు")}</button>
        </form>
      </Card>
    </Cards>
  );
}
type PromoRow = { id: number; state: string; title_en: string; url: string; sponsor: string; views: number; clicks: number; starts: string | null; ends: string | null };
export function Promotions() {
  const t = useText(),
    list = useData<PromoRow[]>("admin/promos"),
    a = useAction(),
    [note, setNote] = useState(""),
    dev = process.env.NODE_ENV !== "production";
  return (
    <Cards>
      <Card title={t("Hero announcements", "హీరో ప్రకటనలు")}>
        {list.state || list.data?.map((p) => (
          <div key={p.id}>
            <Row icon={<Info size={20} />} title={p.title_en + (p.sponsor ? " · " + t("Ad", "ప్రకటన") + ": " + p.sponsor : "")} detail={p.state + " · " + p.views + " " + t("views", "వీక్షణలు") + ", " + p.clicks + " " + t("clicks", "క్లిక్‌లు") + " · " + p.url} />
            <button className="plain" onClick={() => void a.run(async () => { await api("admin/promos/" + p.id, "DELETE"); list.retry(); })}>{t("Delete", "తొలగించు")}</button>
          </div>
        ))}
        {a.notice}
      </Card>
      <Card title={t("New announcement", "కొత్త ప్రకటన")}>
        <small>{t("Set a sponsor name only for paid ads. Paid ads are labelled Ad in the app.", "చెల్లింపు ప్రకటనలకే స్పాన్సర్ పేరు పెట్టండి. అవి యాప్‌లో 'ప్రకటన' అని కనిపిస్తాయి.")}</small>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form),
              g = (k: string) => String(f.get(k) || "");
            void a.run(async () => {
              await api("admin/promos", "POST", { title_en: g("title_en"), title_te: g("title_te"), body_en: g("body_en"), body_te: g("body_te"), cta_en: g("cta_en"), cta_te: g("cta_te"), url: g("url"), theme: g("theme"), sponsor: g("sponsor"), starts: g("starts") || null, ends: g("ends") || null, crop: g("crop"), active: true });
              form.reset();
              list.retry();
            }, t("Published", "ప్రచురించాము"));
          }}
        >
          <Input label="Title, English" name="title_en" />
          <Input label="శీర్షిక, తెలుగు" name="title_te" />
          <Input label="Text, English" name="body_en" />
          <Input label="వివరణ, తెలుగు" name="body_te" />
          <Input label="Button, English" name="cta_en" />
          <Input label="బటన్, తెలుగు" name="cta_te" />
          <Input label={t("Link: /market or https://…", "లింక్: /market లేదా https://…")} name="url" />
          <select name="theme" aria-label="Theme"><option>blue</option><option>green</option><option>aqua</option></select>
          <Input label={t("Sponsor (leave empty for our own)", "స్పాన్సర్ (మనదైతే ఖాళీగా ఉంచండి)")} name="sponsor" optional />
          <Input label={t("Only for crop (optional)", "ఈ పంటకు మాత్రమే (ఐచ్ఛికం)")} name="crop" optional />
          <Input label={t("Start date", "ప్రారంభ తేదీ")} name="starts" type="date" optional />
          <Input label={t("End date", "ముగింపు తేదీ")} name="ends" type="date" optional />
          <button disabled={a.busy}>{t("Publish", "ప్రచురించండి")}</button>
        </form>
      </Card>
      <Card title={t("Market data", "మార్కెట్ డేటా")}>
        {note && <p role="status">{note}</p>}
        <form onSubmit={event => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setNote("");
          void a.run(async () => {
            const r = await upload<{rows:number}>("market/import", form);
            setNote(t("Imported price rows", "ధరల వరుసలు జోడించాం") + " · " + r.rows);
          });
        }}>
          <label className="field"><span>{t("Verified Agmarknet CSV · ₹ per quintal", "ధృవీకరించిన అగ్‌మార్క్‌నెట్ CSV · క్వింటాల్‌కు ₹")}</span>
            <input type="file" name="sheet" accept=".csv,text/csv" required />
          </label>
          <small>{t("Use original column names and DD/MM/YYYY dates. Up to 2,000 rows.", "అసలు కాలమ్ పేర్లు, DD/MM/YYYY తేదీలు వాడండి. గరిష్ఠంగా 2,000 వరుసలు.")}</small>
          <button disabled={a.busy}>{t("Import prices", "ధరలు జోడించండి")}</button>
        </form>
        <button disabled={a.busy} onClick={() => void a.run(async () => { const r = await api<{ added: number }>("market/sync", "POST"); setNote("Added " + r.added + " rows"); })}>{t("Fetch prices now", "ఇప్పుడు ధరలు తెచ్చుకోండి")}</button>
        {dev && <button className="secondary" disabled={a.busy} onClick={() => void a.run(async () => { await api("market/sample", "POST"); })}>{t("Load sample prices (development only)", "నమూనా ధరలు లోడ్ చేయండి (అభివృద్ధికి మాత్రమే)")}</button>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              g = (k: string) => String(f.get(k) || "");
            void a.run(async () => { await api("admin/msp", "POST", { crop: g("crop"), season: g("season"), price: Number(g("price")), year: g("year"), source: g("source") }); }, t("MSP saved", "MSP భద్రపరిచాము"));
          }}
        >
          <small>{t("Minimum support price, copied from the official announcement", "కనీస మద్దతు ధర, అధికారిక ప్రకటన నుండి")}</small>
          <Input label={t("Crop (as in prices, e.g. Paddy)", "పంట (ధరల్లో వలె)")} name="crop" />
          <Input label={t("Season", "సీజన్")} name="season" />
          <Input label={t("Rs per quintal", "క్వింటాల్‌కు రూ.")} name="price" type="number" />
          <Input label={t("Marketing year", "మార్కెటింగ్ సంవత్సరం")} name="year" />
          <Input label={t("Source", "మూలం")} name="source" />
          <button disabled={a.busy}>{t("Save MSP", "MSP భద్రపరచండి")}</button>
        </form>
      </Card>
    </Cards>
  );
}

// ----------------------------------------------------------------- account deletion
export function EraseForm() {
  const t = useText(),
    a = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void a.run(async () => {
          await api("account/delete", "POST", { confirm: String(f.get("confirm")), password: String(f.get("password") || ""), reason: String(f.get("reason") || "") });
          await clear().catch(() => {});
          location.replace("/");
        });
      }}
    >
      <div className="warnbox">
        <Warning size={20} />
        <div>
          <strong>{t("This cannot be undone.", "ఇది వెనక్కి తీసుకోలేము.")}</strong>
          <small>{t("Deleted now: your profile, farm details, crop photos and results, calendar, ledger, price alerts, notifications and push subscriptions. Advisories already sent to others and officer audit records are kept without your personal link.", "ఇప్పుడే తొలగేవి: మీ ప్రొఫైల్, పొలం వివరాలు, పంట ఫోటోలు, ఫలితాలు, క్యాలెండర్, ఖాతా, ధర హెచ్చరికలు, నోటిఫికేషన్లు. ఇతరులకు ఇప్పటికే పంపిన సూచనలు, అధికారి రికార్డులు మీ వివరాలు లేకుండా ఉంటాయి.")}</small>
        </div>
      </div>
      <select name="reason" aria-label={t("Reason (optional)", "కారణం (ఐచ్ఛికం)")} defaultValue="">
        <option value="">{t("Reason (optional)", "కారణం (ఐచ్ఛికం)")}</option>
        <option>{t("I no longer farm", "ఇకపై వ్యవసాయం చేయను")}</option>
        <option>{t("The app is not useful", "యాప్ ఉపయోగపడలేదు")}</option>
        <option>{t("Privacy concerns", "గోప్యత ఆందోళనలు")}</option>
        <option>{t("Other", "ఇతరం")}</option>
      </select>
      <label className="field">
        <span>{t("Password", "పాస్‌వర్డ్")}</span>
        <input name="password" type="password" maxLength={256} autoComplete="current-password" aria-label={t("Password (leave empty if you use Google)", "పాస్‌వర్డ్ (Google వాడితే ఖాళీగా ఉంచండి)")} placeholder={t("Password (leave empty if you use Google)", "పాస్‌వర్డ్ (Google వాడితే ఖాళీగా ఉంచండి)")} />
      </label>
      <label className="field">
        <span>DELETE</span>
        <input name="confirm" required pattern="DELETE" aria-label={t("Type DELETE to confirm", "నిర్ధారించడానికి DELETE రాయండి")} placeholder={t("Type DELETE to confirm", "నిర్ధారించడానికి DELETE రాయండి")} autoComplete="off" />
      </label>
      <button className="danger" disabled={a.busy}>
        <Trash size={20} /> {t("Delete my account and data", "నా ఖాతా, సమాచారం తొలగించండి")}
      </button>
      {a.notice}
    </form>
  );
}
export function DeleteAccount() {
  const t = useText(),
    a = useAction(),
    [token, setToken] = useState(""),
    [sent, setSent] = useState(false),
    [gone, setGone] = useState(false);
  useEffect(() => {
    queueMicrotask(() => setToken(location.hash.slice(1)));
  }, []);
  return (
    <Cards>
      <Card title={t("Delete your Jalaraksha AI account", "మీ Jalaraksha AI ఖాతా తొలగించండి")}>
        <p>{t("You can delete your account and data in the app: Profile and settings, then Delete account. You can also request it here, even if you no longer have the app.", "మీరు యాప్‌లో ఖాతా, సమాచారం తొలగించవచ్చు: వివరాలు, అమరికలు, తర్వాత ఖాతా తొలగించండి. యాప్ లేకపోయినా ఇక్కడ కూడా కోరవచ్చు.")}</p>
        <Link prefetch={false} className="primary" href="/settings">{t("Delete in the app", "యాప్‌లో తొలగించండి")}</Link>
      </Card>
      {token ? (
        <Card title={t("Confirm deletion", "తొలగింపు నిర్ధారణ")}>
          {gone ? (
            <p role="status">{t("Your account and data have been deleted.", "మీ ఖాతా, సమాచారం తొలగించబడ్డాయి.")}</p>
          ) : (
            <>
              <p>{t("This permanently deletes your account, farm details, photos and records.", "ఇది మీ ఖాతా, పొలం వివరాలు, ఫోటోలు, రికార్డులను శాశ్వతంగా తొలగిస్తుంది.")}</p>
              <button className="danger" disabled={a.busy} onClick={() => void a.run(async () => { await api("delete-confirm", "POST", { token }); setGone(true); history.replaceState(null, "", location.pathname); })}>
                {t("Yes, delete everything", "అవును, అన్నీ తొలగించండి")}
              </button>
              {a.notice}
            </>
          )}
        </Card>
      ) : (
        <Card title={t("Request deletion by email", "ఇమెయిల్ ద్వారా తొలగింపు కోరండి")}>
          {sent ? (
            <p role="status">{t("If an account exists for this email, we sent a confirmation link. It works for 24 hours.", "ఈ ఇమెయిల్‌కు ఖాతా ఉంటే నిర్ధారణ లింక్ పంపాము. ఇది 24 గంటలు పని చేస్తుంది.")}</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void a.run(async () => { await api("delete-request", "POST", { email: String(f.get("email")) }); setSent(true); });
              }}
            >
              <Input label={t("Email used for your account", "మీ ఖాతా ఇమెయిల్")} name="email" type="email" />
              <button disabled={a.busy}>{t("Send confirmation link", "నిర్ధారణ లింక్ పంపండి")}</button>
              {a.notice}
            </form>
          )}
        </Card>
      )}
      <Card title={t("What happens", "ఏమి జరుగుతుంది")}>
        <p>{t("Deleted when you confirm: profile, farm details, crop photos and results, calendar, ledger, price alerts, notifications, push subscriptions and training photos you shared.", "నిర్ధారించగానే తొలగేవి: ప్రొఫైల్, పొలం వివరాలు, పంట ఫోటోలు, ఫలితాలు, క్యాలెండర్, ఖాతా, ధర హెచ్చరికలు, నోటిఫికేషన్లు, పుష్ సబ్‌స్క్రిప్షన్లు, మీరు ఇచ్చిన శిక్షణ ఫోటోలు.")}</p>
        <p>{t("Kept without your personal link: advisories already sent to farmers and officer audit records.", "మీ వ్యక్తిగత వివరాలు లేకుండా ఉండేవి: రైతులకు ఇప్పటికే పంపిన సూచనలు, అధికారి రికార్డులు.")}</p>
        <p><Link prefetch={false} href="/privacy">{t("Privacy Policy", "గోప్యతా విధానం")}</Link></p>
      </Card>
    </Cards>
  );
}
