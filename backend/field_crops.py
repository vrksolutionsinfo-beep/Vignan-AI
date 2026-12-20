"""Bilingual differential clues and conservative first steps for local screening.
Each label dictionary follows the training class order, verified on load.
"""
import rice

ALIASES = {
    "Rice": rice.CROPS,
    "Chilli": {"chili","chillies","chilies","chilli pepper","chili pepper","green chilli","red chilli","మిరప","పచ్చిమిర్చి","మిర్చి"},
    "Cotton": {"పత్తి","ప్రత్తి"},
    "Groundnut": {"peanut","peanuts","groundnuts","ground nut","వేరుశెనగ","వేరుశనగ","పల్లీ"},
    "Maize": {"corn","field corn","grain maize","field maize","మొక్కజొన్న","మొక్క జొన్న","ధాన్యపు మొక్కజొన్న"},
    "Tomato": {"tomatoes","టమాటా","టమోటా","టమాట"},
}


def canonical(name):
    key = " ".join(name.casefold().split())
    return next((c for c, aliases in ALIASES.items() if key == c.casefold() or key in aliases), name.strip())


HEALTHY = rice.CARDS["healthy"]
TNAU = "https://www.agritech.tnau.ac.in/crop_protection/"
CHILLI = TNAU + "crop_prot_crop%20diseases_veg_chilli.html"
UMN = "https://extension.umn.edu/agriculture/"
TOMATO = UMN + "specialty-crops/vegetable-farming/disease-management/"
CORN = UMN + "crop-production/corn/"
UC = "https://ipm.ucanr.edu/agriculture/"
NUTRIENT = (
    "Possible nutrient stress","పోషక ఒత్తిడి అవకాశం",
    "Compare yellowing on older and newer leaves. Root or water stress can look similar.",
    "పాత, కొత్త ఆకుల పసుపు రంగు పోల్చండి. వేర్ల సమస్య లేదా నీటి ఒత్తిడి కూడా ఇలాగే ఉండవచ్చు.",
    "Check moisture and root condition. Compare soil and leaf tests from affected and unaffected areas before changing fertiliser.",
    "తేమ, వేర్లు చూడండి. ఎరువులు మార్చే ముందు సమస్య ఉన్న, లేని ప్రాంతాల నేల, ఆకు పరీక్షలు పోల్చండి.",
    "Penn State Extension","https://extension.psu.edu/sulfur-fertility-management-for-grain-and-forage-crops")
WILT = (
    "Look for wilt and uneven yellowing. A leaf photo cannot separate the causes of wilt.",
    "వాడటం, అసమానంగా పసుపు రంగు రావడం చూడండి. ఒక్క ఆకు ఫోటోతో వాడటానికి కారణం తేలదు.",
    "Check roots and stem tissue. Keep soil from affected patches off equipment. Confirm the cause with a plant diagnostic test before treating.",
    "వేర్లు, కాండం పరిశీలించండి. పనిముట్లపై సమస్య ఉన్న నేల మట్టి తొలగించండి. చికిత్సకు ముందు నమూనా పరీక్ష చేయించండి.")
SPOT = (
    "Keep foliage dry when watering. Avoid handling wet plants. Check nearby plants and remove infected debris after harvest.",
    "నీరు పెట్టేటప్పుడు ఆకులు తడవకుండా చూడండి. తడి మొక్కలను తాకవద్దు. పక్క మొక్కలు పరిశీలించి కోత తర్వాత సోకిన అవశేషాలు తొలగించండి.")
ROTATE = (
    "Track new lesions and leaf loss. Manage infected crop residue after harvest. Rotate with a non-host crop next season.",
    "కొత్త మచ్చలు, ఆకులు రాలడం గమనించండి. కోత తర్వాత సోకిన అవశేషాలు తొలగించండి. వచ్చే సీజన్‌లో ఈ తెగులు సోకని పంటతో మార్పిడి చేయండి.")
MAIZE = (
    "Check leaves near the ear and above it across the field. Record spread and crop stage. Choose a locally resistant hybrid for the next sowing.",
    "పొలంలో కంకి దగ్గర, పైన ఆకులను చూడండి. వ్యాప్తి, పంట దశ నమోదు చేయండి. వచ్చే పంటకు స్థానికంగా నిరోధక హైబ్రిడ్ ఎంచుకోండి.")

