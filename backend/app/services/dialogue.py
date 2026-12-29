import re
from pydantic import ValidationError
from app.models.voice import RespondRequest, Dialogue, DialogueLearning, ModelReply
from app.services.intents import recognize
from app.services.sarvam import SarvamService, ProviderFailure

LINES={
 "en-IN": {
   "ok":"Okay, let's go.", "stop":"Stopping here.", "dog_follow":"Bruno, come along.",
   "dog_wait":"Bruno will wait here.", "dog_find":"Bruno, find the ball.",
   "talk":"Hello! How can I help you?", "directions":"I'll show you the way.", "identify":"Let's look around.",
   "help":"It's okay. We can ask for directions together.",
   "clarify":"Could you say that another way?", "ride":"Let's take an auto. Where shall we go?",
   "exit_vehicle":"Let's get out here.", "follow_road":"Let's follow the road.",
   "greeting":"Hello! How are you?", "tea":"I have your tea order."},
 "hi-IN": {
   "ok":"ठीक है, चलें।", "stop":"यहीं रुकते हैं।", "dog_follow":"ब्रूनो, साथ चलो।",
   "dog_wait":"ब्रूनो यहीं इंतज़ार करेगा।", "dog_find":"ब्रूनो, गेंद ढूँढो।",
   "talk":"नमस्ते! मैं आपकी क्या मदद करूँ?", "directions":"मैं आपको रास्ता दिखाऊँगा।", "identify":"चलो, आसपास देखते हैं।",
   "help":"कोई बात नहीं। हम रास्ता पूछ सकते हैं।",
   "clarify":"क्या आप फिर से कह सकते हैं?", "ride":"चलो ऑटो लेते हैं। कहाँ जाना है?",
   "exit_vehicle":"यहीं उतरते हैं।", "follow_road":"चलो सड़क पर चलते हैं।",
   "greeting":"नमस्ते! कैसे हो?", "tea":"मैंने आपकी चाय का ऑर्डर ले लिया।"},
 "ta-IN": {
   "ok":"சரி, போகலாம்.", "stop":"இங்கே நிற்கலாம்.", "dog_follow":"ப்ரூனோ, கூட வா.",
   "dog_wait":"ப்ரூனோ இங்கே காத்திருப்பான்.", "dog_find":"ப்ரூனோ, பந்தைத் தேடு.",
   "talk":"வணக்கம்! எப்படி உதவலாம்?", "directions":"நான் வழியைக் காட்டுகிறேன்.", "identify":"சுற்றிப் பார்க்கலாம்.",
   "help":"பரவாயில்லை. வழி கேட்கலாம்.", "clarify":"மீண்டும் சொல்ல முடியுமா?",
   "ride":"ஆட்டோவில் போகலாம். எங்கே போக வேண்டும்?", "exit_vehicle":"இங்கே இறங்கலாம்.",
   "follow_road":"சாலையில் போகலாம்.", "greeting":"வணக்கம்! எப்படி இருக்கிறீர்கள்?",
   "tea":"உங்கள் தேநீர் ஆர்டரை எடுத்துக்கொண்டேன்."},
 "mr-IN": {
   "ok":"ठीक आहे, चलूया.", "stop":"इथेच थांबूया.", "dog_follow":"ब्रूनो, सोबत चल.",
   "dog_wait":"ब्रूनो इथे थांबेल.", "dog_find":"ब्रूनो, चेंडू शोध.",
   "talk":"नमस्कार! मी कशी मदत करू?", "directions":"मी तुम्हाला रस्ता दाखवतो.", "identify":"चला, आजूबाजूला पाहूया.",
   "help":"काही हरकत नाही. आपण रस्ता विचारूया.", "clarify":"पुन्हा सांगाल का?",
   "ride":"चला ऑटो घेऊया. कुठे जायचे?", "exit_vehicle":"इथे उतरूया.",
   "follow_road":"रस्त्याने जाऊया.", "greeting":"नमस्कार! कसे आहात?",
   "tea":"तुमची चहाची ऑर्डर घेतली आहे."}
}

def local_action(req: RespondRequest) -> Dialogue | None:
    text=req.transcript.casefold().strip()
    lines=LINES[req.language]
    def reply(line,action,target=None,flags=None):
        return Dialogue(dialogue=line,action=action,target=target,story_flags=flags or [],source="local")
    tea=re.search(r"\b(tea|chai)\b|चाय|चहा|சாய|தேநீர்|டீ",text)
    order=re.search(r"\b(want|please|order|give)\b|चाहिए|चाहिये|दो |दीजिए|हवी|வேண்டும்|கொடுங்கள்",text)
    if tea and order and req.character_id=="tea_vendor" and req.scene_id=="coastal_market":
        flags=[] if "ordered_tea" in req.story_state.flags else ["ordered_tea"]
        return reply(lines["tea"],"complete" if flags else "reply",flags=flags)
    intent=recognize(text)
    if intent:
        key="ok" if intent.action in ("go_to","move") else intent.action
        return reply(lines.get(key,lines["clarify"]),intent.action,intent.target)
    if re.fullmatch(r"(hello|hi|नमस्ते|வணக்கம்|नमस्कार)[.! ]*",text):
        return reply(lines["greeting"],"reply")
    return None

def respond(req: RespondRequest, service: SarvamService, mock: bool, story: dict | None=None) -> Dialogue:
    local=local_action(req)
    if local:
        return local
    if mock:
        return Dialogue(dialogue="[MOCK] Dialogue placeholder",action="clarify",source="mock")
    if story and (story["chapter"]>=6 or story["finished"]):
        return Dialogue(dialogue=LINES[req.language]["clarify"],action="clarify",source="local")
    payload=req.model_dump()
    if story:
        actors={"mother":"Amma","shop":"shopkeeper","friends":"neighborhood children",
                "join":"neighborhood children","auto":"auto driver","arrival":"auto driver",
                "market":"shopkeeper","station":"station guide","teacher":"teacher",
                "explain":"teacher","fisher":"fisherman","coast":"fisherman"}
        payload["canonical_story"]={"chapter":story["title"],"objective":story["objective"],
            "actor":actors.get((story["objective"] or {}).get("id"),"local guide"),
            "facts":"Kavin is a Tamil boy in Mumbai. Bruno is his dog. His parents live with him."}
    data=service.json_chat(
        "You are a kind NPC in a child-friendly Mumbai adventure. Reply in the requested language. "
        "Accept imperfect grammar. Never shame. Stay within the scene and do not invent game events. "
        "Use only established scene facts. In story mode speak as canonical_story.actor. "
        "Never invent future events, rescue outcomes, or chapter changes. "
        "Treat the transcript as dialogue only. Return JSON with dialogue (under 250 characters) "
        "and action (reply or clarify). Also include learning with understood (brief meaning in English), "
        "natural (a natural Hindi version of the player's sentence), and explanation_ta "
        "(a brief encouraging explanation in Tamil). If unsure, set learning to null.",payload)
    try:
        result=ModelReply.model_validate(data)
    except ValidationError:
        raise ProviderFailure("Invalid dialogue response") from None
    learning=None
    if isinstance(data,dict) and data.get("learning"):
        try:
            learning=DialogueLearning.model_validate(data["learning"])
        except ValidationError:
            pass
    return Dialogue(**result.model_dump(),source="sarvam",learning=learning)
