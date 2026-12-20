"""Local question routing. Only show crop guidance and records owned by the farmer."""
import re
import field_crops
import rice
from service import rows
from core import Item


def answer(text, lang, user, db):
    te = lang == "te"
    def reply(en, telugu, href):
        return {"text": telugu if te else en, "href": href}
    q = " ".join(text.casefold().split())
    crop = field_crops.canonical(user.farm["crop"])
    def mentions(term):
        return re.search(r"(?<!\w)" + re.escape(term) + r"(?!\w)", q)
    matches = {c for c, aliases in field_crops.ALIASES.items()
               if any(mentions(name) for name in aliases | {c.casefold()})}
    if len(matches) > 1:
        return reply("Ask about one crop at a time.", "ఒక్కసారి ఒక పంట గురించి అడగండి.", "/doctor")
    if matches:
        crop = next(iter(matches))
    if re.search(r"last (?:scan|check|result)|my (?:scan|result)|చివరి (?:ఫోటో|పరీక్ష)|నా పరీక్ష",q):
        check = rows(db, "check").filter_by(owner=user.id).order_by(None).order_by(Item.id.desc()).first()
        if not check:
            return reply("Upload a clear leaf photo to start a check.", "పరీక్ష కోసం స్పష్టమైన ఆకు ఫోటో పంపండి.", "/doctor")
        d = check.data
        if check.state != "result" or not d.get("pilot"):
            return reply("Open your check history to see the latest status. An unclear photo needs a new close-up.",
                         "తాజా స్థితి కోసం పరీక్షల చరిత్ర చూడండి. స్పష్టత లేకపోతే దగ్గరగా ఫోటో తీయండి.", "/doctor")
        card = rice.advice(d["label"],field_crops.CARDS[d["crop"]])
        prefix = "చివరి పరీక్షలో సాధ్యమైన పోలిక" if te else "Possible match on your last check"
        return {"text":f"{prefix} · {d['crop']} · {card['name_'+lang]} · {check.at} · "+card["symptoms_"+lang]+" "+card["cultural_"+lang][0], "href":"/doctor"}
    cards = field_crops.CARDS.get(crop,{})
    for label, card in cards.items():
        if label == "healthy": continue
        if any(mentions(s.casefold()) for s in [label.replace("_"," "),card[0],card[1]]):
            info = rice.advice(label,cards)
            return {"text":crop+" · "+info["name_"+lang]+" · "+info["symptoms_"+lang]+" "+info["cultural_"+lang][0]+" · "+info["publisher"], "href":"/doctor"}
    if re.search("market|mandi|price|rate today|ధర|మార్కెట్",q):
        return reply("Select your crop and market. Check the arrival date, variety and price per quintal before comparing offers.",
                     "పంట, మార్కెట్ ఎంచుకోండి. ధరలు పోల్చే ముందు తేదీ, రకం, క్వింటాల్ ధర చూడండి.", "/market")
    if re.search("irrigat|watering|water need|water (?:my|the|require)|నీట|నీరు|సాగునీ",q):
        return reply("Open Water and confirm your crop, stage and area. The daily estimate subtracts forecast rain from crop water demand. Check soil moisture before irrigating.",
                     "నీటి పేజీలో పంట, దశ, విస్తీర్ణం చూడండి. రోజువారీ అంచనాలో పంట నీటి అవసరం నుంచి వర్ష సూచనను తీసివేస్తాం. నీరు పెట్టే ముందు నేల తేమ చూడండి.", "/water")
    if re.search("calendar|tasks?|remind|పనులు|పనుల|క్యాలెండ",q):
        opened = rows(db,"task").filter_by(owner=user.id,state="open").all()
        if opened:
            d = min((t.data for t in opened),key=lambda r:r["due"])
            return {"text":("గడువు · " if te else "Earliest open task · ")+d["due"]+" · "+((d.get("te") if te else None) or d["title"]),"href":"/calendar"}
        return reply("No open tasks. Add a field inspection in Calendar.", "పెండింగ్ పనులు లేవు. క్యాలెండరులో పొలం తనిఖీ నమోదు చేయండి.", "/calendar")
    if re.search("disease|leaf|leaves|spot|blight|rust|mildew|plant sick|తెగులు|మచ్చ|ఆకు|ఆకుల|తుప్పు",q):
        return reply("Choose the exact crop, then photograph one affected leaf in daylight. Compare the signs before acting. A photo alone cannot confirm the cause.",
                     "సరైన పంట ఎంచుకుని పగటి వెలుతురులో దెబ్బతిన్న ఆకు ఫోటో తీయండి. లక్షణాలు పోల్చండి. ఒక్క ఫోటోతో కారణం నిర్ధారించలేం.", "/doctor")
    return None
