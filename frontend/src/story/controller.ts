import type { createGame } from '../game/createGame';
import type { Point } from '../game/navigation';
import type { StoryScene } from './sets';

type Game=ReturnType<typeof createGame>;
type Kind='interact'|'speak'|'ride'|'ride_arrival'|'dog'|'visit'|'cinematic'|'listen';
interface Objective {
  id:string; scene:StoryScene; kind:Kind; at:[number,number]; title:string; prompt:string;
  line:string; destination?:string; translations?:Record<string,string>;
}
interface State {
  chapter:number; title:string; step_index:number; revision:number; finished:boolean;
  completed_chapters:string[]; objective:Objective|null;
}
interface Result {
  advanced:boolean; message:string; state:State; completed_chapter?:string;
  translations?:Record<string,string>;
}
type Action='interact'|'speak'|'ride'|'dog'|'visit'|'cinematic_finished'|'ride_arrived'|'listen';

async function request<T>(path:string,body?:unknown):Promise<T> {
  const response=await fetch('/api/story'+path,body===undefined ? {signal:AbortSignal.timeout(15000)} : {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
    signal:AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('Story service unavailable.');
  return response.json() as Promise<T>;
}

export function setupStory(game:Game) {
  const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
  const panel=el('story-panel'), action=el<HTMLButtonElement>('story-action');
  const guide=el<HTMLButtonElement>('story-guide'), listen=el<HTMLButtonElement>('story-listen');
  const status=el('story-status'), line=el('story-line'), cinematic=el('story-cinematic');
  const ending=el('story-ending'), begin=el<HTMLButtonElement>('begin');
  let state:State|null=null, busy=false, playing=false, readRadio=false;
  let timer:number|undefined, lastLine='', lastTranslations:Record<string,string>={};
  let lastSpeaker='Narrator';
  const speakers:Record<string,string>={mother:'Amma',shop:'Shopkeeper',friends:'New friends',
    join:'New friends',auto:'Auto driver',arrival:'Auto driver',market:'Market guide',
    station:'Station guide',teacher:'Teacher',explain:'Teacher',fisher:'Fisher',
    coast:'Fisher',warning:'Coastal guide',help:'Kavin',instructions:'Rescue radio',
    location:'Rescue radio',happened:'Rescue radio'};
  let audio:HTMLAudioElement|null=null, audioUrl='', audioRun=0;
  function stopAudio() {
    audioRun++;
    if (audio) { audio.onended=null; audio.pause(); audio=null; }
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl='';
  }
  function distance(p:Point) {
    const [x,z]=game.storyPosition().position;
    return Math.hypot(x-p[0],z-p[1]);
  }
  function render() {
    if (!state) return;
    const o=state.objective;
    panel.hidden=!playing || state.finished;
    cinematic.hidden=!playing || o?.kind!=='cinematic';
    ending.hidden=!playing || !state.finished;
    if (playing) el('voice-panel').hidden=state.finished || o?.kind==='cinematic';
    if (playing) {
      el('hud').hidden=state.finished || o?.kind==='cinematic';
      el('help').hidden=state.finished || o?.kind==='cinematic';
    }
    el('story-chapter').textContent='CHAPTER '+String(state.chapter).padStart(2,'0')+' / 08 · '+state.title;
    el('story-title').textContent=o?.title || 'The adventure continues';
    el('story-prompt').textContent=o?.prompt || '';
    line.textContent=readRadio && o?.kind==='listen' ? 'Radio · '+o.line : lastLine;
    const speaker=readRadio && o?.kind==='listen' ? 'Rescue radio' : lastSpeaker;
    el('story-bubble').hidden=!line.textContent;
    el('story-speaker').textContent=speaker;
    el('story-bubble').dataset.speaker=speaker;
    guide.hidden=!o || ['cinematic','listen'].includes(o.kind);
    action.hidden=!o || ['visit','cinematic'].includes(o.kind);
    listen.hidden=!o && !lastLine;
    action.textContent=o?.kind==='speak'?'Speak answer':o?.kind==='ride'||o?.kind==='ride_arrival'?'Ride':
      o?.kind==='dog'?'Call Bruno':o?.kind==='listen'?(readRadio?'Acknowledge':'Listen to instructions'):'Interact';
    if (o?.kind==='ride_arrival' && game.isDriving()) {
      action.hidden=true; guide.hidden=true;
    }
    action.disabled=guide.disabled=busy;
  }
  function apply(next:State) {
    const previous=state?.revision;
    state=next;
    if (previous!==next.revision) readRadio=false;
    const o=next.objective;
    if (playing) game.setStoryScene(o?.scene || 'ship',o?.at || null,next.finished?99:next.step_index,next.finished);
    if (timer!==undefined) { clearTimeout(timer); timer=undefined; }
    if (playing && o?.kind==='cinematic') timer=window.setTimeout(()=>{ void advance('cinematic_finished'); },8000);
    render();
  }
  async function load() {
    begin.disabled=true; el('story-retry').hidden=true;
    try {
      const loaded=await request<State>('');
      if (loaded.chapter===1 && loaded.step_index===0) lastLine='Kavin wakes up at home. Amma calls from the kitchen.';
      apply(loaded); begin.disabled=false; status.textContent='';
    }
    catch { panel.hidden=false; status.textContent='Story unavailable. Check the backend and retry.'; el('story-retry').hidden=false; }
  }
  async function advance(kind:Action,transcript=''):Promise<Result|null> {
    if (!state || busy) return null;
    busy=true; render();
    try {
      const result=await request<Result>('/advance',{revision:state.revision,action:kind,transcript,...game.storyPosition()});
      if (result.advanced) {
        lastSpeaker=speakers[state.objective?.id || ''] || 'Narrator';
        lastLine=result.message; lastTranslations=result.translations || {};
        status.textContent=result.completed_chapter?'Chapter completed. Progress saved.':'Progress saved.';
        apply(result.state);
      } else {
        status.textContent=result.message;
        if (result.state.revision!==state.revision) apply(result.state);
      }
      return result;
    } catch { status.textContent='Could not save. Try again.'; return null; }
    finally { busy=false; render(); }
  }
  async function play(text:string,translations:Record<string,string>={}) {
    stopAudio(); const current=audioRun;
    const language=el<HTMLSelectElement>('voice-language').value;
    const translated=translations[language];
    const lang=translated?language:'en-IN';
    status.textContent='Preparing story audio…';
    try {
      const response=await fetch('/api/voice/speak',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text:translated || text,character_id:'narrator',language:lang}),
        signal:AbortSignal.timeout(30000)});
      if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) throw new Error();
      const blob=await response.blob();
      if (current!==audioRun) return;
      audioUrl=URL.createObjectURL(blob); audio=new Audio(audioUrl);
      audio.onended=()=>{ status.textContent='Story audio finished.'; stopAudio(); };
      await audio.play(); status.textContent='Playing story audio.';
    } catch { if (current===audioRun) status.textContent='Audio unavailable. Read the story text above.'; }
  }
  function guideObjective() {
    const o=state?.objective; if (!o) return;
    const point=(o.kind==='ride' || o.kind==='ride_arrival') ? game.autoPickup() : o.at;
    status.textContent=game.guideTo(point)?'Walking to the marker.':'That route is unavailable.';
  }
  async function perform() {
    const o=state?.objective; if (!o || busy) return;
    if (o.kind==='listen') {
      if (!readRadio) {
        readRadio=true; render(); void play(o.line,o.translations);
        return;
      }
      stopAudio(); await advance('listen'); return;
    }
    if (o.kind==='ride_arrival') {
      if (!game.isDriving()) {
        if (distance(game.autoPickup())>1.65) { guideObjective(); return; }
        game.applyVoiceAction('ride',o.destination); status.textContent='Taking the auto to the market.';
      }
      return;
    }
    if (distance(o.at)>1.65) { guideObjective(); return; }
    if (o.kind==='speak') {
      status.textContent='Press Speak or use Type instead to answer.';
      el<HTMLButtonElement>('mic').click(); return;
    }
    if (o.kind==='ride') {
      const result=await advance('ride');
      if (result?.advanced) game.applyVoiceAction('ride',o.destination);
    } else if (o.kind==='dog') {
      game.applyVoiceAction('dog_follow');
      await advance('dog');
    } else if (o.kind==='interact') await advance('interact');
  }
  guide.addEventListener('click',guideObjective);
  action.addEventListener('click',()=>{ void perform(); });
  listen.addEventListener('click',()=>{
    const o=state?.objective;
    if (o?.kind==='listen') void play(o.line,o.translations);
    else if (lastLine) void play(lastLine,lastTranslations);
    else if (o) void play(o.line,o.translations);
  });
  el('story-skip').addEventListener('click',()=>{ stopAudio(); void advance('cinematic_finished'); });
  el('story-retry').addEventListener('click',()=>{ void load(); });
  begin.addEventListener('click',()=>{
    playing=true;
    if (state?.objective?.kind==='cinematic') game.restartCinematic();
    if (state) apply(state); else render();
  });
  window.setInterval(()=>{
    const o=state?.objective;
    if (!playing || !o || busy) return;
    if (o.kind==='ride_arrival') {
      if (o.destination && game.rideArrived(o.destination)) void advance('ride_arrived');
      render();
    }
    if (o.kind==='visit' && distance(o.at)<=1.65) {
      const {position:p,dog_position:d}=game.storyPosition();
      if (Math.hypot(p[0]-d[0],p[1]-d[1])<=2.5) void advance('visit');
      else status.textContent='Call Bruno close before continuing.';
    }
  },500);
  void load();
  return {
    stopAudio,
    async handleCommand(input:string):Promise<{message:string;speak:boolean;translations?:Record<string,string>}|null> {
      const o=state?.objective;
      if (!playing || !o || busy) return null;
      const text=input.toLowerCase();
      if (/guide me|show me where|where next|take me to the objective|मदत मार्ग|रास्ता दिखाओ|வழி காட்டு/.test(text)) {
        guideObjective(); return {message:'Follow the marked objective.',speak:false};
      }
      const near=distance(o.at)<=1.65;
      let kind:Action|null=null;
      if (o.kind==='speak' && near && !/^(stop|halt|bruno|go to|walk to)\b/.test(text)) kind='speak';
      if (o.kind==='interact' && /\b(interact|talk|speak|listen|greet|pick up|collect|meet)\b|बात करो|सुनो|பேசு|ऐका/.test(text)) {
        if (!near) { guideObjective(); return {message:'Walk to the marker, then interact.',speak:false}; }
        kind='interact';
      }
      if ((o.kind==='ride'||o.kind==='ride_arrival') && /\b(auto|rickshaw)\b|ऑटो|ஆட்டோ|रिक्षा/.test(text)) {
        await perform(); return {message:'Taking the auto to the market.',speak:false};
      }
      if (o.kind==='dog' && /bruno|ब्रूनो|ப்ரூனோ/.test(text) && /come|follow|आओ|चलो|வா/.test(text)) {
        if (!near) { guideObjective(); return {message:'Go to the marker first.',speak:false}; }
        kind='dog';
      }
      if (o.kind==='listen' && /acknowledge|understood|समझ गया|புரிந்தது/.test(text) && readRadio) kind='listen';
      if (o.kind==='listen' && /listen|play|सुनो|கேட்க/.test(text)) {
        await perform(); return {message:o.line,speak:false};
      }
      if (kind) {
        const result=await advance(kind,input);
        if (result?.advanced && kind==='dog') game.applyVoiceAction('dog_follow');
        return {message:result?.message || 'Try again.',speak:!!result?.advanced,
          translations:result?.translations};
      }
      if (!['town'].includes(o.scene) && !/\b(stop|bruno|wait)\b|रुको|நில்/.test(text)) {
        return {message:'Follow the current story objective. Say “guide me” for directions.',speak:false};
      }
      return null;
    }
  };
}
export type StoryController=ReturnType<typeof setupStory>;
