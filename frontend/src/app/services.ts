import { CloudSun, Plant, Drop, Storefront, Camera, CalendarCheck, Waves, Wind, Notebook, ChatCircleDots, Bank, Bell } from "@phosphor-icons/react";

export const services = [
  ["/weather", CloudSun, "Weather & maps", "వాతావరణ పటాలు", "Check local forecasts and view rainfall on a map.", "స్థానిక వాతావరణం, వర్ష పటం చూడండి."],
  ["/doctor", Camera, "Crop Doctor", "పంట వైద్యుడు", "Upload a leaf photo to check for signs of disease.", "పంట వ్యాధి లక్షణాల కోసం ఫోటో పంపండి."],
  ["/crops", Plant, "Crop advice", "పంట సలహాలు", "Get suggestions for your crop and its growth stage.", "మీ పంట దశకు తగిన సూచనలు పొందండి."],
  ["/water", Drop, "Water management", "నీటి నిర్వహణ", "Plan irrigation around rainfall and crop needs.", "వర్షం, పంట అవసరాలను బట్టి నీరు పెట్టండి."],
  ["/market", Storefront, "Market prices", "మార్కెట్ ధరలు", "Compare prices and set alerts for your crops.", "ధరలను పోల్చి మీ పంటలకు సూచనలు పెట్టండి."],
  ["/assistant", ChatCircleDots, "Ask Jalaraksha AI", "Jalaraksha AIని అడగండి", "Ask a farming question in English or Telugu.", "తెలుగు లేదా ఇంగ్లీషులో వ్యవసాయ ప్రశ్న అడగండి."],
  ["/calendar", CalendarCheck, "Crop calendar", "పంట క్యాలెండర్", "Track field tasks and set reminders.", "పొలం పనులకు రిమైండర్లు పెట్టండి."],
  ["/flood-risk", Waves, "Flood risk", "వరద ప్రమాదం", "Review the flood risk estimate for your field.", "మీ పొలం వరద ప్రమాద అంచనా చూడండి."],
  ["/cyclone", Wind, "Cyclone tracker", "తుఫాను పటం", "Follow storm paths and review past cyclones.", "తుఫానులు ప్రయాణించే మార్గం చూడండి."],
  ["/ledger", Notebook, "Farm ledger", "పొలం ఖాతా", "Record income and expenses for the season.", "ఆదాయం, ఖర్చులు నమోదు చేయండి."],
  ["/schemes", Bank, "Farm schemes", "రైతు పథకాలు", "Explore government schemes for farmers.", "రైతుల కోసం ప్రభుత్వ పథకాలు చూడండి."],
  ["/alerts", Bell, "Alerts", "సూచనలు", "Review notices and advisories for your area.", "మీ ప్రాంతానికి సంబంధించిన సూచనలు చూడండి."],
] as const;

export function requestedService(search: string) {
  const next = new URLSearchParams(search).get("next");
  return services.find(([path]) => path === next)?.[0];
}
