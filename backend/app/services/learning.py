from dataclasses import dataclass, asdict
import re
import unicodedata
from app.models.learning import LearningMoment, MomentRequest
from app.services.intents import recognize

@dataclass(frozen=True)
class Phrase:
    category: str
    natural: str
    understood: str
    explanation_ta: str
    meaning_en: str
    word_hi: str = ""
    word_ta: str = ""
    word_mr: str = ""

PHRASES = {
    "station": Phrase("directions", "मुझे स्टेशन जाना है।", "You want to go to the station.",
        "இடத்திற்குச் செல்ல விரும்பும்போது ‘मुझे … जाना है’ என்று சொல்லலாம்.",
        "I want to go to the station.", "स्टेशन", "ரயில் நிலையம்", "स्टेशन"),
    "home": Phrase("directions", "मुझे घर जाना है।", "You want to go home.",
        "‘घर’ என்றால் வீடு. ‘मुझे घर जाना है’ என்பது வீட்டிற்குச் செல்ல விரும்புவதைச் சொல்கிறது.",
        "I want to go home.", "घर", "வீடு", "घर"),
    "school": Phrase("directions", "मुझे स्कूल जाना है।", "You want to go to school.",
        "‘स्कूल’ என்றால் பள்ளி. செல்ல விரும்புவதை ‘मुझे … जाना है’ என்று சொல்லலாம்.",
        "I want to go to school.", "स्कूल", "பள்ளி", "शाळा"),
    "beach": Phrase("directions", "मुझे समुद्र किनारे जाना है।", "You want to go to the beach.",
        "‘समुद्र किनारे’ என்பது கடற்கரையைக் குறிக்கும்.", "I want to go to the beach.",
        "समुद्र किनारा", "கடற்கரை", "समुद्रकिनारा"),
    "tea_stall": Phrase("directions", "मुझे चाय की दुकान जाना है।", "You want to go to the tea stall.",
        "‘चाय की दुकान’ என்றால் தேநீர் கடை.", "I want to go to the tea stall.",
        "चाय", "தேநீர்", "चहा"),
    "playground": Phrase("directions", "मुझे मैदान जाना है।", "You want to go to the playground.",
        "‘मैदान’ என்றால் மைதானம். இடத்தின் பெயருக்குப் பிறகு ‘जाना है’ சொல்லலாம்.",
        "I want to go to the playground.", "मैदान", "மைதானம்", "मैदान"),
    "talk": Phrase("conversation", "क्या मैं आपसे बात कर सकता हूँ?", "You want to talk to someone.",
        "‘क्या मैं आपसे बात कर सकता हूँ?’ என்று மரியாதையாகப் பேசத் தொடங்கலாம்.",
        "May I talk to you?"),
    "help": Phrase("explaining problems", "क्या आप मेरी मदद कर सकते हैं?", "You are asking for help.",
        "‘मदद’ என்றால் உதவி. மரியாதையாக உதவி கேட்கலாம்.", "Can you help me?"),
    "confused": Phrase("explaining problems", "मुझे समझ नहीं आया।", "You need a clearer explanation.",
        "புரியவில்லை என்பதை ‘मुझे समझ नहीं आया’ என்று சொல்லலாம்.",
        "I didn't understand."),
    "dog_follow": Phrase("social confidence", "ब्रूनो, मेरे साथ आओ।", "You want Bruno to come along.",
        "‘मेरे साथ’ என்றால் என்னுடன். ‘आओ’ என்பது வரச் சொல்லும் சொல்.",
        "Bruno, come with me."),
    "dog_wait": Phrase("sentence formation", "ब्रूनो, यहीं रुको।", "You want Bruno to wait.",
        "‘यहीं’ என்றால் இங்கேயே. ‘रुको’ என்று காத்திருக்கச் சொல்லலாம்.",
        "Bruno, wait here."),
    "dog_find": Phrase("vocabulary", "ब्रूनो, गेंद ढूँढो।", "You want Bruno to find the ball.",
        "‘गेंद’ என்றால் பந்து. ‘ढूँढो’ என்றால் தேடு.", "Bruno, find the ball.",
        "गेंद", "பந்து", "चेंडू"),
    "ride": Phrase("conversation", "चलो, ऑटो लेते हैं।", "You want to take an auto.",
        "‘ऑटो लेते हैं’ என்று ஆட்டோவில் செல்லலாம் எனச் சொல்லலாம்.",
        "Let's take an auto.", "ऑटो", "ஆட்டோ", "रिक्षा"),
    "identify": Phrase("asking questions", "यह क्या है?", "You are asking what something is.",
        "‘क्या’ என்றால் என்ன. ‘यह क्या है?’ என்று பொருளைப் பற்றிக் கேட்கலாம்.",
        "What is this?"),
    "directions": Phrase("asking questions", "स्टेशन कहाँ है?", "You are asking for directions.",
        "‘कहाँ’ என்றால் எங்கே. இடத்தைக் கேட்க இதைப் பயன்படுத்தலாம்.",
        "Where is the station?"),
    "greeting": Phrase("conversation", "नमस्ते, आप कैसे हैं?", "You are greeting someone.",
        "‘नमस्ते’ என்று வணக்கம் சொல்லலாம். ‘आप कैसे हैं?’ என்பது மரியாதையான கேள்வி.",
        "Hello, how are you?"),
    "tea_order": Phrase("sentence formation", "मुझे चाय चाहिए।", "You would like tea.",
        "‘मुझे … चाहिए’ என்று வேண்டிய பொருளைக் கேட்கலாம்.", "I would like tea."),
    "story": Phrase("storytelling", "आज मैं स्टेशन गया।", "I went to the station today.",
        "கடந்த நிகழ்வைச் சொல்ல ‘आज मैं … गया’ என்று தொடங்கலாம்.",
        "Today I went to the station.")
}

