import type { VoiceAction } from './types';

interface Phrase {
  id:string; category:string; natural:string; meaning_ta:string; meaning_en:string;
  explanation_ta:string; word_hi:string; word_ta:string; word_mr:string;
}
interface Moment {
  phrase_id:string; original:string; understood:string; natural:string; explanation_ta:string;
}
type GeneratedLearning = Pick<Moment,'understood'|'natural'|'explanation_ta'>;
interface Stats {
  conversations_completed:number; new_words_encountered:string[]; practice_attempts:number;
  communicated_intentions:number; chapters_completed:string[]; difficulty:'guided'|'steady'|'independent';
}
async function api<T>(path:string,body?:unknown):Promise<T> {
  const response=await fetch('/api'+path,body===undefined ? {signal:AbortSignal.timeout(30000)} : {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
    signal:AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error('Learning service unavailable. Try again.');
  return response.json() as Promise<T>;
}

export function setupLearning(startMic:()=>void, isIdle:()=>boolean) {
  const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
  const dialog=el<HTMLDialogElement>('learning-dialog'), select=el<HTMLSelectElement>('learning-phrase');
  const feedback=el('learning-feedback'), momentSection=el('moment-content'), momentButton=el<HTMLButtonElement>('learning-moment');
  const answers=el('listening-answers'), stop=el<HTMLButtonElement>('example-stop');
  let phrases:Phrase[]=[], selected='station', pending:{id:string; natural?:string}|null=null;
  let turn:{original:string; action:VoiceAction; target:string|null; learning?:GeneratedLearning|null}|null=null;
  let currentMoment:Moment|null=null, audio:HTMLAudioElement|null=null, url='', audioPhrase='';
  function stopAudio() {
    if (audio) { audio.onended=null; audio.pause(); audio=null; }
    if (url) URL.revokeObjectURL(url);
    url=audioPhrase=''; stop.hidden=true;
  }
  function show() { if (!dialog.open) dialog.showModal(); }
  function current() { return phrases.find(p=>p.id===selected); }
  function render() {
    const p=current();
    if (!p) return;
    el('phrase-natural').textContent=p.natural;
    el('phrase-explanation').textContent=p.explanation_ta;
    el('phrase-word').textContent=p.word_hi ? p.word_hi+' · '+p.word_ta+' · '+p.word_mr : '';
    el('learn-word').hidden=!p.word_hi;
    answers.hidden=true; answers.replaceChildren(); stopAudio();
  }
  async function stats() {
    const s=await api<Stats>('/learning/progress');
    el('learning-stats').textContent='Conversations '+s.conversations_completed+' · Intentions '+s.communicated_intentions+
      ' · Practice '+s.practice_attempts+' · Words '+s.new_words_encountered.length+
      ' · Chapters '+s.chapters_completed.length+' · Practice level '+s.difficulty+
      (s.new_words_encountered.length?' · '+s.new_words_encountered.join(', '):'');
    return s;
  }
  async function load() {
    try {
      if (!phrases.length) {
        phrases=await api<Phrase[]>('/learning/library');
        select.replaceChildren();
        for (const p of phrases) {
          const option=document.createElement('option'); option.value=p.id;
          option.textContent=p.category+' · '+p.meaning_en; select.append(option);
        }
      }
      const s=await stats();
      if (!current()) selected='station';
      select.value=selected; render();
      // Offer a starting situation suited to recent practice without restricting choices.
      const suggested=s.difficulty==='guided'?'station':s.difficulty==='steady'?'identify':'story';
      el('learning-title').textContent='Hindi practice · '+s.difficulty;
      select.title='Suggested situation: '+(phrases.find(p=>p.id===suggested)?.meaning_en || suggested);
      return suggested;
    } catch (e) { feedback.textContent=e instanceof Error?e.message:'Unable to load practice.'; return 'station'; }
  }
  async function openLibrary() {
    if (!isIdle()) return;
    currentMoment=null; momentSection.hidden=true; feedback.textContent=''; show();
    const suggested=await load();
    if (phrases.some(p=>p.id===suggested)) { selected=suggested; select.value=selected; render(); }
  }
  async function openMoment() {
    if (!turn || !isIdle()) return;
    feedback.textContent=''; show(); momentSection.hidden=true;
    el('moment-translate').hidden=true; el('translated-example').textContent='';
    try {
      const m:Moment|null=turn.learning ? {phrase_id:'custom',original:turn.original,...turn.learning} :
        await api<Moment|null>('/learning/moment',turn);
      if (!m) {
        feedback.textContent='No local example for this turn. You can request a translation.';
        el('moment-translate').hidden=false;
      }
      else {
        currentMoment=m;
        el('moment-original').textContent=m.original; el('moment-understood').textContent=m.understood;
        el('moment-natural').textContent=m.natural; el('moment-tamil').textContent=m.explanation_ta;
        momentSection.hidden=false;
      }
      await load();
    } catch (e) { feedback.textContent=e instanceof Error?e.message:'Unable to load example.'; }
  }
  async function example(id:string, natural:string) {
    if (url && audioPhrase===id) {
      audio?.pause(); audio=new Audio(url); stop.hidden=false;
      audio.onended=()=>{ stop.hidden=true; feedback.textContent='Example finished.'; };
      try { await audio.play(); feedback.textContent='Listening to example.'; }
      catch { feedback.textContent='Playback unavailable.'; stop.hidden=true; }
      return;
    }
    stopAudio(); feedback.textContent='Preparing audio…';
    try {
      const response=await fetch('/api/voice/speak',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text:natural,character_id:'narrator',language:'hi-IN'}),signal:AbortSignal.timeout(30000)});
      if (!response.ok) throw new Error('Audio unavailable. Try again later.');
      if (!response.headers.get('content-type')?.startsWith('audio/')) throw new Error('Mock mode has no generated audio.');
      const blob=await response.blob();
      if (!dialog.open) return;
      url=URL.createObjectURL(blob); audioPhrase=id;
      audio=new Audio(url); stop.hidden=false;
      audio.onended=()=>{ stop.hidden=true; feedback.textContent='Example finished.'; };
      await audio.play(); feedback.textContent='Listening to example.';
    } catch (e) { feedback.textContent=e instanceof Error?e.message:'Playback unavailable.'; }
  }
  async function practice(id:string, transcript:string, mode:'speech'|'sentence'|'listening', answer_id?:string, expected_sentence?:string) {
    try {
      const r=await api<{matched:boolean;feedback_ta:string}>('/learning/practice',{
        event_id:crypto.randomUUID(),phrase_id:id,transcript,mode,answer_id,expected_sentence
      });
      feedback.textContent=r.feedback_ta;
      await stats();
    } catch (e) { feedback.textContent=e instanceof Error?e.message:'Practice could not be saved.'; }
  }
  function startPractice(id:string,natural?:string) {
    if (!isIdle()) return;
    stopAudio(); pending={id,natural}; dialog.close(); startMic();
  }
  el('learning-open').addEventListener('click',()=>{ void openLibrary(); });
  momentButton.addEventListener('click',()=>{ void openMoment(); });
  el('learning-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',stopAudio);
  stop.addEventListener('click',stopAudio);
  select.addEventListener('change',()=>{ selected=select.value; render(); feedback.textContent=''; });
  el('learn-word').addEventListener('click',async ()=>{
    const p=current(); if (!p?.word_hi) return;
    try { await api('/learning/encounter',{phrase_id:p.id}); feedback.textContent=p.word_hi+' · '+p.word_ta; await stats(); }
    catch { feedback.textContent='Could not save this word.'; }
  });
  el('phrase-audio').addEventListener('click',()=>{ const p=current(); if (p) void example(p.id,p.natural); });
  el('moment-audio').addEventListener('click',()=>{ if (currentMoment) void example(currentMoment.natural,currentMoment.natural); });
  el('phrase-speak').addEventListener('click',()=>startPractice(selected));
  el('moment-practice').addEventListener('click',()=>{ if (currentMoment) startPractice(currentMoment.phrase_id,currentMoment.natural); });
  el('moment-translate').addEventListener('click',async ()=>{
    if (!turn) return;
    try {
      const r=await api<{sentence:string; explanation:string; source:string}>('/language/assist',{
        original_sentence:turn.original,source_language:'auto',target_language:'hi-IN',explanation_language:'ta-IN'
      });
      el('translated-example').textContent=r.sentence+' · '+r.explanation;
      feedback.textContent=r.source==='mock'?'Mock translation.':'Translation ready.';
    } catch { feedback.textContent='Translation unavailable. Try again later.'; }
  });
  el<HTMLFormElement>('sentence-practice').addEventListener('submit',e=>{
    e.preventDefault(); const input=el<HTMLInputElement>('practice-text');
    if (input.value.trim()) { void practice(selected,input.value,'sentence'); input.value=''; }
  });
  el('listening-start').addEventListener('click',()=>{
    const p=current(); if (!p) return;
    answers.replaceChildren(); answers.hidden=false;
    const prompt=document.createElement('p'); prompt.textContent='Listen to the example, then choose its meaning.'; answers.append(prompt);
    const options=[p,...phrases.filter(x=>x.id!==p.id && x.meaning_ta && x.meaning_ta!==p.meaning_ta).slice(0,2)];
    // Rotate the correct answer across questions.
    const offset=Number(crypto.getRandomValues(new Uint32Array(1))[0]%options.length);
    for (const option of [...options.slice(offset),...options.slice(0,offset)]) {
      const b=document.createElement('button'); b.textContent=option.meaning_ta;
      b.addEventListener('click',()=>{ void practice(p.id,'','listening',option.id); answers.hidden=true; });
      answers.append(b);
    }
    void example(p.id,p.natural);
  });
  return {
    onTurn(original:string,action:VoiceAction,target?:string|null,learning?:GeneratedLearning|null) {
      turn={original,action,target:target || null,learning}; momentButton.hidden=false;
    },
    stopExample:stopAudio,
    cancelSpeech(reopen=false) {
      if (!pending) return;
      pending=null;
      if (reopen) { show(); feedback.textContent='Recording stopped. Try again when ready.'; }
    },
    async acceptSpeech(transcript:string) {
      if (!pending) return false;
      const {id,natural}=pending; pending=null;
      show(); await load();
      if (id!=='custom') { selected=id; select.value=id; render(); }
      await practice(id,transcript,'speech',undefined,natural);
      return true;
    }
  };
}
