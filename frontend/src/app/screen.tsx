"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import titles from "./titles.json";
import extraTitles from "./titles.te.json";
import { Shell, Cards, Card, useText } from "./ui";
import { Access, Reset, Onboarding } from "./access";
import { Alerts, Assistant, Cyclone, FarmPage, Crops } from "./farmer";
import { Administration, Officer } from "./staff";
import { Settings, Offline } from "./settings";
import { Doctor, Result, Market, PriceDetail, PriceAlerts, Notices } from "./growth";
import { Calendar, LedgerPage, Schemes, OutbreakMap, Photos, Knowledge, Models, Promotions, DeleteAccount } from "./tools";
import { User } from "./lib";
const names = [
  "మీ పొలం కోసం స్థానిక వాతావరణం",
  "తిరిగి స్వాగతం",
  "మీ ఖాతా సృష్టించండి",
  "పాస్‌వర్డ్ మార్చండి",
  "మీ పొలం నమోదు చేయండి",
  "శుభోదయం",
  "వాతావరణం, వర్షపాతం",
  "మీ పొలం వరద ప్రమాదం",
  "తుఫాను పర్యవేక్షణ",
  "నీటి నిర్వహణ",
  "పంట సిఫార్సులు",
  "Jalaraksha AIని అడగండి",
  "మీ హెచ్చరికలు",
  "వివరాలు మరియు అమరికలు",
  "జిల్లా సమాచారం",
  "హెచ్చరిక రాయండి",
  "హెచ్చరికల సమీక్ష",
  "నిర్వహణ",
  "సేవా నిబంధనలు",
  "గోప్యతా విధానం",
  "మీరు ఆఫ్‌లైన్‌లో ఉన్నారు",
  "పేజీ కనిపించలేదు",
  "లోపం జరిగింది",
];
export function Screen({
  path,
  reset,
}: {
  path: keyof typeof titles;
  reset?: () => void;
}) {
  const index = Object.keys(titles).indexOf(path);
  const open = ["/", "/sign-in", "/sign-up", "/reset-password", "/terms", "/privacy", "/offline", "/404", "/error", "/delete-account"];
  const te = (extraTitles as Record<string, string>)[path] ?? names[index];
  return (
    <Shell
      key={path}
      title={[titles[path], te]}
      secure={!open.includes(path)}
      path={path}
    >
      {(user) => <Content path={path} user={user} reset={reset} />}
    </Shell>
  );
}
function Content({
  path,
  user,
  reset,
}: {
  path: string;
  user: User | null;
  reset?: () => void;
}) {
  const router = useRouter();
  const t = useText();
  if (path === "/sign-in" || path === "/sign-up")
    return <Access signup={path === "/sign-up"} />;
  if (path === "/reset-password") return <Reset />;
  if (path === "/offline") return <Offline />;
  if (path === "/delete-account") return <DeleteAccount />;
  if (path === "/terms" || path === "/privacy")
    return (
      <Cards>
        <section className="legal">
          <h2>{t("Draft for legal review", "చట్టపరమైన సమీక్ష కోసం ముసాయిదా")}</h2>
          {(path === "/terms"
            ? [
                t(
                  "1. Estimates support your decisions.",
                  "1. అంచనాలు మీ నిర్ణయాలకు సహాయపడతాయి.",
                ),
                t(
                  "2. Follow official warnings first.",
                  "2. అధికారిక హెచ్చరికలకు ప్రాధాన్యం ఇవ్వండి.",
                ),
                t("3. Keep your account secure.", "3. ఖాతా భద్రంగా ఉంచండి."),
                t("4. Do not misuse the service.", "4. సేవను దుర్వినియోగం చేయకండి."),
              ]
            : [
                t("We collect: your name, email, password (stored only as a secure hash) or Google sign-in, farm location, village, crop and soil details, crop photos you choose to upload, notes, ledger and calendar entries, price alerts, and a push notification token if you allow notifications.", "మేము సేకరించేవి: మీ పేరు, ఇమెయిల్, పాస్‌వర్డ్ (సురక్షిత హాష్‌గా మాత్రమే) లేదా Google సైన్-ఇన్, పొలం స్థానం, గ్రామం, పంట, నేల వివరాలు, మీరు ఎంచుకుని అప్‌లోడ్ చేసే పంట ఫోటోలు, గమనికలు, ఖాతా, క్యాలెండర్ నమోదులు, ధర హెచ్చరికలు, అనుమతిస్తే పుష్ నోటిఫికేషన్ టోకెన్."),
                t("Why: to show weather, flood and cyclone information for your farm, diagnose crop problems, show market prices, send alerts you asked for, and let agriculture officers help you.", "ఎందుకు: మీ పొలానికి వాతావరణం, వరద, తుఫాను సమాచారం చూపించడానికి, పంట సమస్యలను గుర్తించడానికి, మార్కెట్ ధరలు చూపించడానికి, మీరు కోరిన హెచ్చరికలు పంపడానికి, వ్యవసాయ అధికారులు సహాయం చేయడానికి."),
                t("Location is used only with your consent. Photos are used to improve Crop Doctor only if you tick the permission box.", "మీ అనుమతితోనే స్థానం వాడతాము. అనుమతి పెట్టెను టిక్ చేస్తేనే ఫోటోలను Crop Doctor మెరుగుదలకు వాడతాము."),
                t("Agriculture officers and administrators can see your photos and farm details when you ask for help or when they review alerts. Outbreak maps show only counts, never names.", "మీరు సహాయం కోరినప్పుడు లేదా హెచ్చరికలు సమీక్షించేటప్పుడు వ్యవసాయ అధికారులు, నిర్వాహకులు మీ ఫోటోలు, పొలం వివరాలు చూడగలరు. వ్యాధి పటాలు సంఖ్యలను మాత్రమే చూపిస్తాయి, పేర్లను కాదు."),
                t("Services we use: Open-Meteo and OpenWeather (weather, your farm coordinates are sent), OpenFreeMap (map tiles), Copernicus and NASA FIRMS (satellite data), data.gov.in Agmarknet (prices), Google (sign-in). Our server handles your assistant questions and crop photos locally.", "మేము వాడే సేవలు: Open-Meteo, OpenWeather (వాతావరణం, మీ పొలం కోఆర్డినేట్లు పంపబడతాయి), OpenFreeMap (పటాలు), Copernicus, NASA FIRMS (ఉపగ్రహ డేటా), data.gov.in Agmarknet (ధరలు), Google (సైన్-ఇన్). మీ ప్రశ్నలు, పంట ఫోటోలు మా సర్వర్‌లోనే విశ్లేషించబడతాయి."),
                t("We do not sell your data and do not show targeted advertising based on it. Announcements in the app are chosen by the app, not tracked per person.", "మేము మీ సమాచారాన్ని అమ్మము, దాని ఆధారంగా లక్ష్య ప్రకటనలు చూపించము. యాప్‌లోని ప్రకటనలను యాప్ ఎంచుతుంది, వ్యక్తి వారీగా ట్రాక్ చేయదు."),
                t("You can download your data and delete your account in the app (Profile, then Delete account), or on the page /delete-account without the app. Deletion removes your account, farm details, photos, results, ledger, calendar, price alerts and notifications.", "మీరు యాప్‌లో (వివరాలు, ఖాతా తొలగించండి) లేదా యాప్ లేకుండా /delete-account పేజీలో మీ సమాచారం డౌన్‌లోడ్ చేసి, ఖాతా తొలగించవచ్చు. తొలగింపు మీ ఖాతా, పొలం వివరాలు, ఫోటోలు, ఫలితాలు, ఖాతా పుస్తకం, క్యాలెండర్, ధర హెచ్చరికలు, నోటిఫికేషన్లను తొలగిస్తుంది."),
                ...(process.env.NEXT_PUBLIC_SUPPORT_EMAIL ? [t("Contact · ", "సంప్రదింపు · ") + process.env.NEXT_PUBLIC_SUPPORT_EMAIL] : []),
              ]
          ).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      </Cards>
    );
  if (path === "/error")
    return (
      <Cards>
        <Card title={t("We could not load this page", "పేజీ తెరవలేకపోయాము")}>
          {t(
            "Check your connection and try again.",
            "కనెక్షన్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.",
          )}
        </Card>
        <Card title={t("Recover", "పునరుద్ధరణ")}>
          <button onClick={() => (reset ? reset() : router.push("/home"))}>
            {t("Try again", "మళ్లీ ప్రయత్నించండి")}
          </button>
        </Card>
      </Cards>
    );
  if (!user)
    return (
      <Cards>
        <Card title={t("Nothing here", "ఇక్కడ ఏమీ లేదు")}>
          {t("This address does not match a page.", "ఈ చిరునామాలో పేజీ లేదు.")}
        </Card>
        <Card title={t("Continue", "కొనసాగండి")}>
          <Link prefetch={false} className="primary" href="/home">
            {t("Go to home", "హోమ్‌కు వెళ్లండి")}
          </Link>
        </Card>
      </Cards>
    );
  if (path === "/onboarding") return <Onboarding user={user} />;
  if (path === "/settings") return <Settings user={user} />;
  if (path === "/officer/outbreaks" && user.role !== "farmer") return <OutbreakMap />;
  if (path === "/officer/photos" && (user.role === "agriculture_officer" || user.role === "admin")) return <Photos />;
  if (path === "/expert/knowledge-base" && (user.role === "agriculture_officer" || user.role === "admin")) return <Knowledge user={user} />;
  if (path === "/admin/models" && user.role === "admin") return <Models />;
  if (path === "/admin/promotions" && user.role === "admin") return <Promotions />;
  if (path === "/officer/outbreaks" || path === "/officer/photos" || path === "/expert/knowledge-base" || path.startsWith("/admin/"))
    return (
      <Cards>
        <Card title={t("Access denied", "అనుమతి లేదు")}>{t("Your role cannot open this page.", "మీ పాత్రకు ఈ పేజీ తెరిచే అనుమతి లేదు.")}</Card>
      </Cards>
    );
  if ((path === "/admin" && user.role!=="admin") || (path.startsWith("/officer") && user.role==="farmer"))
    return <Card title={t("Access denied","అనుమతి లేదు")}>{t("Your role cannot open this page.","మీ పాత్రకు ఈ పేజీ తెరిచే అనుమతి లేదు.")}</Card>;
  if (path === "/admin") return <Administration user={user} />;
  if (path.startsWith("/officer")) return <Officer user={user} path={path} />;
  if (path === "/alerts")
    return (
      <>
        <Notices />
        <Alerts user={user} />
      </>
    );
  if (path === "/cyclone") return <Cyclone />;
  if (path === "/assistant") return <Assistant />;
  if (!user.farm)
    return (
      <section>
        <Link prefetch={false} className="primary" href="/onboarding">
          {t("Set up your farm", "మీ పొలం నమోదు చేయండి")}
        </Link>
      </section>
    );
  if (path === "/crops") return <Crops user={user} />;
  if (path === "/doctor") return <Doctor user={user} />;
  if (path === "/doctor/result") return <Result />;
  if (path === "/market") return <Market user={user} />;
  if (path === "/market/item") return <PriceDetail user={user} />;
  if (path === "/market/alerts") return <PriceAlerts />;
  if (path === "/calendar") return <Calendar />;
  if (path === "/ledger") return <LedgerPage />;
  if (path === "/schemes") return <Schemes />;
  return <FarmPage f={user.farm} user={user} path={path} />;
}