def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", text).casefold()).strip()

for key, noun in {"station":"स्टेशन","home":"घर","school":"स्कूल","beach":"समुद्र किनारा",
                  "tea_stall":"चाय की दुकान","playground":"मैदान"}.items():
    p=PHRASES[key]
    PHRASES["ask_"+key]=Phrase("asking questions", noun+" कहाँ है?",
        "You are asking where the place is.",
        "‘कहाँ है?’ என்று ஓர் இடம் எங்கே இருக்கிறது எனக் கேட்கலாம்.",
        "Where is "+key.replace("_"," ")+"?")

for key, noun, word_source in [
    ("station","स्टेशन","station"),("home","घर","home"),("school","स्कूल","school"),
    ("beach","समुद्र किनारा","beach"),("tea_stall","चाय की दुकान","tea_stall"),
    ("playground","मैदान","playground"),("ball","गेंद","dog_find")]:
    p=PHRASES[word_source]
    PHRASES["word_"+key]=Phrase("vocabulary", "यह "+noun+" है।", "You are asking what this is.",
        "‘"+noun+"’ என்ற சொல்லைப் பொருளுடன் நினைவில் வைத்துக்கொள்ளலாம்.",
        "This is "+key.replace("_"," ")+".", noun,p.word_ta,p.word_mr)

MEANING_TA = {
    "station":"நிலையத்திற்குச் செல்ல விரும்புகிறேன்.", "home":"வீட்டிற்குச் செல்ல விரும்புகிறேன்.",
    "school":"பள்ளிக்குச் செல்ல விரும்புகிறேன்.", "beach":"கடற்கரைக்குச் செல்ல விரும்புகிறேன்.",
    "tea_stall":"தேநீர் கடைக்குச் செல்ல விரும்புகிறேன்.", "playground":"மைதானத்திற்குச் செல்ல விரும்புகிறேன்.",
    "talk":"நான் உங்களிடம் பேசலாமா?", "help":"எனக்கு உதவ முடியுமா?", "confused":"எனக்குப் புரியவில்லை.",
    "dog_follow":"ப்ரூனோ, என்னுடன் வா.", "dog_wait":"ப்ரூனோ, இங்கே காத்திரு.",
    "dog_find":"ப்ரூனோ, பந்தைத் தேடு.", "ride":"ஆட்டோவில் போகலாம்.",
    "identify":"இது என்ன?", "directions":"நிலையம் எங்கே?", "greeting":"வணக்கம், எப்படி இருக்கிறீர்கள்?",
    "tea_order":"எனக்குத் தேநீர் வேண்டும்.", "story":"இன்று நான் நிலையத்திற்குச் சென்றேன்."
}
for key, phrase in PHRASES.items():
    if key.startswith("ask_"):
        MEANING_TA[key]=PHRASES[key[4:]].word_ta+" எங்கே இருக்கிறது?"
    if key.startswith("word_"):
        MEANING_TA[key]=PHRASES[key].word_ta

def phrase_for(action: str, target: str | None) -> str | None:
    if action == "identify" and "word_"+str(target) in PHRASES:
        return "word_"+str(target)
    if action == "directions" and "ask_"+str(target) in PHRASES:
        return "ask_"+str(target)
    if action == "go_to" and target in PHRASES:
        return target
    if action == "complete":
        return "tea_order"
    return action if action in PHRASES else None

def moment(req: MomentRequest) -> LearningMoment | None:
    key=phrase_for(req.action, req.target)
    if req.action=="help" and re.search(r"understand|samajh|puriy|समझ|புரிய|समज",normalize(req.original)):
        key="confused"
    if req.action=="reply" and re.fullmatch(r"(hello|hi|namaste|नमस्ते|வணக்கம்|नमस्कार)[.! ]*",normalize(req.original)):
        key="greeting"
    if not key:
        return None
    p=PHRASES[key]
    if req.action=="identify" and key.startswith("word_"):
        return LearningMoment(phrase_id=key,category=p.category,original=req.original,
            understood="You are asking what this is.",natural="यह क्या है?",
            explanation_ta=p.explanation_ta,meaning_en="What is this?")
    return LearningMoment(phrase_id=key, category=p.category, original=req.original,
        understood=p.understood, natural=p.natural, explanation_ta=p.explanation_ta, meaning_en=p.meaning_en)

def practice_matches(key: str, transcript: str) -> bool:
    text=normalize(transcript)
    p=PHRASES[key]
    if re.search(r"\b(don't|do not|never)\b|मत जाओ|வேண்டாம்",text):
        return False
    if text.rstrip(" .?!।") == normalize(p.natural).rstrip(" .?!।"):
        return True
    intent=recognize(text)
    if intent and (intent.target == key or intent.action == key):
        return True
    if key.startswith("ask_") and intent and intent.action=="directions" and intent.target==key[4:]:
        return True
    if key.startswith("word_") and PHRASES[key].word_hi in text:
        return True
    aliases={
      "station": r"station|स्टेशन|நிலைய|steshan", "home":r"home|घर|வீடு|veedu|ghar",
      "school":r"school|स्कूल|பள்ளி|pallikku", "beach":r"beach|समुद्र|கடற்கரை",
      "tea_order":r"tea|chai|चाय|தேநீர்", "identify":r"what|क्या|என்ன|kya",
      "directions":r"where|कहाँ|kahan|எங்கே", "greeting":r"hello|hi|नमस्ते|namaste",
      "help":r"understand|समझ|புரிய", "story":r"today|आज|aaj|இன்று"
    }
    return bool(key in aliases and re.search(aliases[key],text))
