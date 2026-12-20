"""Local rice pilot. Kept separate from approved models and public disease alerts."""
from functools import lru_cache

VERSION = "rice-mobilenet-pilot-1"
CROPS = {"rice", "paddy", "వరి", "వరి పంట", "paddy rice"}
TNAU = "https://www.agritech.tnau.ac.in/expert_system/paddy/"
ODISHA = "https://rkb-odisha.in/wp-content/uploads/2024/09/"
# Bilingual field observations and nonchemical first steps, not an approved KB entry.
CARDS = {
    "bacterial_leaf_blight": (
        "Bacterial leaf blight", "బాక్టీరియా ఆకుమాడు తెగులు",
        "Look for long pale streaks spreading from the tips or edges.",
        "ఆకు చివరలు లేదా అంచుల నుంచి పొడవుగా వ్యాపించే లేత చారలు చూడండి.",
        "Avoid extra nitrogen. Check drainage channels for blockages. Compare new streaks with yesterday’s leaf photo.",
        "అధిక నత్రజని వేయవద్దు. మురుగు కాలువల్లో అడ్డంకులు చూడండి. కొత్త చారలను నిన్నటి ఆకు ఫోటోతో పోల్చండి.",
        "TNAU", "https://agritech.tnau.ac.in/pdf/ifpri%20merfs/Final%20English%20Manual.pdf#page=45"),
    "brown_spot": (
        "Brown spot", "గోధుమ రంగు మచ్చ తెగులు",
        "Check several leaves for round or oval brown spots, sometimes with pale centres.",
        "అనేక ఆకులపై గుండ్రని లేదా అండాకార గోధుమ మచ్చలు, లేత మధ్యభాగం ఉన్నాయో చూడండి.",
        "Check the root zone for water stress and inspect the irrigation supply. Review soil-test results before changing nutrients. Use disease-free seed next season.",
        "వేర్ల దగ్గర నీటి కొరత, నీటి సరఫరా పరిశీలించండి. ఎరువులు మార్చే ముందు నేల పరీక్ష చూడండి. వచ్చే సీజన్‌లో ఆరోగ్యకరమైన విత్తనం వాడండి.",
        "TNAU", TNAU+"cpdisbrownspot.html"),
    "healthy": (
        "No clear disease pattern", "స్పష్టమైన తెగులు లక్షణం లేదు",
        "This leaf resembles healthy examples. The model can miss disease.",
        "ఈ ఆకు ఆరోగ్యకరమైన నమూనాలను పోలి ఉంది. తెగులును గుర్తించలేకపోయే అవకాశం ఉంది.",
        "Inspect new and older leaves across the field. If you see damage, photograph that area closely and check again. Avoid preventive spraying based on this scan.",
        "పొలంలో కొత్త, పాత ఆకులను చూడండి. నష్టం కనిపిస్తే దగ్గరగా ఫోటో తీసి మళ్లీ పరీక్షించండి. ఈ ఫలితం ఆధారంగా మందు పిచికారీ చేయవద్దు.",
        "", ""),
    "leaf_blast": (
        "Leaf blast", "అగ్గి తెగులు",
        "Look for pointed lesions with ash-grey centres and darker borders.",
        "బూడిద రంగు మధ్యభాగం, ముదురు అంచులు, సన్నని చివరలు ఉన్న మచ్చలు చూడండి.",
        "Avoid extra nitrogen. Mark affected plants and check neighbouring leaves for new patches tomorrow. Consider a locally resistant variety next season.",
        "అధిక నత్రజని వేయవద్దు. మొక్కలను గుర్తించి రేపు పక్క ఆకులపై కొత్త మచ్చలు చూడండి. వచ్చే సీజన్‌లో స్థానికంగా తెగులును తట్టుకునే రకాన్ని ఎంచుకోండి.",
        "TNAU", TNAU+"nurserymgmt.html"),
    "leaf_scald": (
        "Leaf scald", "ఆకు మాడే తెగులు",
        "Look for alternating light and dark bands starting at the tips of older leaves.",
        "పాత ఆకుల చివరల నుంచి లేత, ముదురు పట్టీలు మారుతూ కనిపిస్తున్నాయో చూడండి.",
        "Avoid extra nitrogen. Monitor affected leaves during wet weather. Plan recommended spacing and resistant seed for the next planting.",
        "అధిక నత్రజని వేయవద్దు. తడి వాతావరణంలో ఆకులు గమనించండి. వచ్చే పంటకు తగిన దూరం, తెగులు తట్టుకునే విత్తనం ఎంచుకోండి.",
        "Rice Knowledge Bank Odisha", ODISHA+"leaf-scald-english.pdf"),
    "narrow_brown_spot": (
        "Narrow brown spot", "సన్నని గోధుమ మచ్చ తెగులు",
        "Check for thin brown lines parallel to leaf veins, especially near heading.",
        "ముఖ్యంగా కంకులు వచ్చే దశలో ఈనెల వెంట సన్నని గోధుమ గీతలు చూడండి.",
        "Compare with white streaks on other leaves. Check soil-test potassium and your nutrient plan before adding fertiliser.",
        "ఇతర ఆకుల తెల్ల చారలతో పోల్చండి. ఎరువు వేసే ముందు నేల పరీక్షలో పొటాషియం స్థాయి, పోషక ప్రణాళిక చూడండి.",
        "Rice Knowledge Bank Odisha", ODISHA+"narrow-brown-spot-english.pdf"),
    "leaf_smut": (
        "Leaf smut", "ఆకుపై నల్ల మచ్చలు",
        "Check both sides of the leaf for small, slightly raised black spots that stay separate.",
        "ఆకు రెండు వైపులా విడివిడిగా కొద్దిగా ఉబ్బిన నల్ల మచ్చలు చూడండి.",
        "Mark affected leaves and track spread. Leaf smut is often minor. Avoid spraying solely because a few spots are present.",
        "ఆకులను గుర్తించి వ్యాప్తి గమనించండి. సాధారణంగా నష్టం తక్కువ. కొన్ని మచ్చల వల్ల మాత్రమే మందు పిచికారీ చేయవద్దు.",
        "LSU AgCenter", "https://www.lsuagcenter.com/~/media/system/2/4/f/4/24f45ba528119f20218233f1be1b608f/pub3115leafsmutlowres.pdf"),
}


