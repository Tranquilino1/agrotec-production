'use client';
import React,{useRef,useState} from 'react';
export default function LiveVoice({context}:{context:string}){
 const [state,setState]=useState(''); const ws=useRef<WebSocket|null>(null); const stream=useRef<MediaStream|null>(null); const ctx=useRef<AudioContext|null>(null); const playAt=useRef(0); const sources=useRef<AudioBufferSourceNode[]>([]);
 const stop=()=>{ws.current?.close();stream.current?.getTracks().forEach(t=>t.stop());sources.current.forEach(s=>{try{s.stop()}catch{}});setState('');};
 const fallback=()=>{const u=new SpeechSynthesisUtterance(context);u.lang='es-ES';u.rate=.95;speechSynthesis.cancel();speechSynthesis.speak(u);setState('Voz local de respaldo');};
 const start=async()=>{ if(ws.current){stop();return;} setState('Conectando voz real…');
  try{
   const r=await fetch('/api/voice-live/token',{method:'POST'}); if(!r.ok) throw new Error('token'); const {token,model}=await r.json();
   stream.current=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
   ctx.current=new AudioContext(); playAt.current=ctx.current.currentTime;
   const socket=new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`); ws.current=socket;
   socket.onopen=()=>{socket.send(JSON.stringify({setup:{model:`models/${model}`,generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:'Charon'}}}},systemInstruction:{parts:[{text:`Eres el asistente agrícola de Agrotec para Guinea Ecuatorial. Habla español natural, frases cortas, con pausas. Explica este diagnóstico y responde preguntas sin inventar dosis peligrosas. Contexto: ${context.slice(0,3000)}`}]},inputAudioTranscription:{},outputAudioTranscription:{}}}));
    setTimeout(()=>socket.send(JSON.stringify({clientContent:{turns:[{role:'user',parts:[{text:'Salúdame y resume el diagnóstico en voz alta.'}]}],turnComplete:true}})),400);
    const src=ctx.current!.createMediaStreamSource(stream.current!); const proc=ctx.current!.createScriptProcessor(4096,1,1); src.connect(proc); proc.connect(ctx.current!.destination);
    proc.onaudioprocess=e=>{if(socket.readyState!==1)return; const input=e.inputBuffer.getChannelData(0); const ratio=ctx.current!.sampleRate/16000; const out=new Int16Array(Math.floor(input.length/ratio)); let peak=0; for(let i=0;i<out.length;i++){const v=input[Math.floor(i*ratio)];peak=Math.max(peak,Math.abs(v));out[i]=Math.max(-32768,Math.min(32767,v*32768));} if(peak>.08){sources.current.forEach(s=>{try{s.stop()}catch{}});sources.current=[];playAt.current=ctx.current!.currentTime;} let bin=''; const bytes=new Uint8Array(out.buffer); bytes.forEach(b=>bin+=String.fromCharCode(b)); socket.send(JSON.stringify({realtimeInput:{audio:{data:btoa(bin),mimeType:'audio/pcm;rate=16000'}}}));};
    setState('● En vivo: habla o interrumpe cuando quieras');};
   socket.onmessage=async ev=>{const msg=JSON.parse(await (ev.data instanceof Blob?ev.data.text():ev.data)); const parts=msg.serverContent?.modelTurn?.parts||[]; for(const p of parts){if(p.inlineData?.data){const raw=atob(p.inlineData.data);const buf=new Int16Array(raw.length/2);for(let i=0;i<buf.length;i++)buf[i]=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);const ab=ctx.current!.createBuffer(1,buf.length,24000);ab.getChannelData(0).set(Array.from(buf,v=>v/32768));const s=ctx.current!.createBufferSource();s.buffer=ab;s.connect(ctx.current!.destination);playAt.current=Math.max(playAt.current,ctx.current!.currentTime);s.start(playAt.current);playAt.current+=ab.duration;sources.current.push(s);}}};
   socket.onerror=()=>{stop();fallback();};
  }catch{fallback();}
 };
 return <div className="space-y-1"><button onClick={start} className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white">🎙️ {state?'Detener voz':'Escuchar diagnóstico · Conversación en vivo'}</button>{state&&<p className="text-center text-[11px] text-emerald-300">{state}</p>}</div>;
}
