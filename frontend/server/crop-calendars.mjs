import { canonical } from "./inference.mjs";

const datePlus = (date, n) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);

export const CROP_CALENDARS = {
  Rice: {
    crop: "Rice",
    crop_te: "వరి",
    duration_days: [115, 135],
    source_name: "TNAU Agritech · Rice Crop Management",
    source_url: "https://agritech.tnau.ac.in/agriculture/agri_cropproduction_cereal_rice.html",
    assumptions_en:
      "Based on medium-duration (120–130 day) paddy from sowing/nursery start. Transplanting, short/long duration varieties, and local monsoon timing shift stage dates by 7–15 days. Inspect the field before acting.",
    assumptions_te:
      "మధ్యకాలిక (120–130 రోజులు) వరి పంటను విత్తిన లేదా నారుమడి వేసిన తేదీ నుండి అంచనా వేశాము. నాటు వేయడం, రకం కాలపరిమితి, వర్షపాతాన్ని బట్టి దశల తేదీలు 7–15 రోజులు మారవచ్చు. పొలాన్ని పరిశీలించి నిర్ణయం తీసుకోండి.",
    stages: [
      {
        id: "nursery_establishment",
        name_en: "Nursery & Germination",
        name_te: "నారుమడి మరియు మొలక దశ",
        start_day: 0,
        end_day: 21,
        focus_en: "Keep seedbed moist without deep standing water; check seedling vigour and leaf tips.",
        focus_te: "నారుమడిలో లోతైన నీరు లేకుండా తేమగా ఉంచండి; మొలక బలాన్ని, ఆకు చివరలను పరిశీలించండి.",
      },
      {
        id: "transplanting_tillering",
        name_en: "Transplanting & Active Tillering",
        name_te: "నాటు మరియు పిలకలు వేసే దశ",
        start_day: 22,
        end_day: 48,
        focus_en: "Maintain shallow water (2–5 cm), weed early, and watch for leaf folder or stem borer signs.",
        focus_te: "2–5 సెం.మీ. లోతు నీరు ఉంచండి, త్వరగా కలుపు తీయండి, ఆకు ముడత లేదా కాండం తొలుచు పురుగు లక్షణాలు చూడండి.",
      },
      {
        id: "panicle_initiation",
        name_en: "Panicle Initiation & Booting",
        name_te: "కంకి అంకురం మరియు పొట్ట దశ",
        start_day: 49,
        end_day: 75,
        focus_en: "Avoid moisture stress at panicle initiation; check leaves for blast or bacterial leaf blight.",
        focus_te: "కంకి అంకురం దశలో నీటి కొరత రాకుండా చూడండి; అగ్గి తెగులు లేదా ఆకుమాడు లక్షణాలను గమనించండి.",
      },
      {
        id: "flowering_grain_fill",
        name_en: "Heading, Flowering & Grain Filling",
        name_te: "ఈనె, పూత మరియు గింజ పాలుపోసే దశ",
        start_day: 76,
        end_day: 105,
        focus_en: "Keep steady moisture during flowering; avoid excess nitrogen and check panicles for grain discolouration.",
        focus_te: "పూత సమయంలో స్థిరమైన తేమ ఉంచండి; అధిక నత్రజని వేయవద్దు, గింజ రంగు మారడం గమనించండి.",
      },
      {
        id: "maturity_harvest",
        name_en: "Ripening & Harvest",
        name_te: "పక్వత మరియు కోత దశ",
        start_day: 106,
        end_day: 130,
        focus_en: "Drain field 7–10 days before harvest when 80% of grains turn straw-yellow; harvest in dry weather.",
        focus_te: "80% గింజలు పసుపు రంగులోకి మారినప్పుడు కోతకు 7–10 రోజుల ముందు నీరు తీసివేయండి; పొడి వాతావరణంలో కోయండి.",
      },
    ],
    tasks: [
      { day: 0, en: "Check seedbed drainage and germination moisture", te: "నారుమడి మురుగునీటి వసతి, మొలక తేమ చూడండి", sensitive: false },
      { day: 21, en: "Prepare main field and check seedling health before transplanting", te: "ప్రధాన పొలం సిద్ధం చేసి నాటుకు ముందు నారు ఆరోగ్యం చూడండి", sensitive: false },
      { day: 35, en: "First weeding check and inspect tillers for stem borer", te: "మొదటి కలుపు తనిఖీ చేసి కాండం తొలుచు పురుగు లక్షణాలు చూడండి", sensitive: true },
      { day: 50, en: "Panicle initiation check: verify shallow water and leaf health", te: "కంకి అంకురం దశ: తగిన నీరు, ఆకు ఆరోగ్యం పరిశీలించండి", sensitive: true },
      { day: 80, en: "Flowering moisture check and inspect panicles", te: "పూత సమయంలో తేమ పరిశీలించి కంకులను చూడండి", sensitive: false },
      { day: 112, en: "Drain field before harvest and check grain maturity", te: "కోతకు ముందు నీరు తీసివేసి గింజ పక్వత చూడండి", sensitive: true },
    ],
  },
  Tomato: {
    crop: "Tomato",
    crop_te: "టమాటా",
    duration_days: [110, 140],
    source_name: "TNAU Agritech · Tomato Production",
    source_url: "https://agritech.tnau.ac.in/horticulture/horti_vegetables_tomato.html",
    assumptions_en:
      "Based on transplanted tomato (115–130 days from transplanting/sowing). Determinate vs indeterminate varieties and cool vs hot weather shift flowering and picking dates by 7–12 days.",
    assumptions_te:
      "నాటు వేసిన టమాటా పంట (115–130 రోజులు) ఆధారంగా అంచనా. రకం, ఉష్ణోగ్రతను బట్టి పూత మరియు కోత తేదీలు 7–12 రోజులు మారవచ్చు.",
    stages: [
      {
        id: "establishment",
        name_en: "Nursery & Establishment",
        name_te: "నారు మరియు మొక్క నిలదొక్కుకునే దశ",
        start_day: 0,
        end_day: 25,
        focus_en: "Check root-zone moisture after transplanting and inspect young leaves for leaf curl or damping-off.",
        focus_te: "నాటు వేసిన తర్వాత వేర్ల వద్ద తేమ చూసి, లేత ఆకులపై ముడత లేదా కుళ్లు లక్షణాలు గమనించండి.",
      },
      {
        id: "vegetative",
        name_en: "Vegetative Growth & Staking",
        name_te: "పెరుగుదల మరియు కర్రలు పాతే దశ",
        start_day: 26,
        end_day: 45,
        focus_en: "Stake plants early, clear lower yellowing leaves, and weed around beds.",
        focus_te: "మొక్కలకు కర్రల ఆధారం ఇవ్వండి, కింది పసుపు ఆకులు తొలగించి కలుపు తీయండి.",
      },
      {
        id: "flowering_fruit_set",
        name_en: "Flowering & Fruit Set",
        name_te: "పూత మరియు పిందె కట్టే దశ",
        start_day: 46,
        end_day: 75,
        focus_en: "Keep even soil moisture to reduce blossom-end rot; watch undersides of leaves for early blight.",
        focus_te: "పూత, పిందె దశలో నేల తేమ సమానంగా ఉంచండి; ఆకులపై ముందస్తు మచ్చ తెగులు గమనించండి.",
      },
      {
        id: "ripening_harvest",
        name_en: "Fruit Development & Pickings",
        name_te: "కాయ పెరుగుదల మరియు కోతల దశ",
        start_day: 76,
        end_day: 125,
        focus_en: "Pick at breaker/red stage in cool morning hours; remove damaged fruit promptly.",
        focus_te: "ఉదయం చల్లని వేళల్లో పక్వమైన కాయలు కోయండి; దెబ్బతిన్న కాయలను వెంటనే వేరు చేయండి.",
      },
    ],
    tasks: [
      { day: 7, en: "Check seedling survival and replace gaps", te: "మొక్కల బతుకుదల చూసి ఖాళీలను పూరించండి", sensitive: false },
      { day: 28, en: "Stake plants and weed around root zone", te: "మొక్కలకు ఆధారం ఇచ్చి వేర్ల చుట్టూ కలుపు తీయండి", sensitive: true },
      { day: 48, en: "Flowering check: verify even soil moisture and leaf undersides", te: "పూత దశ: నేల తేమ, ఆకుల అడుగు భాగం పరిశీలించండి", sensitive: true },
      { day: 75, en: "Check early fruit set and remove blighted lower leaves", te: "పిందెలు పరిశీలించి తెగులు సోకిన కింది ఆకులు తీయండి", sensitive: false },
      { day: 95, en: "First harvest check and sort bruised fruit", te: "మొదటి కోత పరిశీలించి దెబ్బతిన్న కాయలు వేరు చేయండి", sensitive: false },
    ],
  },
  Chilli: {
    crop: "Chilli",
    crop_te: "మిరప",
    duration_days: [150, 180],
    source_name: "TNAU Agritech · Chillies Crop Management",
    source_url: "https://agritech.tnau.ac.in/horticulture/horti_vegetables_chillies.html",
    assumptions_en:
      "Based on 150–175 day chilli crop from planting. Green chilli pickings begin earlier than dry red chilli harvests; variety and irrigation frequency shift dates.",
    assumptions_te:
      "150–175 రోజుల మిరప పంట కాలపరిమితి ఆధారంగా అంచనా. పచ్చి మిరప కోతలు ఎండు మిరప కంటే ముందుగా వస్తాయి; రకం, నీటి వసతిని బట్టి తేదీలు మారవచ్చు.",
    stages: [
      {
        id: "establishment",
        name_en: "Nursery & Establishment",
        name_te: "నారు మరియు నాటు నిలదొక్కుకునే దశ",
        start_day: 0,
        end_day: 30,
        focus_en: "Avoid waterlogging in beds; inspect seedlings for thrips or leaf curl.",
        focus_te: "మళ్లలో నీరు నిలవకుండా చూడండి; తామర పురుగులు లేదా ఆకు ముడత గమనించండి.",
      },
      {
        id: "vegetative",
        name_en: "Branching & Vegetative Growth",
        name_te: "కొమ్మలు వేసే పెరుగుదల దశ",
        start_day: 31,
        end_day: 60,
        focus_en: "Weed and earth up ridges; monitor new shoots for curling or mites.",
        focus_te: "కలుపు తీసి బోదెలు ఎగదోయండి; కొత్త చిగుర్లలో ముడత లేదా నల్లి గమనించండి.",
      },
      {
        id: "flowering_pod_set",
        name_en: "Flowering & Pod Formation",
        name_te: "పూత మరియు కాయ కట్టే దశ",
        start_day: 61,
        end_day: 105,
        focus_en: "Prevent moisture stress during flowering; inspect leaves for Cercospora leaf spot.",
        focus_te: "పూత సమయంలో నీటి ఎద్దడి లేకుండా చూడండి; ఆకులపై సెర్కోస్పోరా మచ్చలు గమనించండి.",
      },
      {
        id: "picking_drying",
        name_en: "Ripening, Picking & Drying",
        name_te: "పక్వత, కోతలు మరియు ఆరబెట్టే దశ",
        start_day: 106,
        end_day: 165,
        focus_en: "Pick mature pods in dry weather and dry on clean sheets away from rain.",
        focus_te: "పొడి వాతావరణంలో పండిన కాయలు కోసి శుభ్రమైన పట్టాలపై వర్షం తగలకుండా ఆరబెట్టండి.",
      },
    ],
    tasks: [
      { day: 14, en: "Check drainage and inspect seedlings for leaf curl", te: "మురుగునీరు పోయేలా చూసి ఆకు ముడత గమనించండి", sensitive: false },
      { day: 40, en: "Weed field and earth up soil around stems", te: "కలుపు తీసి కాండం చుట్టూ మట్టి ఎగదోయండి", sensitive: true },
      { day: 65, en: "Flowering check: verify moisture and inspect leaves for spots", te: "పూత దశ: తేమ చూసి ఆకులపై మచ్చలు పరిశీలించండి", sensitive: true },
      { day: 110, en: "Begin selective picking and check drying forecast", te: "పండిన కాయల కోత ప్రారంభించి ఆరబెట్టేందుకు వాతావరణం చూడండి", sensitive: true },
    ],
  },
  Cotton: {
    crop: "Cotton",
    crop_te: "పత్తి",
    duration_days: [150, 175],
    source_name: "TNAU Agritech · Cotton Production",
    source_url: "https://agritech.tnau.ac.in/agriculture/agri_cropproduction_fibre_cotton.html",
    assumptions_en:
      "Based on 150–170 day upland cotton under rainfed or irrigated conditions. Soil type (black cotton vs red) and monsoon distribution affect boll opening dates.",
    assumptions_te:
      "150–170 రోజుల పత్తి పంట ఆధారంగా అంచనా. నేల రకం, వర్షపాతాన్ని బట్టి కాయ పగిలే తేదీలు మారవచ్చు.",
    stages: [
      {
        id: "germination_seedling",
        name_en: "Germination & Seedling",
        name_te: "మొలక మరియు లేత దశ",
        start_day: 0,
        end_day: 25,
        focus_en: "Check plant stand and thin/gap-fill early; avoid standing water.",
        focus_te: "మొక్కల సాంద్రత చూసి ఖాళీలను పూరించండి; నీరు నిలవకుండా చూడండి.",
      },
      {
        id: "squaring",
        name_en: "Square Formation",
        name_te: "మొగ్గలు ఏర్పడే దశ",
        start_day: 26,
        end_day: 55,
        focus_en: "Inter-cultivate to control weeds and conserve moisture; check leaves for sucking pests.",
        focus_te: "కలుపు నివారణ, తేమ నిలుపుదల కోసం అంతరకృషి చేయండి; రసం పీల్చే పురుగులను గమనించండి.",
      },
      {
        id: "flowering_boll_dev",
        name_en: "Flowering & Boll Development",
        name_te: "పూత మరియు కాయ పెరుగుదల దశ",
        start_day: 56,
        end_day: 110,
        focus_en: "Critical moisture period; inspect squares and young bolls for pink bollworm or shedding.",
        focus_te: "నీటి అవసరమైన కీలక దశ; కాయలలో గులాబీ రంగు పురుగు లేదా రాలడం గమనించండి.",
      },
      {
        id: "boll_burst_picking",
        name_en: "Boll Bursting & Picking",
        name_te: "కాయ పగిలే మరియు తీత దశ",
        start_day: 111,
        end_day: 165,
        focus_en: "Pick clean dry kapas from fully burst bolls; keep stained lint separate.",
        focus_te: "పూర్తిగా పగిలిన కాయల నుండి పొడి పత్తిని తీయండి; మరకలున్న పత్తిని వేరుగా ఉంచండి.",
      },
    ],
    tasks: [
      { day: 12, en: "Check emergence and gap-fill missing hills", te: "మొలకలు పరిశీలించి ఖాళీలలో విత్తనాలు వేయండి", sensitive: false },
      { day: 35, en: "First weeding/inter-cultivation and pest scouting", te: "కలుపు తీసి, అంతరకృషి చేసి పురుగుల ఉనికి చూడండి", sensitive: true },
      { day: 65, en: "Flowering check: inspect moisture and young bolls", te: "పూత దశ: తేమ, లేత కాయలను పరిశీలించండి", sensitive: false },
      { day: 120, en: "Check boll opening and plan dry-weather picking", te: "కాయలు పగలడం చూసి పొడి వాతావరణంలో పత్తి తీయండి", sensitive: true },
    ],
  },
  Groundnut: {
    crop: "Groundnut",
    crop_te: "వేరుశనగ",
    duration_days: [100, 120],
    source_name: "TNAU Agritech · Groundnut Production",
    source_url: "https://agritech.tnau.ac.in/agriculture/agri_cropproduction_oilseed_groundnut.html",
    assumptions_en:
      "Based on 105–115 day bunch groundnut. Spreading varieties take 120–130 days; pegging requires loose, weed-free soil.",
    assumptions_te:
      "105–115 రోజుల గుత్తి వేరుశనగ రకం ఆధారంగా అంచనా. తీగ రకాలకు 120–130 రోజులు పడుతుంది; ఊడలు దిగేందుకు నేల గుల్లగా ఉండాలి.",
    stages: [
      {
        id: "emergence",
        name_en: "Emergence & Seedling",
        name_te: "మొలక మరియు లేత దశ",
        start_day: 0,
        end_day: 20,
        focus_en: "Verify uniform emergence and check leaves for early tikka leaf spot.",
        focus_te: "మొలక సమానంగా ఉందో చూసి ఆకులపై టిక్కా మచ్చలు గమనించండి.",
      },
      {
        id: "flowering_pegging",
        name_en: "Flowering & Pegging",
        name_te: "పూత మరియు ఊడలు దిగే దశ",
        start_day: 21,
        end_day: 50,
        focus_en: "Keep soil loose and weed-free before pegging; avoid disturbing pegs once they enter soil.",
        focus_te: "ఊడలు దిగే ముందు కలుపు తీసి మట్టిని గుల్లగా ఉంచండి; ఊడలు మట్టిలోకి దిగాక కదిలించవద్దు.",
      },
      {
        id: "pod_filling",
        name_en: "Pod Formation & Filling",
        name_te: "కాయలు ఏర్పడే మరియు గింజ పట్టే దశ",
        start_day: 51,
        end_day: 85,
        focus_en: "Maintain steady moisture for pod filling; check foliage for late leaf spot or rust.",
        focus_te: "గింజ పట్టేందుకు స్థిరమైన తేమ ఉంచండి; ఆకులపై ఆకుమచ్చ లేదా తుప్పు తెగులు చూడండి.",
      },
      {
        id: "maturity_harvest",
        name_en: "Maturity, Lifting & Drying",
        name_te: "పక్వత, తవ్వకం మరియు ఆరబెట్టే దశ",
        start_day: 86,
        end_day: 115,
        focus_en: "Sample pods for dark inner shell markings before lifting; dry pods thoroughly to prevent mould.",
        focus_te: "తవ్వకానికి ముందు కొన్ని కాయలు పగలగొట్టి లోపలి పొర నల్లబడటం చూడండి; బూజు రాకుండా బాగా ఆరబెట్టండి.",
      },
    ],
    tasks: [
      { day: 15, en: "Weed before flowering and check leaf health", te: "పూతకు ముందు కలుపు తీసి ఆకు ఆరోగ్యం చూడండి", sensitive: false },
      { day: 35, en: "Loosen soil for pegging and check moisture", te: "ఊడలు దిగేందుకు మట్టి గుల్లగా చేసి తేమ చూడండి", sensitive: true },
      { day: 65, en: "Pod-filling moisture check and inspect for leaf spot", te: "కాయలు పట్టే దశలో తేమ, ఆకుమచ్చ తెగులు గమనించండి", sensitive: false },
      { day: 98, en: "Sample pod maturity and check dry weather for lifting", te: "కాయల పక్వత చూసి తవ్వకానికి పొడి వాతావరణం పరిశీలించండి", sensitive: true },
    ],
  },
  Maize: {
    crop: "Maize",
    crop_te: "మొక్కజొన్న",
    duration_days: [95, 115],
    source_name: "TNAU Agritech · Maize Crop Management",
    source_url: "https://agritech.tnau.ac.in/agriculture/agri_cropproduction_cereal_maize.html",
    assumptions_en:
      "Based on 95–110 day grain maize hybrid. Cool Rabi weather extends maturity by 10–15 days; tassels and silking are highly sensitive to moisture stress.",
    assumptions_te:
      "95–110 రోజుల మొక్కజొన్న రకం ఆధారంగా అంచనా. రబీ చలికి పక్వత 10–15 రోజులు పెరగవచ్చు; తురాయి, పీచు దశల్లో నీటి కొరత రాకూడదు.",
    stages: [
      {
        id: "emergence_seedling",
        name_en: "Emergence & Early Whorl",
        name_te: "మొలక మరియు సుడి దశ",
        start_day: 0,
        end_day: 25,
        focus_en: "Check whorl leaves for fall armyworm feeding and keep beds drained.",
        focus_te: "సుడి ఆకులలో కత్తెర పురుగు నష్టం గమనించి నీరు నిలవకుండా చూడండి.",
      },
      {
        id: "knee_high_vegetative",
        name_en: "Rapid Stem Elongation",
        name_te: "కాండం వేగంగా పెరిగే దశ",
        start_day: 26,
        end_day: 50,
        focus_en: "Weed and earth up before canopy closure; check lower leaves for blight.",
        focus_te: "కలుపు తీసి మట్టి ఎగదోయండి; కింది ఆకులపై ఎండు తెగులు గమనించండి.",
      },
      {
        id: "tasseling_silking",
        name_en: "Tasseling & Silking",
        name_te: "తురాయి మరియు పీచు దశ",
        start_day: 51,
        end_day: 72,
        focus_en: "Most water-sensitive stage; ensure adequate soil moisture for good cob pollination.",
        focus_te: "అత్యంత కీలకమైన నీటి అవసరం గల దశ; కండె గింజ కట్టడానికి తగిన తేమ ఉండేలా చూడండి.",
      },
      {
        id: "grain_fill_harvest",
        name_en: "Grain Filling & Harvest",
        name_te: "గింజ పట్టే మరియు కోత దశ",
        start_day: 73,
        end_day: 105,
        focus_en: "Harvest when husks dry and grain shows a dark black layer at the base; dry cobs well.",
        focus_te: "కండె పొర ఎండి గింజ అడుగున నల్ల పొర ఏర్పడినప్పుడు కోసి బాగా ఆరబెట్టండి.",
      },
    ],
    tasks: [
      { day: 14, en: "Scout whorl leaves for fall armyworm signs", te: "సుడి ఆకులలో కత్తెర పురుగు లక్షణాలు చూడండి", sensitive: false },
      { day: 30, en: "Weed and earth up around maize stalks", te: "కలుపు తీసి మొక్కజొన్న కాండం చుట్టూ మట్టి ఎగదోయండి", sensitive: true },
      { day: 52, en: "Tasseling check: verify adequate moisture", te: "తురాయి దశలో తగిన తేమ ఉందో పరిశీలించండి", sensitive: false },
      { day: 92, en: "Check black-layer maturity and harvest dry", te: "గింజ పక్వత చూసి పొడి వాతావరణంలో కోయండి", sensitive: true },
    ],
  },
};

