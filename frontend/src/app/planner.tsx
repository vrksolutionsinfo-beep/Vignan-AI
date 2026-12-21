"use client";
import { useState } from "react";
import { Plant, ChartBarHorizontal } from "@phosphor-icons/react";
import model from "./ap-planner.json";
import yields from "./ap-yield.json";

const districts: Record<string, string> = {
  Anantapur: "అనంతపురం",
  Chittoor: "చిత్తూరు",
  "East Godavari": "తూర్పు గోదావరి",
  Guntur: "గుంటూరు",
  Kadapa: "కడప",
  Krishna: "కృష్ణా",
  Kurnool: "కర్నూలు",
  Prakasam: "ప్రకాశం",
  "SPSR Nellore": "నెల్లూరు",
  Srikakulam: "శ్రీకాకుళం",
  Visakhapatnam: "విశాఖపట్నం",
  Vizianagaram: "విజయనగరం",
  "West Godavari": "పశ్చిమ గోదావరి",
};
const crops: Record<string, string> = {
  Rice: "వరి",
  Maize: "మొక్కజొన్న",
  Cotton: "పత్తి",
  Groundnut: "వేరుశనగ",
  Chilli: "మిరప",
  "Bengal Gram": "శనగ",
  Onion: "ఉల్లి",
  Tomato: "టమాటా",
};
export function Planner({ te, initial }: { te: boolean; initial?: string }) {
  const t = (a: string, b: string) => (te ? b : a);
  const [district, setDistrict] = useState(
    Object.keys(model).find(
      (x) => x.toLowerCase() === initial?.toLowerCase(),
    ) || "",
  );
  const [season, setSeason] = useState<"Kharif" | "Rabi">("Kharif");
  const rows = model[district as keyof typeof model]?.[season];
  return (
    <section className="planner" id="planner">
      <div className="panel-title">
        <Plant size={26} weight="duotone" />
        <h2>{t("Crop planner", "పంట ప్రణాళిక")}</h2>
      </div>
      <p>
        {t(
          "Compare planting patterns across the former districts of Andhra Pradesh.",
          "ఆంధ్రప్రదేశ్ పాత జిల్లాల వారీగా సాగు వివరాలు పోల్చండి.",
        )}
      </p>
      <div className="planner-controls">
        <select
          value={district}
          aria-label={t("Historical district", "పాత జిల్లా")}
          onChange={(e) => setDistrict(e.target.value)}
        >
          <option disabled value="">
            {t("Choose a former district", "పాత జిల్లా ఎంచుకోండి")}
          </option>
          {Object.keys(model).map((d) => (
            <option value={d} key={d}>
              {t(d, districts[d])}
            </option>
          ))}
        </select>
        <div>
          {(["Kharif", "Rabi"] as const).map((s) => (
            <button
              key={s}
              aria-pressed={season === s}
              onClick={() => setSeason(s)}
            >
              {t(s, s === "Kharif" ? "ఖరీఫ్" : "రబీ")}
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite">
        {rows && (
          <>
            <small className="share-label">
              <ChartBarHorizontal size={17} />
              {t(
                "Estimated area share among eight crops",
                "ఎనిమిది పంటల్లో సాగు విస్తీర్ణ వాటా అంచనా",
              )}{" "}
              · 1997–2014
            </small>
            {rows.map(([crop, value]) => (
              <div className="crop-share" key={crop}>
                <strong>{t(String(crop), crops[crop])}</strong>
                <span>
                  <i style={{ width: value + "%" }} />
                </span>
                {value}%
              </div>
            ))}
          </>
        )}
      </div>
      {district && <AnnualYield district={district} te={te} />}
      <details>
        <summary>
          {t("How to read these estimates", "ఈ అంచనాలను అర్థం చేసుకోవడం")}
        </summary>
        <p>
          {t(
            "The local model ranks the top three of eight crops by recorded area, giving more weight to recent years in the dataset. Historical districts may differ from today’s boundaries. Check current soil, water and local advice before planting.",
            "స్థానిక మోడల్ ఎనిమిది పంటల్లో విస్తీర్ణం ఆధారంగా మొదటి మూడు చూపుతుంది. తుది సంవత్సరాలకు ఎక్కువ బరువు ఇస్తుంది. జిల్లా సరిహద్దులు మారి ఉండవచ్చు. విత్తే ముందు నేల, నీరు, స్థానిక సలహా పరిశీలించండి.",
          )}
        </p>
        <small>
          {t(
            "Source · Indian Crop Production Dataset",
            "మూలం · భారత పంట ఉత్పత్తి సమాచారం",
          )}
        </small>
      </details>
    </section>
  );
}

function AnnualYield({ district, te }: { district: string; te: boolean }) {
  const t = (en: string, tel: string) => (te ? tel : en);
  const [crop, change] = useState<keyof typeof yields.Krishna>("Rice");
  const records = yields[district as keyof typeof yields];
  const selection = records && crop in records ? crop : "Rice";
  const values = records
    ? (records as Partial<typeof yields.Krishna>)[selection]
    : undefined;
  return (
    <details className="yield-history">
      <summary>{t("Compare annual yields", "వార్షిక దిగుబడులు పోల్చండి")}</summary>
      {values ? (
        <>
          <label className="field">
            <span>
              {t("Crop · all seasons combined", "పంట · అన్ని సీజన్లు కలిపి")}
            </span>
            <select
              value={selection}
              aria-label={t("Yield crop", "దిగుబడి పంట")}
              onChange={(e) =>
                change(e.target.value as keyof typeof yields.Krishna)
              }
            >
              {Object.keys(records).map((c) => (
                <option key={c} value={c}>
                  {t(c, crops[c])}
                </option>
              ))}
            </select>
          </label>
          <table aria-live="polite">
            <caption>
              {t(
                "Historical district yield · kg/ha",
                "జిల్లా చారిత్రక దిగుబడి · కిలోలు/హెక్టారు",
              )}
            </caption>
            <thead>
              <tr>
                <th>{t("Year", "ఏడాది")}</th>
                <th>{t("Estimate", "అంచనా")}</th>
                <th>{t("Recorded", "నమోదైనది")}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(values).map(([year, v]) => (
                <tr key={year}>
                  <td>{year}</td>
                  <td>{v.estimate.toLocaleString("en-IN")}</td>
                  <td>{v.actual.toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <small>
            {selection === "Bengal Gram"
              ? t(
                  "Estimate uses the previous year's yield.",
                  "అంచనా గత సంవత్సరం దిగుబడిపై ఆధారపడింది.",
                )
              : t(
                  "Each estimate uses only earlier district yields.",
                  "ప్రతి అంచనాకు గత సంవత్సరాల జిల్లా దిగుబడులు మాత్రమే ఉపయోగించాం.",
                )}{" "}
            {t(
              "ICRISAT annual records end in 2017. Current yields are unknown.",
              "ICRISAT వార్షిక సమాచారం 2017 వరకు మాత్రమే. ప్రస్తుత దిగుబడులు తెలియవు.",
            )}
          </small>
        </>
      ) : (
        <p>
          {t(
            "No comparable ICRISAT yield series for this district and crop.",
            "ఈ జిల్లా, పంటకు సరిపోలే ICRISAT దిగుబడి సమాచారం లేదు.",
          )}
        </p>
      )}
    </details>
  );
}
