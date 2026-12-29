import './usage.css';

interface Row {
  requests:number; errors:number; audio_seconds:number; characters:number;
  input_tokens:number; output_tokens:number; estimated_cost_inr:number; unpriced_requests:number;
}
async function refresh() {
  const note=document.querySelector<HTMLElement>('#usage-note')!;
  const rows=document.querySelector<HTMLElement>('#usage-rows')!;
  const errors=document.querySelector<HTMLElement>('#usage-errors')!;
  note.textContent='Loading…';
  try {
    const response=await fetch('/api/usage',{signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error();
    const data=await response.json() as {mock_mode:boolean; estimate_note:string;
      models:Record<string,Row>; recent_errors:{time:number;model:string;error:string}[]};
    rows.replaceChildren(); errors.replaceChildren();
    const empty:Row={requests:0,errors:0,audio_seconds:0,characters:0,input_tokens:0,
      output_tokens:0,estimated_cost_inr:0,unpriced_requests:0};
    for (const model of ['saaras:v4','bulbul:v4-flash','mayura:v1','sarvam-105b']) {
      const row=data.models[model] || empty;
      const tr=document.createElement('tr');
      const values=[model,row.requests,row.errors,row.audio_seconds.toFixed(1),row.characters,
        row.input_tokens,row.output_tokens,row.estimated_cost_inr.toFixed(4)+(row.unpriced_requests?' + unknown':'')];
      for (const value of values) {
        const td=document.createElement('td'); td.textContent=String(value); tr.append(td);
      }
      rows.append(tr);
    }
    for (const entry of data.recent_errors) {
      const li=document.createElement('li');
      li.textContent=new Date(entry.time*1000).toLocaleString()+' · '+entry.model+' · '+entry.error;
      errors.append(li);
    }
    note.textContent=(data.mock_mode?'MOCK MODE · No Sarvam calls. ':'')+data.estimate_note+
      (Object.keys(data.models).length?'':' No provider requests recorded.');
  } catch { note.textContent='Usage dashboard unavailable. Check the backend and dashboard setting.'; }
}
document.querySelector('#refresh')!.addEventListener('click',()=>{ void refresh(); });
void refresh();
