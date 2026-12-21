import metadata from "./village-labels.json" with { type: "json" };

const orchard = "https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/yard-and-garden-problems/";
const veg = "https://extension.umn.edu/agriculture/specialty-crops/vegetable-farming/";
const crops = {
  Apple: ["ఆపిల్"],
  Cherry: ["చెర్రీ"],
  Grape: ["ద్రాక్ష", "grapes"],
  Peach: ["పీచ్"],
  "Bell pepper": ["క్యాప్సికం", "capsicum", "sweet pepper"],
  Potato: ["బంగాళాదుంప", "ఆలుగడ్డ"],
  Strawberry: ["స్ట్రాబెర్రీ"],
};
const check = ["Compare both leaf surfaces and nearby plants. Record changes with another photo tomorrow.",
  "ఆకు రెండు వైపులా, పక్క మొక్కలను పోల్చండి. రేపు మరో ఫోటో తీసి మార్పులు నమోదు చేయండి."];
const dry = ["Water at soil level. Avoid working among wet plants. Check new leaves for fresh spots.",
  "మొదలు వద్ద నీరు పెట్టండి. తడి మొక్కల మధ్య పని చేయవద్దు. కొత్త ఆకులపై మచ్చలు చూడండి."];
const grapeCheck = [
  "This model confused black rot and Esca in testing. Check fruit and the whole vine. Photograph the same shoot and compare symptoms before acting.",
  "పరీక్షల్లో ఈ మోడల్ నల్ల కుళ్లు, ఎస్కాను పరస్పరం తప్పుగా గుర్తించింది. పండ్లు, తీగ మొత్తం పరిశీలించండి. అదే చిగురును ఫోటో తీసి లక్షణాలు పోల్చండి.",
];
const cards = {
  healthy: ["No clear disease pattern", "స్పష్టమైన తెగులు లక్షణం లేదు",
    "This image resembles healthy examples. Hidden problems are still possible.",
    "ఈ ఫోటో ఆరోగ్యమైన ఆకులను పోలి ఉంది. కనిపించని సమస్యలు ఉండవచ్చు.", check],
  Apple_scab: ["Apple scab", "ఆపిల్ స్కాబ్", "Check for olive spots on leaves and rough patches on fruit.",
    "ఆకులపై ముదురు ఆకుపచ్చ మచ్చలు, పండ్లపై గరుకు భాగాలు చూడండి.",
    ["Gather fallen leaves and keep the canopy open to air.", "రాలిన ఆకులు సేకరించండి. కొమ్మల మధ్య గాలి ఆడేలా చూడండి."],
    "UMN Extension", orchard + "apple-scab"],
  Apple_Black_rot: ["Black rot", "నల్ల కుళ్లు", "Check fruit for dark rot and the tree for dried fruit.",
    "పండ్లపై నల్ల కుళ్లు, చెట్టుపై ఎండిన పండ్లు చూడండి.", check,
    "UMN Extension", "https://apps.extension.umn.edu/garden/diagnose/plant/fruit/apple/fruitrotted.html"],
  Cedar_apple_rust: ["Cedar apple rust", "ఆపిల్ తుప్పు తెగులు", "Look for yellow-orange spots and check the underside for projections.",
    "పసుపు నారింజ మచ్చలు, ఆకు అడుగున పొడుచుకొచ్చిన భాగాలు చూడండి.", check,
    "UMN Extension", orchard + "cedar-apple-rust"],
  Powdery_mildew: ["Powdery mildew", "బూడిద తెగులు", "Check young leaves and shoots for a white powdery coating.",
    "కొత్త ఆకులు, చిగుళ్లపై తెల్లని పొడి వంటి పూత చూడండి.", check,
    "UC IPM", "https://ipm.ucanr.edu/agriculture/cherry/powdery-mildew/"],
  Grape_Black_rot: ["Black rot", "నల్ల కుళ్లు", "Look for brown lesions on berries and shrivelled dark fruit.",
    "ద్రాక్ష పండ్లపై గోధుమ మచ్చలు, ముడుచుకున్న నల్ల పండ్లు చూడండి.", grapeCheck,
    "UMN Extension", "https://apps.extension.umn.edu/garden/diagnose/plant/fruit/grape/fruitspotted.html"],
  "Esca_(Black_Measles)": ["Esca", "ఎస్కా", "Check for stripes between veins and tiny dark berry spots.",
    "ఈనెల మధ్య చారలు, పండ్లపై చిన్న నల్ల మచ్చలు చూడండి.",
    grapeCheck,
    "UC IPM", "https://ipm.ucanr.edu/agriculture/grape/esca-black-measles/"],
  "Leaf_blight_(Isariopsis_Leaf_Spot)": ["Isariopsis leaf spot", "ఇసారియోప్సిస్ ఆకు మచ్చ",
    "Compare irregular dark patches on mature leaves with the scouting guide.",
    "ముదిరిన ఆకులపై నల్లటి మచ్చలను సూచికతో పోల్చండి.", check,
    "MSU Extension", "https://www.canr.msu.edu/grapes/uploads/files/GrapeGuide-PDF-final2020.pdf#page=85"],
  Peach_Bacterial_spot: ["Bacterial spot", "బాక్టీరియా మచ్చ", "Look for yellowing leaves with small holes and spots on fruit.",
    "పసుపెక్కిన ఆకుల్లో చిన్న రంధ్రాలు, పండ్లపై మచ్చలు చూడండి.", check,
    "MSU Extension", "https://www.canr.msu.edu/ipm/agriculture/fruit/bacterial_spot_of_peach_and_plum"],
  Bacterial_spot: ["Bacterial spot", "బాక్టీరియా మచ్చ", "Check for small dark leaf spots and raised rough spots on peppers.",
    "ఆకులపై చిన్న ముదురు మచ్చలు, కాయలపై గరుకైన మచ్చలు చూడండి.", dry,
    "UMN Extension", veg + "disease-and-insect-management/bacterial-spot-of-tomato-and-pepper"],
  Early_blight: ["Early blight", "ముందస్తు ఆకుమాడు", "Check lower leaves for brown spots with concentric rings.",
    "కింది ఆకులపై వలయాలతో ఉన్న గోధుమ మచ్చలు చూడండి.", dry,
    "UMN Extension", veg + "disease-management/early-blight-in-tomato-and-potato"],
  Late_blight: ["Late blight", "ఆలస్య ఆకుమాడు", "Check for irregular brown patches, including on stems.",
    "ఆకులు, కాండంపై ఆకారం లేని గోధుమ మచ్చలు చూడండి.",
    ["Avoid moving affected plants. If spots expand quickly, seek a diagnostic test today.",
      "ప్రభావిత మొక్కలను తరలించవద్దు. మచ్చలు వేగంగా పెరిగితే ఈరోజే నిర్ధారణ పరీక్ష చేయించండి."],
    "UMN Extension", veg + "disease-management/late-blight"],
  Leaf_scorch: ["Leaf scorch", "ఆకు మాడటం", "Look for purple spots merging into scorched patches.",
    "ఊదా మచ్చలు కలిసిపోయి మాడినట్లుగా ఉన్నాయా చూడండి.", dry,
    "UC IPM", "https://ipm.ucanr.edu/home-and-landscape/leaf-scorch-of-strawberries/"],
};

