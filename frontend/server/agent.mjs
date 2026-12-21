import { z } from "zod";
import { hash, today } from "./db.mjs";

// A small local retrieval index. Examples are routing phrases, never farm facts.
// Only these read tools can be called. Database identity comes from the session.
const examples = {
  farm: [
    "my farm",
    "what am I growing",
    "show my field details",
    "my soil type",
    "నా పొలం",
    "నా పంట వివరాలు",
  ],
  scan: [
    "my last scan",
    "what did my photo show",
    "explain my diagnosis",
    "my latest leaf check",
    "చివరి పరీక్ష",
    "నా ఫోటో ఫలితం",
  ],
  tasks: [
    "open tasks",
    "what should I do today",
    "pending work",
    "my next reminder",
    "పనులు",
    "ఈ రోజు ఏం చేయాలి",
  ],
  weather: [
    "rain forecast",
    "will it rain",
    "weather tomorrow",
    "chance of showers",
    "వర్ష సూచన",
    "రేపు వాన పడుతుందా",
  ],
  water: [
    "water needs",
    "should I water my crop",
    "irrigation advice",
    "నీటి అవసరం",
    "నీళ్లు పెట్టాలా",
  ],
  ledger: [
    "my profit",
    "how much did I spend",
    "farm expenses",
    "my income",
    "నా ఖర్చులు",
    "నా లాభం",
  ],
  crops: ["what should I plant", "best crop", "what can I grow", "ఏ పంట వేయాలి"],
  market: ["mandi prices", "market price", "what is my crop worth", "మార్కెట్ ధర"],
};
const grams = (value) => {
  const s =
    " " +
    value
      .normalize("NFC")
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
      .trim() +
    " ";
  return new Set(
    Array.from({ length: s.length - 2 }, (_, i) => s.slice(i, i + 3)),
  );
};
const index = Object.entries(examples).flatMap(([tool, phrases]) =>
  phrases.map((phrase) => [tool, grams(phrase)]),
);
function nearest(text) {
  const input = grams(text);
  let best = 0.54,
    selected;
  for (const [tool, features] of index) {
    const score =
      [...input].filter((x) => features.has(x)).length /
      Math.sqrt(input.size * features.size);
    if (score > best) {
      selected = tool;
      best = score;
    }
  }
  return selected;
}
const inputSchema = z.object({
  lang: z.enum(["en", "te"]),
  text: z.string().trim().min(1).max(500),
  previous: z.enum(Object.keys(examples)).optional(),
});
export async function agent(c, answer) {
  const input = inputSchema.parse(c.b);
  const { lang, text, previous } = input;
  const tel = lang === "te",
    q = text.toLowerCase(),
    t = (a, b) => (tel ? b : a);
  if (
    /pesticide|dose|chemical|fungicide|spray|insecticide|మందు|మోతాదు|పిచికారీ/.test(q)
  )
    return answer(c);
  if (!c.user.farm)
    return {
      text: t(
        "Set up your farm to get answers for your crop and location.",
        "మీ పంట, ప్రాంతం గురించి తెలుసుకోవడానికి పొలం నమోదు చేయండి.",
      ),
      href: "/onboarding",
    };
  const routes = [
    [
      "scan",
      /last (scan|check|result|diagnosis)|my (scan|result|diagnosis)|latest (photo|scan)|చివరి (ఫోటో|పరీక్ష)|నా పరీక్ష/,
    ],
    ["tasks", /calendar|tasks?|remind|పనుల|పనులు|క్యాలెండ/],
    ["ledger", /ledger|expenses?|profit|income|spent|ఖర్చు|లాభం|ఆదాయం/],
    ["market", /market|mandi|price|ధర|మార్కెట్/],
    ["water", /irrigat|water(ing| need| my| the)|నీట|నీరు|నీళ్లు/],
    ["weather", /rain|weather|forecast|వర్ష|వాతావరణ|వాన/],
    ["crops", /which crop|best crop|plant\b|sow\b|ఏ పంట/],
  ];
  const follow =
    /^(and |what about |how about )?(today|tomorrow|next|more|what now|what next|రేపు|ఇంకా|తరువాత)[?.! ]*$/.test(
      q,
    );
  let tools = routes.filter(([, rule]) => rule.test(q)).map(([name]) => name);
  if (
    !tools.length &&
    !/yield|దిగుబడి|season|kharif|rabi|zaid|ఖరీఫ్|రబీ|వేసవి|disease|spot|rust|blight|తెగులు|మచ్చ/.test(
      q,
    )
  ) {
    const match = follow && previous ? previous : nearest(text);
    if (match) tools = [match];
  }
  if (!tools.length) {
    if (/^(hello|hi|help|hey|నమస్కారం)[!. ]*$/.test(q))
      return {
        text: t(
          "What would you like to check? Ask about your last scan, rain, field work or season expenses.",
          "చివరి పరీక్ష, వర్షం, పొలం పనులు లేదా సీజన్ ఖర్చుల గురించి అడగండి.",
        ),
      };
    return answer(c);
  }
  const replies = [];
  let forecast;
  for (const tool of tools.slice(0, 3)) {
    if (tool === "ledger") {
      const { result } = await c.one(
        "select vignan.farmer_api($1,'GET ledger','{}'::jsonb,null::bigint) as result",
        hash(c.token),
      );
      replies.push({
        href: "/ledger",
        text: result.entries.length
          ? t("Season income ₹", "సీజన్ ఆదాయం ₹") +
            result.income +
            t(", expenses ₹", ", ఖర్చులు ₹") +
            result.expense +
            t(", profit ₹", ", లాభం ₹") +
            result.profit
          : t("No ledger entries yet.", "ఇంకా ఖాతా నమోదులు లేవు."),
      });
      continue;
    }
    const extra =
      tool === "market" || tool === "crops"
        ? text
        : (tool === "weather" || tool === "water") && /tomorrow|రేపు/.test(q)
          ? "tomorrow"
          : "";
    const prompt = examples[tool][0] + " " + extra;
    const weather = () =>
      (forecast ??= c.weather(c.user.farm).then((w) => {
        const age = Date.now() - Date.parse(w?.updated);
        if (!(
          age >= -300000 &&
          age <= 86400000 &&
          w.days?.some((d) => d.date >= today())
        ))
          throw Error("Forecast unavailable");
        return w;
      }));
    replies.push(
      await answer({ ...c, weather, b: { lang, text: prompt.trim() } }),
    );
  }
  return {
    text: replies.map((r) => r.text).join("\n\n"),
    topic: tools[0],
    href: replies[0].href,
    links: [...new Set(replies.map((r) => r.href).filter(Boolean))],
  };
}