export function getCalendarTemplate(cropName) {
  const key = canonical(cropName);
  return key && CROP_CALENDARS[key] ? CROP_CALENDARS[key] : null;
}

export function buildCropGuide(farm, todayDate, season) {
  if (!farm?.crop || !farm?.sowing) return null;
  const spec = getCalendarTemplate(farm.crop);
  const rawDay = Math.floor(
    (Date.parse(todayDate) - Date.parse(farm.sowing)) / 86400000,
  );
  const day = Number.isFinite(rawDay) ? rawDay : null;

  const seasonId = (season?.[0] || "").split(" ")[0].toLowerCase();
  const waterLow = (farm.water || "").toLowerCase();
  const isRainfed = /rainfed|వర్షాధార/.test(waterLow);

  let adaptation_en = "";
  let adaptation_te = "";
  if (seasonId === "kharif") {
    adaptation_en = isRainfed
      ? "Kharif (rainfed): watch field drainage during heavy rain and check soil moisture during dry spells."
      : "Kharif (irrigated): check drainage channels during heavy rain and skip irrigation after 15+ mm rain.";
    adaptation_te = isRainfed
      ? "ఖరీఫ్ (వర్షాధారం): భారీ వర్షాల్లో మురుగునీరు పోయేలా చూసి, వర్షం తగ్గినప్పుడు నేల తేమ గమనించండి."
      : "ఖరీఫ్ (నీటిపారుదల): భారీ వర్షాల్లో కాలువలు పరిశీలించి, 15 మి.మీ. పైగా వర్షం పడితే తడి ఆపండి.";
  } else if (seasonId === "rabi") {
    adaptation_en =
      "Rabi season: cooler nights can slow early growth and extend maturity by 7–15 days; check morning dew for leaf diseases.";
    adaptation_te =
      "రబీ సీజన్: చలి వల్ల ప్రారంభ పెరుగుదల నెమ్మదించి పక్వత 7–15 రోజులు పెరగవచ్చు; మంచు వల్ల ఆకు తెగుళ్లు గమనించండి.";
  } else if (seasonId === "zaid") {
    adaptation_en =
      "Zaid (summer): higher heat increases ET₀; inspect moisture at flowering and irrigate in cool hours.";
    adaptation_te =
      "వేసవి సీజన్: ఎండ వల్ల నీటి ఆవిరి ఎక్కువగా ఉంటుంది; పూత సమయంలో తేమ చూసి చల్లని వేళల్లో నీరు పెట్టండి.";
  }

  if (!spec) {
    return {
      supported: false,
      crop: farm.crop,
      crop_te: null,
      sowing: farm.sowing,
      day,
      season,
      water: farm.water || "",
      adaptation_en,
      adaptation_te,
      duration_days: null,
      current_stage: null,
      stages: [],
      assumptions_en:
        "No verified stage-by-stage calendar is available for this crop yet. Use field checks and add local tasks manually.",
      assumptions_te:
        "ఈ పంటకు నిర్ధారిత దశలవారీ క్యాలెండర్ ఇంకా అందుబాటులో లేదు. పొలం తనిఖీలు మరియు స్థానిక పనులను చేతితో నమోదు చేయండి.",
      source_name: null,
      source_url: null,
    };
  }

  const stages = spec.stages.map((s) => {
    const start_date = datePlus(farm.sowing, s.start_day);
    const end_date = datePlus(farm.sowing, s.end_day);
    const status =
      day == null
        ? "upcoming"
        : day > s.end_day
          ? "done"
          : day >= s.start_day
            ? "current"
            : "upcoming";
    return { ...s, start_date, end_date, status };
  });

  const current_stage = stages.find((s) => s.status === "current") || null;

  return {
    supported: true,
    crop: spec.crop,
    crop_te: spec.crop_te,
    sowing: farm.sowing,
    day,
    season,
    water: farm.water || "",
    adaptation_en,
    adaptation_te,
    duration_days: spec.duration_days,
    current_stage,
    stages,
    assumptions_en: spec.assumptions_en,
    assumptions_te: spec.assumptions_te,
    source_name: spec.source_name,
    source_url: spec.source_url,
  };
}
