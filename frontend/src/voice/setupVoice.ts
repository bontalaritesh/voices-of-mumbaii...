import { startRecording, type Recording } from '../audio/recording';
import { VoiceSession, type VoiceState } from './session';
import { setupLearning } from './learning';
import type { Dialogue, Language, VoiceGame } from './types';
import type { StoryController } from '../story/controller';

interface VoiceConfig { mock_mode:boolean; configured:boolean; max_clip_seconds:number }
interface Save { story_flags:string[] }

async function request(path:string, options:RequestInit={}):Promise<Response> {
  const timeout=AbortSignal.timeout(30000);
  const signal=options.signal ? AbortSignal.any([options.signal,timeout]) : timeout;
  const response=await fetch('/api'+path,{...options,signal});
  if (!response.ok) {
    const messages:Record<number,string>={422:'The request was invalid.',429:'Request limit reached. Please wait.',
      503:'Sarvam is not configured.',502:'Sarvam could not complete the request.'};
    throw new Error(messages[response.status] || 'The service is unavailable.');
  }
  return response;
}
function json(value:unknown, signal?:AbortSignal):RequestInit {
  return {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value),signal};
}

export function setupVoice(game:VoiceGame, story:StoryController) {
  const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
  const mic=el<HTMLButtonElement>('mic'), cancel=el<HTMLButtonElement>('voice-cancel');
  const retry=el<HTMLButtonElement>('voice-retry'), replay=el<HTMLButtonElement>('voice-replay');
  const status=el('voice-status'), phase=el('voice-phase'), dialogue=el('voice-dialogue'), mode=el('voice-mode');
  const language=el<HTMLSelectElement>('voice-language'), help=el<HTMLButtonElement>('language-help');
  const text=el<HTMLInputElement>('voice-text'), result=el('language-result');
  const speak=el<HTMLInputElement>('speak-replies');
  const session=new VoiceSession();
  let config:VoiceConfig|null=null, recording:Recording|null=null, controller:AbortController|null=null;
  let audio:HTMLAudioElement|null=null, audioUrl='', pendingPermission=false, token=0;
  let retryClip:Blob|null=null, lastText='', lastLanguage:Language|'auto'='auto', flags:string[]=[];
  const learning=setupLearning(()=>{
    if (mic.disabled) { learning.cancelSpeech(true); return; }
    mic.click();
  },()=>session.state==='IDLE' && !pendingPermission);
  const lang=()=>language.value as Language;
  function update(message:string) {
    const state=session.state;
    phase.textContent=state;
    status.textContent=message;
    mic.textContent=state==='LISTENING'?'Stop':state==='SPEAKING'?'Interrupt':'Speak';
    mic.setAttribute('aria-label',state==='LISTENING'?'Stop recording':state==='SPEAKING'?'Interrupt and speak':'Speak');
    mic.disabled=!config || (!config.configured && !config.mock_mode) || pendingPermission ||
      !['IDLE','LISTENING','SPEAKING'].includes(state);
    cancel.hidden=state==='IDLE' && !pendingPermission;
    cancel.textContent=state==='SPEAKING'?'Interrupt':'Cancel';
    retry.hidden=!retryClip || state!=='IDLE';
    replay.hidden=!audioUrl || state!=='IDLE';
  }
  function move(next:VoiceState,message:string) {
    if (!session.transition(next)) return false;
    update(message); return true;
  }
  function clearAudio() {
    if (audio) { audio.onended=null; audio.onerror=null; audio.pause(); audio=null; }
    if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl=''; }
  }
  function abort() {
    token++; recording?.cancel(); recording=null; controller?.abort(); controller=null;
    pendingPermission=false; retryClip=null; clearAudio(); learning.cancelSpeech(true);
    move('IDLE','Stopped. Press Speak when ready.');
  }
  cancel.addEventListener('click',abort);
  async function playAudio(url:string, current:number) {
    audio=new Audio(url);
    move('SPEAKING','Speaking. Press Interrupt to stop.');
    audio.onended=()=>{ if (current===token) { audio=null; move('IDLE','Ready.'); } };
    audio.onerror=()=>{ if (current===token) { audio=null; move('IDLE','Playback failed. You can replay the reply.'); } };
    try { await audio.play(); }
    catch { if (current===token) { audio=null; move('IDLE','Press Replay reply to play the audio.'); } }
  }
  replay.addEventListener('click',()=>{
    if (session.state==='IDLE' && audioUrl) { const current=++token; void playAudio(audioUrl,current); }
  });
  async function loadConfig() {
    try {
      config=await (await request('/voice/config')).json() as VoiceConfig;
      mode.textContent=config.mock_mode?'MOCK MODE':config.configured?'Live configured':'Key needed';
      update(config.mock_mode?'Mock responses are simulated.':config.configured?'Press Speak when ready.':'Voice requires a Sarvam key.');
    } catch { mode.textContent='Offline'; update('Voice service unavailable.'); }
  }
  void loadConfig();
  void request('/progress').then(r=>r.json()).then((save:Save|null)=>{
    if (save) flags=save.story_flags.filter(f=>f==='ordered_tea');
  }).catch(()=>{});

  async function respond(input:string,current:number,signal:AbortSignal) {
    lastText=input; help.hidden=false; result.textContent='';
    const storyReply=await story.handleCommand(input);
    if (current!==token) return;
    if (storyReply) {
      const translated=storyReply.translations?.[lang()];
      const line=translated || storyReply.message;
      move('RESPONDING','Responding…'); dialogue.textContent=line;
      if (speak.checked && storyReply.speak) {
        const response=await request('/voice/speak',json({text:line,
          character_id:'narrator',language:translated?lang():'en-IN'},signal));
        const blob=await response.blob();
        if (current!==token) return;
        clearAudio(); audioUrl=URL.createObjectURL(blob); await playAudio(audioUrl,current);
      } else move('IDLE','Ready.');
      return;
    }
    const context=game.context();
    const response=await request('/voice/respond',json({
      transcript:input,...context,language:lang(),story_state:{flags},turn_id:crypto.randomUUID(),story_mode:true
    },signal));
    const data=await response.json() as Dialogue;
    if (current!==token) return;
    move('RESPONDING','Responding…');
    if (data.source!=='mock') learning.onTurn(input,data.action,
      data.action==='identify'?game.nearestLandmark():data.target,data.learning);
    const feedback=data.source==='mock'?undefined:game.applyVoiceAction(data.action,data.target,lang());
    dialogue.textContent=feedback || data.dialogue;
    if (data.source!=='mock' && data.action==='complete' && data.story_flags.includes('ordered_tea')) {
      flags=['ordered_tea'];
      try { await request('/progress',{...json({schema_version:1,checkpoint:'market',story_flags:flags},signal),method:'PUT'}); }
      catch { dialogue.textContent+=' · Progress could not be saved.'; }
    }
    if (current!==token) return;
    if (speak.checked && data.source!=='mock' && ['reply','clarify','complete','talk','help','identify','ride','directions'].includes(data.action)) {
      update('Preparing spoken reply…');
      const speech=await request('/voice/speak',json({
        text:feedback || data.dialogue,character_id:game.context().character_id,language:lang()
      },signal));
      const blob=await speech.blob();
      if (current!==token) return;
      clearAudio(); audioUrl=URL.createObjectURL(blob);
      await playAudio(audioUrl,current);
    } else move('IDLE','Ready.');
  }
  async function processClip(clip:Blob,current:number) {
    if (current!==token) return;
    recording=null; retryClip=clip;
    controller=new AbortController();
    move('TRANSCRIBING','Transcribing speech…');
    try {
      const form=new FormData(); form.append('file',clip,'clip.wav');
      const response=await request('/voice/transcribe',{method:'POST',body:form,signal:controller.signal});
      const data=await response.json() as {transcript:string; language_code:Language|null; source:string};
      if (current!==token) return;
      dialogue.textContent=data.transcript;
      if (data.source==='mock') { retryClip=null; move('IDLE','Mock transcript only.'); return; }
      if (!data.transcript?.trim()) { move('IDLE','No speech recognized. Retry or record again.'); return; }
      retryClip=null; lastLanguage=data.language_code || 'auto';
      move('UNDERSTANDING','Understanding your command…');
      if (await learning.acceptSpeech(data.transcript)) {
        move('RESPONDING','Practice received.'); move('IDLE','Ready.'); return;
      }
      await respond(data.transcript,current,controller.signal);
    } catch (e) {
      if (current===token) move('IDLE',e instanceof Error?e.message:'Recognition failed. Try again.');
    }
  }
  retry.addEventListener('click',()=>{
    if (session.state==='IDLE' && retryClip) {
      const clip=retryClip; clearAudio(); void processClip(clip,++token);
    }
  });
  mic.addEventListener('click',async ()=>{
    story.stopAudio();
    if (session.state==='LISTENING') { recording?.stop(); update('Preparing recording…'); return; }
    if (session.state==='SPEAKING') abort();
    if (session.state!=='IDLE' || !config || pendingPermission) return;
    clearAudio(); learning.stopExample(); retryClip=null;
    dialogue.textContent='';
    const current=++token; pendingPermission=true; update('Requesting microphone permission…');
    try {
      const handle=await startRecording(config.max_clip_seconds,
        clip=>{ void processClip(clip,current); },
        message=>{ if (current===token) { recording=null; move('IDLE',message+' Press Speak to try again.'); learning.cancelSpeech(true); } });
      if (current!==token) { handle.cancel(); return; }
      pendingPermission=false; recording=handle;
      move('LISTENING','Listening. Speak now, or press Stop.');
    } catch (e) {
      if (current!==token) return;
      pendingPermission=false;
      learning.cancelSpeech(true);
      const denied=e instanceof DOMException && (e.name==='NotAllowedError' || e.name==='SecurityError');
      update(denied?'Microphone blocked. Allow it in browser site settings, then press Speak.':
        'Microphone unavailable. Check your device or use Type instead.');
    }
  });
  el<HTMLFormElement>('voice-form').addEventListener('submit',async e=>{
    e.preventDefault(); const input=text.value.trim();
    if (!input || session.state!=='IDLE' || pendingPermission) return;
    clearAudio(); retryClip=null; lastLanguage=lang();
    const current=++token; controller=new AbortController();
    move('UNDERSTANDING','Understanding your command…');
    try { await respond(input,current,controller.signal); text.value=''; }
    catch (err) { if (current===token) move('IDLE',err instanceof Error?err.message:'Request failed.'); }
  });
  help.addEventListener('click',async ()=>{
    if (!lastText || session.state!=='IDLE') return;
    const current=++token; controller=new AbortController();
    move('UNDERSTANDING','Preparing language help…');
    try {
      const response=await request('/language/assist',json({
        original_sentence:lastText,source_language:lastLanguage,target_language:lang(),explanation_language:lang()
      },controller.signal));
      const data=await response.json() as {sentence:string; explanation:string; source:string};
      if (current!==token) return;
      move('RESPONDING','Language help ready.');
      result.textContent=(data.source==='mock'?'[MOCK] ':'')+data.sentence+' — '+data.explanation;
      move('IDLE','Ready.');
    } catch (e) { if (current===token) move('IDLE',e instanceof Error?e.message:'Request failed.'); }
  });
  if (import.meta.env.DEV) el('usage-link').hidden=false;
  document.addEventListener('visibilitychange',()=>{ if (document.hidden && (session.state!=='IDLE' || pendingPermission)) abort(); });
  window.addEventListener('pagehide',abort);
}
