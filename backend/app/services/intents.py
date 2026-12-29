from dataclasses import dataclass
import re
import unicodedata

@dataclass(frozen=True)
class Intent:
    action: str
    target: str | None = None

def matches(pattern: str, text: str) -> bool:
    return re.search(pattern, text, re.IGNORECASE) is not None

def recognize(utterance: str) -> Intent | None:
    text=unicodedata.normalize("NFKC",utterance).casefold().replace("’","'").strip()
    text=re.sub(r"\s+"," ",text)
    def has(pattern):
        return matches(pattern,text)
    # Avoid turning a negated request into movement.
    if has(r"\b(don't|do not|dont|never|mat jao|nahi jana)\b|मत जाओ|नको|வேண்டாம்"):
        if not has(r"understand|समझ|புரிய"):
            return Intent("clarify")
    if has(r"\b(stop|halt|freeze|ruk jao|ruko|nillu)\b|रुक(ना|ो| जाओ| जाइए)?|थांब|நிறுத்து|நில்"):
        if has(r"\b(dog|bruno|puppy)\b|ब्रूनो|ப்ரூனோ") and has(r"wait|stay|रुक|காத்திரு|थांब"):
            return Intent("dog_wait")
        return Intent("stop")
    if has(r"don't understand|do not understand|confus|what do you mean|samajh nahi|puriyala|समझ नहीं|समझा नहीं|புரியவில்லை|புரியல|समजत नाही"):
        return Intent("help")
    if has(r"\b(bruno|dog|puppy)\b|ब्रूनो|कुत्ते|कुत्ता|ப்ரூனோ|நாய்|कुत्र"):
        if has(r"find|search|look for|ढूंढ|ढूँढ|शोध|தேடு"):
            return Intent("dog_find","ball") if has(r"ball|गेंद|चेंडू|பந்து") else Intent("clarify")
        if has(r"wait|stay|रुक|रुको|थांब|காத்திரு|நில்"):
            return Intent("dog_wait")
        if has(r"come|follow|चल|आओ|आ जा|ये|வா|பின்|ये रे"):
            return Intent("dog_follow")
    if has(r"\b(wait for me|stay here|stay there)\b|मेरे लिए रुको|எனக்காக காத்திரு"):
        return Intent("dog_wait")
    if has(r"^(let's go|lets go|come along|follow me)[.! ]*$|चलो चलें|வா போகலாம்"):
        return Intent("dog_follow")
    destinations=[
      ("home",r"\b(home|house|ghar|veedu|veetukku)\b|घर(चला| चलो| जाओ| जाना|ाला)?|வீடு|வீட்ட"),
      ("school",r"\b(school|pallikku)\b|स्कूल|शाळ[ाे]|பள்ளி|பள்ளிக்க"),
      ("beach",r"\b(beach|seaside|shore)\b|समुद्र किनार|बीच|கடற்கரை|கடற்கரைக்க"),
      ("station",r"\b(station|railway station)\b|स्टेशन|நிலையம்|நிலையத்த"),
      ("tea_stall",r"\b(tea stall|chai shop|tea shop|shop|store)\b|चाय की दुकान|दुकान|टपरी|கடை|கடைக்க"),
      ("playground",r"\b(playground|park)\b|मैदान|पार्क|விளையாட்டு மைதானம்|பூங்கா")]
    target=next((name for name,pattern in destinations if has(pattern)),None)
    if has(r"\b(get out|leave the auto|exit the auto|drop me)\b|उतरना|இறங்கு"):
        return Intent("exit_vehicle")
    if has(r"\b(auto|rickshaw|tuk.tuk)\b|ऑटो|ரிக்ஷா|ஆட்டோ|रिक्षा") and has(r"\b(take|ride|hire|grab)\b|चलो|ले चल|போக|வா|घेऊ"):
        return Intent("ride",target if target in ("station","beach","home","school") else None)
    if has(r"\b(talk|speak|ask|conversation|chat)\b|बात कर|पूछ|बोलो|பேச|கேள்|बोला|विचार"):
        if target and has(r"\bdirections\b|रास्ता|வழி|रस्ता"):
            return Intent("directions",target)
        return Intent("talk",target)
    if has(r"\b(what is (this|that)|what's (this|that)|identify)\b|tell me about (this|that)[.! ]*$|यह क्या|ये क्या|இது என்ன|हे काय"):
        return Intent("identify")
    if has(r"\b(help me|can you help|need help)\b|मदद|உதவி|मदत"):
        return Intent("help")
    if has(r"\b(follow|keep to|along)\b|सड़क पर|रस्त्याने|சாலைய") and has(r"\b(road|street|path)\b|सड़क|रस्त[ा्य]|சாலை"):
        return Intent("follow_road")
    if target and has(r"\b(go|walk|head|take me|bring me|towards|to|find|where|directions|chalo|jao|jaana|jana|ponga|po)\b|चल|जाओ|जाना|ले चल|किधर|कहाँ|कहां|போ|நட|எங்கே|जा |जा$|कुठे"):
        if has(r"\b(where|directions)\b|कहाँ|कहां|किधर|எங்கே|कुठे"):
            return Intent("directions",target)
        return Intent("go_to",target)
    for direction,pattern in [
      ("north",r"\bnorth\b|उत्तर|வடக்கு"),("south",r"\bsouth\b|दक्षिण|தெற்கு"),
      ("east",r"\beast\b|पूर्व|கிழக்கு"),("west",r"\bwest\b|पश्चिम|மேற்கு")]:
        if has(pattern) and has(r"\b(go|walk|move|head|toward)\b|चल|போ|நட"):
            return Intent("move",direction)
    return None
