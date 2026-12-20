'use client';
import React,{useRef,useState} from 'react';
import { AudioLines, Square } from 'lucide-react';
/**
 * Diagnosis voice: Gemini Live by default (fluid, human-like streaming audio).
 * Listening does NOT require microphone permission. Basic browser TTS is only
 * a fallback if Live cannot deliver audio.
 */
export default function LiveVoice({context}:{context:string}){
 const [state,setState]=useState(''); const ws=useRef<WebSocket|null>(null); const ctx=useRef<AudioContext|null>(null); const playAt=useRef(0); const sources=useRef<AudioBufferSourceNode[]>([]); const gotAudio=useRef(false); const watchdog=useRef<any>(null);
 const stop=()=>{if(watchdog.current)clearTimeout(watchdog.current);ws.current?.close();ws.current=null;sources.current.forEach(s=>{try{s.stop()}catch{}});sources.current=[];setState('');};
 const fallback=()=>{const u=new SpeechSynthesisUtterance(context);u.lang='es-ES';u.rate=.95;speechSynthesis.cancel();speechSynthesis.speak(u);setState('Voz local de respaldo (sin conexión con Gemini Live)');};
 const start=async()=>{ if(ws.current){stop();return;} gotAudio.current=false; setState('Conectando voz Gemini Live…');
  try{
   const r=await fetch('/api/voice-live/token',{method:'POST'}); if(!r.ok) throw new Error('token'); const {token,model}=await r.json();
   ctx.current=new AudioContext(); await ctx.current.resume(); playAt.current=ctx.current.currentTime;
   const socket=new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`); ws.current=socket;
   watchdog.current=setTimeout(()=>{if(!gotAudio.current){stop();fallback();}},15000);
   socket.onopen=()=>{socket.send(JSON.stringify({setup:{model:`models/${model}`,generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:'Charon'}}}}}}));};
   socket.onmessage=async ev=>{const msg=JSON.parse(await (ev.data instanceof Blob?ev.data.text():ev.data));
    if(msg.setupComplete){socket.send(JSON.stringify({clientContent:{turns:[{role:'user',parts:[{text:`Eres el asistente agrícola de Agrotec para Guinea Ecuatorial. Habla en español natural y fluido, como una persona, con pausas breves y respiración natural. Saluda y explica con calma este diagnóstico, sin inventar dosis peligrosas ni datos que no estén en el texto: ${context.slice(0,3000)}`}]}],turnComplete:true}}));return;}
    const parts=msg.serverContent?.modelTurn?.parts||[]; for(const p of parts){if(p.inlineData?.data){if(!gotAudio.current){gotAudio.current=true;setState('● Voz Gemini Live');} const raw=atob(p.inlineData.data);const buf=new Int16Array(raw.length/2);for(let i=0;i<buf.length;i++)buf[i]=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);const ab=ctx.current!.createBuffer(1,buf.length,24000);ab.getChannelData(0).set(Array.from(buf,v=>v/32768));const s=ctx.current!.createBufferSource();s.buffer=ab;s.connect(ctx.current!.destination);playAt.current=Math.max(playAt.current,ctx.current!.currentTime);s.start(playAt.current);playAt.current+=ab.duration;sources.current.push(s);}}
    if(msg.serverContent?.turnComplete&&gotAudio.current){setTimeout(stop,Math.max(0,(playAt.current-ctx.current!.currentTime)*1000)+400);}};
   socket.onerror=()=>{if(!gotAudio.current){stop();fallback();}};
   socket.onclose=()=>{if(!gotAudio.current&&ws.current){stop();fallback();}};
  }catch{fallback();}
 };
 return <div className="space-y-1.5 pt-1"><button onClick={start} className="w-full rounded-2xl bg-[#0B3D24] hover:bg-[#00732F] px-4 py-3.5 font-bold text-white text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#0B3D24]/25 active:scale-[.98] transition-all">{state?<Square className="w-4 h-4"/>:<AudioLines className="w-5 h-5"/>} {state?'Detener voz':'Escuchar diagnóstico · Voz Gemini Live'}</button>{state&&<p className="text-center text-[11px] font-semibold text-[#0B6B34]">{state}</p>}</div>;
}