export const village = {};
for (const [crop, aliases] of Object.entries(crops)) {
  const prefix = crop === "Bell pepper" ? "Pepper,_bell" : crop === "Cherry" ? "Cherry_(including_sour)" : crop;
  const labels = {};
  for (const full of metadata.classes) {
    if (!full.startsWith(prefix + "___")) continue;
    const key = full.split("___")[1];
    const entry = cards[crop + "_" + key] || cards[key];
    if (!entry) throw new Error("Missing guidance for " + full);
    const [name_en, name_te, symptoms_en, symptoms_te, [en, te], publisher, url] = entry;
    labels[key.toLowerCase()] = {name_en, name_te, symptoms_en, symptoms_te, cultural_en: [en],
      cultural_te: [te], organic_en: [], organic_te: [], chemical: [], pilot: true, publisher, url};
  }
  if (!labels.healthy || Object.keys(labels).length < 2) throw new Error("Incomplete coverage for " + crop);
  village[crop] = {aliases, cards: labels, prefix, file: "village.npz"};
}

function dense(x, weights, bias, relu) {
  const out = Float64Array.from(bias);
  for (let i = 0; i < x.length; i++)
    for (let j = 0; j < out.length; j++) out[j] += x[i] * weights[i*out.length+j];
  return relu ? out.map(v => Math.max(0, v)) : out;
}

export function villageScore(x, p, [w1,b1,w2,b2], softmax) {
  const logits = dense(dense(x, w1, b1, true), w2, b2, false);
  const probs = softmax(logits, metadata.temperature);
  const best = Math.max(...probs);
  const label = metadata.classes[probs.indexOf(best)];
  if (best < .90 || !label?.startsWith(p.prefix + "___")) return null;
  return probs.filter((_, i) => metadata.classes[i].startsWith(p.prefix + "___"));
}