CARDS = {
    "Rice": rice.CARDS,
    "Chilli": {
        "cercospora": ("Cercospora leaf spot","సెర్కోస్పోరా ఆకుమచ్చ",
            "Check for round spots with pale centres and dark rims.","లేత మధ్యభాగం, ముదురు అంచులు ఉన్న గుండ్రని మచ్చలు చూడండి.",
            *SPOT,"TNAU",CHILLI),
        "healthy": HEALTHY,
        "mites_thrips": ("Mite or thrips damage","నల్లి లేదా తామర పురుగు నష్టం",
            "Look for curling, bronze patches or silver streaks on new leaves.","కొత్త ఆకులు ముడుచుకోవడం, రాగి రంగు మచ్చలు లేదా వెండి చారలు చూడండి.",
            "Inspect leaf undersides and buds with a lens. Tap shoots over white paper. Identify the pest before acting and preserve beneficial insects.",
            "భూతద్దంతో ఆకుల అడుగు, మొగ్గలు చూడండి. తెల్ల కాగితంపై చిగుర్లను తట్టండి. పురుగును గుర్తించి మేలు చేసే కీటకాలను కాపాడండి.",
            "TNAU",TNAU+"chilli/chilli_1.html"),
        "nutrient_stress": NUTRIENT,
        "powdery_mildew": ("Powdery mildew","బూడిద తెగులు",
            "Look for yellow patches above and powder beneath the leaf.","ఆకు పైన పసుపు మచ్చలు, కింద తెల్ల పొడి చూడండి.",
            "Check lower leaves on neighbouring plants. Improve airflow around dense foliage and monitor leaf drop.",
            "పక్క మొక్కల కింది ఆకులు చూడండి. దట్టమైన మొక్కల మధ్య గాలి ప్రసరణ పెంచి ఆకులు రాలడం గమనించండి.","TNAU",CHILLI),
    },
    "Cotton": {
        "alternaria": ("Alternaria leaf blight","ఆల్టర్నేరియా ఆకుమాడు",
            "Look for brown spots with rings that merge into dry patches.","వలయాలున్న గోధుమ మచ్చలు కలిసి ఎండిన భాగాలుగా మారుతున్నాయో చూడండి.",
            *ROTATE,"TNAU",TNAU+"cotton_diseases/cotton_d6.html"),
        "bacterial_blight": ("Bacterial blight","బాక్టీరియా ఆకుమాడు",
            "Check for angular wet-looking lesions bounded by veins.","ఈనెల మధ్య కోణాలుగా తడిగా కనిపించే మచ్చలు చూడండి.",
            *SPOT,"TNAU",TNAU+"cotton_diseases/cotton_d9.html"),
        "fusarium_wilt": ("Fusarium-like wilt","ఫ్యూజేరియం వంటి వడలు",*WILT,"UC IPM",UC+"cotton/fusarium-wilt/"),
        "healthy": HEALTHY,
        "verticillium_wilt": ("Verticillium-like wilt","వెర్టిసిలియం వంటి వడలు",*WILT,"UC IPM",UC+"cotton/verticillium-wilt/"),
    },
    "Groundnut": {
        "early_leaf_spot": ("Early leaf spot","తొలి ఆకుమచ్చ",
            "Check for brown spots with yellow halos on upper leaf surfaces.","ఆకుపై పసుపు అంచులతో గోధుమ మచ్చలు చూడండి.",
            *ROTATE,"UF/IFAS","https://ask.ifas.ufl.edu/publication/AG497"),
        "healthy": (*HEALTHY[:2],
            "This photo resembles healthy examples. The model has missed early leaf spot and nutrient stress in groundnut.",
            "ఈ ఫోటో ఆరోగ్యకరమైన ఆకులను పోలి ఉంది. పరీక్షల్లో వేరుశెనగ తొలి ఆకుమచ్చ, పోషక లోప లక్షణాలను ఈ మోడల్ కొన్నిసార్లు గుర్తించలేదు.",
            "Check both sides of several leaves for brown spots with yellow edges or yellowing. If present, take a close-up of the affected area. Avoid spraying based on this scan.",
            "కొన్ని ఆకుల రెండు వైపులా పసుపు అంచులున్న గోధుమ మచ్చలు లేదా పసుపు రంగు ఉందేమో చూడండి. ఉంటే ఆ భాగాన్ని దగ్గరగా ఫోటో తీయండి. ఈ ఫలితం ఆధారంగా మందు పిచికారీ చేయవద్దు.",
            "UF/IFAS","https://ask.ifas.ufl.edu/publication/AG497"),
        "late_leaf_spot": ("Late leaf spot","మలి ఆకుమచ్చ",
            "Look for dark circular spots, particularly on leaf undersides.","ముఖ్యంగా ఆకుల కింద నల్లని గుండ్రని మచ్చలు చూడండి.",
            *ROTATE,"TNAU","https://www.agritech.tnau.ac.in/agriculture/Crop-production-pathology-crp-5.html"),
        "nutrient_stress": NUTRIENT,
        "rust": ("Groundnut rust","వేరుశెనగ తుప్పు తెగులు",
            "Inspect lower leaf surfaces for orange raised pustules.","ఆకుల కింద నారింజ రంగు పొక్కులు చూడండి.",
            "Check nearby plants and note new pustules. Remove volunteer groundnut plants between seasons and plan a resistant variety.",
            "పక్క మొక్కలపై కొత్త పొక్కులు గమనించండి. పంటల మధ్య స్వయంగా మొలిచిన వేరుశెనగ మొక్కలు తొలగించి నిరోధక రకం ఎంచుకోండి.",
            "TNAU",TNAU+"groundnut_diseases/groundnut_d3.html"),
    },
    "Maize": {
        "gray_leaf_spot": ("Gray leaf spot","బూడిద రంగు ఆకుమచ్చ",
            "Check the shape. Rectangular grey spots between veins suggest gray leaf spot. Long spots with tapering ends can be northern leaf blight.",
            "మచ్చ ఆకారం చూడండి. ఈనెల మధ్య దీర్ఘచతురస్రాకార బూడిద మచ్చలు ఆకుమచ్చను సూచిస్తాయి. చివరలు సన్నగా ఉన్న పొడవాటి మచ్చలు ఉత్తర ఆకుమాడు కావచ్చు.",
            *MAIZE,"UMN Extension",CORN+"gray-leaf-spot-on-corn"),
        "common_rust": ("Common rust","తుప్పు తెగులు",
            "Check both sides of leaves for raised reddish-brown pustules.","ఆకు రెండు వైపులా ఎర్ర గోధుమ రంగు పొక్కులు చూడండి.",
            *MAIZE,"UMN Extension",CORN+"common-rust-on-corn"),
        "northern_leaf_blight": ("Northern leaf blight","ఉత్తర ఆకుమాడు తెగులు",
            "Check for long grey-green lesions with tapering ends. Rectangular spots between veins can be gray leaf spot instead.",
            "చివరలు సన్నగా ఉన్న పొడవాటి బూడిద పచ్చ మచ్చలు చూడండి. ఈనెల మధ్య దీర్ఘచతురస్రాకార మచ్చలు బూడిద రంగు ఆకుమచ్చ కావచ్చు.",
            *MAIZE,"UMN Extension",CORN+"northern-corn-leaf-blight"),
        "healthy": HEALTHY,
    },
    "Tomato": {
        "bacterial_spot": ("Bacterial spot","బాక్టీరియా మచ్చ",
            "Look for small dark spots on leaves and scabby marks on fruit.","ఆకులపై చిన్న నల్ల మచ్చలు, కాయలపై గరుకు మచ్చలు చూడండి.",
            *SPOT,"UC IPM",UC+"tomato/bacterial-spot/"),
        "early_blight": ("Early blight","ముందస్తు ఆకుమాడు",
            "Look for ringed brown spots on older lower leaves.","పాత కింది ఆకులపై గోధుమ వలయాలు చూడండి.",
            *SPOT,"UMN Extension",TOMATO+"early-blight-in-tomato-and-potato"),
        "late_blight": ("Late blight","ఆలస్యపు ఆకుమాడు",
            "Check for rapidly expanding, water-soaked patches and white growth below.","వేగంగా పెరిగే తడి మచ్చలు, ఆకు కింద తెల్లని పెరుగుదల చూడండి.",
            "Avoid moving wet plant material. Inspect nearby tomato and potato immediately. Seek same-day confirmation if patches are spreading.",
            "తడి మొక్కల భాగాలను తరలించవద్దు. పక్క టమాటా, బంగాళాదుంప మొక్కలు వెంటనే చూడండి. వ్యాపిస్తే ఈ రోజే నిర్ధారణ పరీక్ష చేయించండి.",
            "UMN Extension",TOMATO+"late-blight"),
        "leaf_mold": ("Leaf mold","ఆకు బూజు",
            "Look for yellow patches above and olive-coloured growth below.","పైన పసుపు మచ్చలు, కింద ముదురు ఆకుపచ్చ బూజు చూడండి.",
            "Increase ventilation in covered crops. Water at the base and keep leaves dry.","రక్షిత సాగులో గాలి ప్రసరణ పెంచండి. మొదలు వద్ద నీరు పెట్టి ఆకులు పొడిగా ఉంచండి.",
            "UMN Extension",TOMATO+"tomato-leaf-mold"),
        "septoria": ("Septoria leaf spot","సెప్టోరియా ఆకుమచ్చ",
            "Check lower leaves for many tiny dark-rimmed spots with light centres.","కింది ఆకుల్లో లేత మధ్యభాగం, నల్ల అంచులున్న చిన్న మచ్చలు చూడండి.",
            *SPOT,"UMN Extension","https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/yard-and-garden-problems/tomato-leaf-spot-diseases"),
        "spider_mites": ("Spider mites","ఎర్ర నల్లి",
            "Check for fine pale dots and webbing under leaves.","ఆకు కింద చిన్న లేత చుక్కలు, సాలెగూడు వంటి దారాలు చూడండి.",
            "Tap a leaf over white paper and inspect moving specks with a lens. Check water stress and protect predatory mites.",
            "తెల్ల కాగితంపై ఆకు తట్టి కదిలే చుక్కలు భూతద్దంతో చూడండి. నీటి కొరత పరిశీలించి మేలు చేసే నల్లులను కాపాడండి.",
            "UConn IPM","https://ipm.cahnr.uconn.edu/tomato-spider-mites/"),
        "target_spot": ("Target spot","టార్గెట్ స్పాట్",
            "Check inner foliage for expanding brown lesions. Compare with early blight.","లోపలి ఆకులపై పెరుగుతున్న గోధుమ మచ్చలను ముందస్తు ఆకుమాడుతో పోల్చండి.",
            *SPOT,"UF/IFAS","https://ask.ifas.ufl.edu/publication/pp351"),
        "yellow_leaf_curl": ("Yellow leaf curl pattern","పసుపు ఆకు ముడత",
            "Inspect yellow edges and curled new growth for whiteflies.","పసుపు అంచులు, ముడుచుకున్న చిగుళ్లపై తెల్లదోమ చూడండి.",
            "Keep suspect seedlings separate. Monitor whiteflies and use clean transplants. Spraying cannot cure an infected plant.",
            "అనుమానిత నారును విడిగా ఉంచండి. తెల్లదోమ గమనించి ఆరోగ్యమైన నారు వాడండి. సోకిన మొక్కను పిచికారీతో నయం చేయలేము.",
            "UC IPM",UC+"tomato/tomato-yellow-leaf-curl/"),
        "mosaic": ("Mosaic pattern","మొజాయిక్ లక్షణం",
            "Compare distorted leaves for alternating light and dark green patches.","వంకర ఆకులపై లేత, ముదురు పచ్చ మచ్చలు చూడండి.",
            "Handle healthy plants first. Clean hands and tools between plants. Confirm the virus before removing plants.",
            "ఆరోగ్యమైన మొక్కలను ముందుగా చూసుకోండి. మొక్కల మధ్య చేతులు, పనిముట్లు శుభ్రం చేయండి. మొక్కలు తీసేముందు వైరస్ నిర్ధారించండి.",
            "UMN Extension",TOMATO+"tomato-viruses"),
        "healthy": HEALTHY,
    },
}

