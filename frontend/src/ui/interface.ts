export function setupInterface() {
  const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
  const quest=el('story-panel'), questToggle=el<HTMLButtonElement>('quest-toggle');
  const questContent=el('quest-content'), progress=el<HTMLProgressElement>('quest-progress');
  const chapter=el('story-chapter'), bubble=el('story-bubble'), line=el('story-line');
  const voice=el('voice-panel'), options=el('voice-options'), expand=el<HTMLButtonElement>('voice-expand');
  const settings=el<HTMLButtonElement>('open-settings'), language=el<HTMLSelectElement>('voice-language');
  const phase=el('voice-phase'), status=el('voice-status');
  const reply=el('voice-reply'), dialogue=el('voice-dialogue');
  let lastLine='';
  function setQuest(open:boolean) {
    if (open && compact.matches && !options.hidden) setVoice(false);
    questContent.hidden=!open;
    quest.dataset.collapsed=String(!open);
    questToggle.setAttribute('aria-expanded',String(open));
    questToggle.setAttribute('aria-label',open?'Collapse quest':'Expand quest');
    questToggle.title=open?'Collapse quest':'Expand quest';
  }
  function setVoice(open:boolean, focus=false) {
    if (open && compact.matches) setQuest(false);
    options.hidden=!open;
    expand.setAttribute('aria-expanded',String(open));
    expand.setAttribute('aria-label',open?'Collapse voice options':'Expand voice options');
    expand.title=open?'Collapse voice options':'Expand voice options';
    voice.dataset.expanded=String(open);
    if (open && focus) language.focus();
  }
  questToggle.addEventListener('click',()=>setQuest(questContent.hidden));
  expand.addEventListener('click',()=>setVoice(options.hidden));
  settings.addEventListener('click',()=>setVoice(true,true));
  el('dialogue-next').addEventListener('click',()=>{
    bubble.dataset.dismissed='true';
    questToggle.focus();
  });
  function updateChapter() {
    const match=chapter.textContent?.match(/CHAPTER\s+(\d+)/);
    if (match) progress.value=Number(match[1]);
  }
  function updateLine() {
    const text=line.textContent || '';
    if (text===lastLine) return;
    lastLine=text; delete bubble.dataset.dismissed;
    line.classList.remove('reveal');
    if (text) { void line.offsetWidth; line.classList.add('reveal'); }
  }
  function updateVoice() {
    const state=phase.textContent?.trim() || 'IDLE';
    const labels:Record<string,string>={IDLE:'Idle',LISTENING:'Listening',TRANSCRIBING:'Processing',
      UNDERSTANDING:'Processing',RESPONDING:'Processing',SPEAKING:'Speaking'};
    voice.dataset.phase=state.toLowerCase();
    const error=state==='IDLE' && /blocked|failed|unavailable|invalid|limit|requires|not configured/i.test(status.textContent || '');
    const label=error?'Error':labels[state] || state;
    el('dock-state').textContent=el('voice-mode').textContent?.includes('MOCK')?'Mock · '+label:label;
    voice.dataset.error=String(error);
    if (error && options.hidden && !voice.hidden) setVoice(true);
  }
  function updateLanguage() {
    el('dock-language').textContent='· '+language.selectedOptions[0].textContent;
  }
  new MutationObserver(updateChapter).observe(chapter,{childList:true,subtree:true,characterData:true});
  new MutationObserver(updateLine).observe(line,{childList:true,subtree:true,characterData:true});
  const voiceObserver=new MutationObserver(updateVoice);
  voiceObserver.observe(phase,{childList:true,subtree:true,characterData:true});
  voiceObserver.observe(status,{childList:true,subtree:true,characterData:true});
  voiceObserver.observe(el('voice-mode'),{childList:true,subtree:true,characterData:true});
  language.addEventListener('change',updateLanguage);
  const updateReply=()=>{ reply.hidden=!dialogue.textContent?.trim(); };
  new MutationObserver(updateReply).observe(dialogue,{childList:true,subtree:true,characterData:true});
  el('voice-dismiss').addEventListener('click',()=>{ dialogue.textContent=''; expand.focus(); });
  document.addEventListener('keydown',event=>{
    if (event.key!=='Escape' || document.querySelector('dialog[open]')) return;
    if (!voice.hidden && !options.hidden) { setVoice(false); expand.focus(); }
    else if (!quest.hidden && !questContent.hidden) { setQuest(false); questToggle.focus(); }
  });
  const compact=matchMedia('(max-width: 600px)');
  compact.addEventListener('change',event=>{
    if (event.matches) { setQuest(false); setVoice(false); }
  });
  setQuest(!compact.matches);
  setVoice(false);
  updateChapter(); updateLine(); updateVoice(); updateLanguage();
}
