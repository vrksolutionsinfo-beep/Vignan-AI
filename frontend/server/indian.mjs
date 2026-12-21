import classifier from "./indian-labels.json" with { type: "json" };

const tnau = "https://agritech.tnau.ac.in/crop_protection/";
const pulse = tnau + "black_gram_disease/";
const cane = tnau + "sugarcane_diseases/";
const healthy = [
  "No clear disease pattern", "స్పష్టమైన తెగులు లక్షణం లేదు",
  "This leaf resembles healthy samples. Roots and stems are outside this check.",
  "ఈ ఆకు ఆరోగ్యమైన నమూనాలను పోలి ఉంది. వేర్లు, కాండం ఈ పరీక్షలో లేవు.",
  "Compare nearby plants. If damage continues, photograph fresh symptoms in daylight.",
  "పక్క మొక్కలను పోల్చండి. నష్టం కొనసాగితే కొత్త లక్షణాలను పగటి వెలుతురులో ఫోటో తీయండి.",
];
const guidance = {
  Blackgram: {
    healthy,
    anthracnose: [
      "Anthracnose", "ఆంత్రాక్నోస్",
      "Check leaves and pods for sunken, dark circles with orange-red edges.",
      "ఆకులు, కాయలపై ఎర్రటి అంచులతో లోతైన నల్ల మచ్చలు చూడండి.",
      "Check pods before selecting seed. Keep suspect seed separate and use disease-free seed next season.",
      "విత్తనం ఎంపికకు ముందు కాయలు చూడండి. అనుమానిత విత్తనం వేరు చేసి వచ్చే పంటకు ఆరోగ్యమైన విత్తనం వాడండి.",
      pulse + "anthracnose.html",
    ],
    leaf_crinkle: [
      "Leaf crinkle", "ఆకు ముడత",
      "Check for crinkled leaves, shortened growth and delayed flowering.",
      "ముడతలు, పెరుగుదల తగ్గడం, పూత ఆలస్యం గమనించండి.",
      "Mark affected plants. Avoid saving seed from them. Compare new growth on adjacent plants.",
      "లక్షణాలున్న మొక్కలను గుర్తించండి. వాటి విత్తనాలు దాచవద్దు. పక్క మొక్కల చిగుళ్లు పోల్చండి.",
      pulse + "blackgram_d9.html",
    ],
    powdery_mildew: [
      "Powdery mildew", "బూడిద తెగులు",
      "Look for powder-like patches on leaves, stalks and pods.",
      "ఆకులు, కాడలు, కాయలపై తెల్ల పొడి వంటి మచ్చలు చూడండి.",
      "Check the canopy for additional patches and clear infected crop debris after harvest.",
      "ఇతర ఆకులపై మచ్చలు చూడండి. కోత తర్వాత తెగులు సోకిన పంట అవశేషాలు తొలగించండి.",
      pulse + "blackgram_d4.html",
    ],
    yellow_mosaic: [
      "Yellow mosaic", "పసుపు మొజాయిక్",
      "Check for irregular yellow and green islands across leaves.",
      "ఆకులపై పసుపు, ఆకుపచ్చ రంగులు కలిసిన మచ్చలు చూడండి.",
      "Inspect undersides for whiteflies and record affected patches. Ask for a resistant variety when buying seed.",
      "ఆకు అడుగున తెల్లదోమలు చూడండి. ప్రభావిత భాగాలు నమోదు చేయండి. విత్తనం కొనేటప్పుడు తెగులు తట్టుకునే రకం ఎంచుకోండి.",
      pulse + "blackgram_d8.html",
    ],
  },
  Sugarcane: {
    healthy,
    mosaic: [
      "Mosaic", "మొజాయిక్",
      "Check for streaks of light and dark green along the blade.",
      "ఆకు పొడవునా లేత, ముదురు ఆకుపచ్చ చారలు చూడండి.",
      "Keep suspect cane out of the seed supply. Use verified disease-free planting material.",
      "అనుమానిత చెరకును విత్తనానికి వాడవద్దు. ధృవీకరించిన ఆరోగ్యమైన విత్తన చెరకు వాడండి.",
      "https://sugarresearch.com.au/wp-content/uploads/2025/04/Mosaic_2022.pdf", "Sugar Research Australia",
    ],
    red_rot: [
      "Red rot", "ఎర్ర కుళ్లు",
      "Check for orange or yellow upper leaves. Leaf colour alone cannot identify stalk rot.",
      "పై ఆకులు నారింజ లేదా పసుపు రంగులో ఉన్నాయా చూడండి. ఆకు రంగుతో మాత్రమే కాండం కుళ్లు నిర్ధారించలేం.",
      "Do not use suspect stalks as seed cane. Get a stalk diagnosis before deciding whether to retain the ratoon.",
      "అనుమానిత కాండాలను విత్తనానికి వాడవద్దు. మోడు పంట నిర్ణయానికి ముందు కాండం పరీక్ష చేయించండి.",
      cane + "sugarcane_d4.html",
    ],
    rust: [
      "Rust", "తుప్పు తెగులు",
      "Compare narrow brown marks with raised pustules underneath the leaf.",
      "ఆకు అడుగున ఉబ్బిన మచ్చలు, గోధుమ చారలు చూడండి.",
      "Record the affected variety and area. Compare new leaves and check local rust resistance before replanting.",
      "రకం, ప్రభావిత విస్తీర్ణం నమోదు చేయండి. కొత్త ఆకులను పోల్చి మళ్లీ నాటే ముందు స్థానికంగా తుప్పు తట్టుకునే రకాలు చూడండి.",
      "https://edis.ifas.ufl.edu/publication/PI207/pdf#page=8", "UF/IFAS",
    ],
    yellow_leaf: [
      "Yellow leaf", "ఆకు పసుపు తెగులు",
      "Look for yellowing along the central vein and drying toward the tip.",
      "మధ్య ఈనె పసుపెక్కడం, ఆకు కొన ఎండడం చూడండి.",
      "Compare several stalks and check water stress. Confirm the cause before selecting planting material.",
      "కొన్ని కాండాలు పోల్చి నీటి కొరత చూడండి. విత్తన ఎంపికకు ముందు కారణం నిర్ధారించండి.",
      cane + "sugarcane_d1.html",
    ],
  },
};

export const indian = {};
for (const [prefix, aliases] of Object.entries({
  Blackgram: ["black gram", "urad", "urad dal", "మినుము", "మినుములు"],
  Sugarcane: ["sugar cane", "చెరకు"],
})) {
  const cards = {};
  for (const label of classifier.classes) {
    const [crop, key] = label.split("___");
    if (crop !== prefix) continue;
    const [name_en, name_te, symptoms_en, symptoms_te, en, te, url, publisher="TNAU"] = guidance[crop][key];
    cards[key] = { name_en, name_te, symptoms_en, symptoms_te, cultural_en:[en], cultural_te:[te],
      chemical:[], organic_en:[], organic_te:[], pilot:true, url, publisher:url ? publisher : undefined };
  }
  if (!cards.healthy || Object.keys(cards).length !== 5) throw Error("Incomplete Indian field model");
  indian[prefix] = {cards, aliases, file:"indian.npz", prefix, classifier, mix:[1,1,1]};
}
