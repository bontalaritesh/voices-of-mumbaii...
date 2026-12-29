export interface Recording {
  stop(): void;
  cancel(): void;
}

function wavFromBuffer(buffer: AudioBuffer): Blob {
  const samples=buffer.getChannelData(0);
  const bytes=new ArrayBuffer(44+samples.length*2);
  const view=new DataView(bytes);
  const str=(offset: number, text: string) => {
    for (let i=0;i<text.length;i++) view.setUint8(offset+i,text.charCodeAt(i));
  };
  str(0,'RIFF'); view.setUint32(4,36+samples.length*2,true); str(8,'WAVE');
  str(12,'fmt '); view.setUint32(16,16,true); view.setUint16(20,1,true);
  view.setUint16(22,1,true); view.setUint32(24,16000,true);
  view.setUint32(28,32000,true); view.setUint16(32,2,true); view.setUint16(34,16,true);
  str(36,'data'); view.setUint32(40,samples.length*2,true);
  samples.forEach((v,i) => view.setInt16(44+i*2,Math.max(-1,Math.min(1,v))*(v<0?32768:32767),true));
  return new Blob([bytes],{type:'audio/wav'});
}

export async function startRecording(
  maxSeconds: number,
  onClip: (clip: Blob) => void,
  onError: (message: string) => void
): Promise<Recording> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder==='undefined')
    throw new Error('Microphone recording is unavailable in this browser.');
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
  let context: AudioContext | undefined;
  try {
    context=new AudioContext();
    await context.resume();
    const analyser=context.createAnalyser();
    analyser.fftSize=1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
    const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
    const chunks: Blob[]=[];
    const samples=new Float32Array(analyser.fftSize);
    const started=performance.now();
    let firstVoice=-1, lastVoice=-1, discarded=false, frame=0;
    let timer: number;
    const stop=() => {
      if (recorder.state==='recording') recorder.stop();
      cancelAnimationFrame(frame); clearTimeout(timer);
      stream.getTracks().forEach(t=>t.stop());
    };
    recorder.ondataavailable=e => { if (e.data.size) chunks.push(e.data); };
    recorder.onerror=() => { discarded=true; stop(); onError('Recording failed. Please try again.'); };
    recorder.onstop=async () => {
      try {
        if (discarded) return;
        if (firstVoice<0 || lastVoice-firstVoice<200) {
          onError('No clear speech detected. Nothing was uploaded.'); return;
        }
        const blob=new Blob(chunks,{type:recorder.mimeType});
        const decoded=await context!.decodeAudioData(await blob.arrayBuffer());
        const start=Math.max(0,(firstVoice-250)/1000);
        const end=Math.min(decoded.duration,(lastVoice+250)/1000,maxSeconds-.01);
        if (end-start<.2) { onError('Speech clip was too short.'); return; }
        const length=Math.ceil((end-start)*16000);
        const offline=new OfflineAudioContext(1,length,16000);
        const source=offline.createBufferSource();
        source.buffer=decoded; source.connect(offline.destination);
        source.start(0,start,end-start);
        onClip(wavFromBuffer(await offline.startRendering()));
      } catch { onError('Could not prepare this recording. Please try again.'); }
      finally { await context?.close().catch(()=>{}); }
    };
    function monitor() {
      if (recorder.state!=='recording') return;
      analyser.getFloatTimeDomainData(samples);
      let energy=0;
      for (const sample of samples) energy+=sample*sample;
      const time=performance.now()-started;
      if (Math.sqrt(energy/samples.length)>.018) {
        if (firstVoice<0) firstVoice=time;
        lastVoice=time;
      }
      if ((firstVoice>=0 && time-lastVoice>850) || (firstVoice<0 && time>3000)) { stop(); return; }
      frame=requestAnimationFrame(monitor);
    }
    recorder.start();
    timer=window.setTimeout(stop,maxSeconds*1000);
    frame=requestAnimationFrame(monitor);
    return {stop,cancel() { discarded=true; stop(); }};
  } catch (error) {
    stream.getTracks().forEach(t=>t.stop());
    await context?.close().catch(()=>{});
    throw error;
  }
}