def advice(label, cards=CARDS):
    en, te, signs, signs_te, step, step_te, source, url = cards[label]
    return dict(name_en=en, name_te=te, symptoms_en=signs, symptoms_te=signs_te,
                cultural_en=[step], cultural_te=[step_te], chemical=[], prevention_en=[],
                organic_en=[], sources=[], pilot=True, publisher=source, url=url)


def refined(folder, crop):
    return crop in {"Chilli","Groundnut"} and (folder/(crop.lower()+"-v2.npz")).is_file() and (folder/"dino-small.onnx").is_file()


def available(folder, crop="Rice"):
    return all((folder / f).is_file() for f in (crop.lower()+"-head.npz", "rice-features.onnx"))


@lru_cache(maxsize=2)
def encoder(folder, model="rice-features.onnx"):
    import onnxruntime as ort
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.log_severity_level = 3
    session = ort.InferenceSession(str(folder/model), options,
                                   providers=["CPUExecutionProvider"])
    return session


@lru_cache(maxsize=6)
def load(folder, crop, labels):
    import numpy as np
    session = encoder(folder)
    enhanced = refined(folder,crop)
    suffix = "-v2.npz" if enhanced else "-head.npz"
    with np.load(folder/(crop.lower()+suffix), allow_pickle=False) as head:
        if list(head["classes"]) != list(labels):
            raise ValueError("Unexpected class order")
        mix = head["mix"] if enhanced else None
        power = int(head["power"]) if enhanced else 2
        return session, head["ref"], head["weights"], float(head["temp"]), mix, power, bool(head.get("mirror",False))


def predict(folder, pictures, crop="Rice", cards=CARDS):
    import numpy as np
    session, reference, weights, temp, mix, power, mirror = load(folder, crop, tuple(cards))
    scores = []
    for picture in pictures:
        a = np.asarray(picture.resize((224,224)),dtype=np.float32)/255
        red, green, blue = a.transpose(2,0,1)
        # A coarse filter for obviously unsuitable uploads. Cannot establish species.
        if ((green > blue+.055) & (green > red*.85)).mean() < .015:
            return None
        a = ((a-[.485,.456,.406])/[.229,.224,.225]).astype(np.float32)
        batch = np.stack([a,a[:,::-1]] if mirror else [a]).transpose(0,3,1,2)
        vectors = session.run(None, {"input":batch})[0]
        v = vectors[0]
        if mirror:
            v = (vectors/np.maximum(np.linalg.norm(vectors,axis=1,keepdims=True),1e-8)).mean(0)
        if mix is not None:
            transformer = encoder(folder,"dino-small.onnx")
            z = transformer.run(None,{"pixel_values":batch})[0].mean(0)
            parts = [z[0],z[1:].mean(0),v]
            v = np.concatenate([np.float32(np.sqrt(w))*x/max(np.linalg.norm(x),1e-8)
                                for w,x in zip(mix,parts,strict=True)])
        similarity = reference @ (v/max(np.linalg.norm(v),1e-8))
        logits = similarity**power @ weights
        p = np.exp((logits-logits.max())/temp)
        p /= p.sum()
        if not np.isfinite(p).all() or similarity.max()<.55 or p.max()<.8:
            return None
        if mix is not None:
            # Use a stricter threshold before reassuring a farmer about a healthy leaf.
            if list(cards).index("healthy") == p.argmax() and p.max() < .90:
                return None
            if p.argmax() >= len(cards):
                return None
            # Keep probability mass reserved for unsupported conditions.
            p = p[:len(cards)]
        if scores and p.argmax()!=scores[0].argmax():
            return None
        scores.append(p)
    return np.mean(scores,axis=0).tolist()

