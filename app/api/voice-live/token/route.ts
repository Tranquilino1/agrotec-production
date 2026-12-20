import { NextRequest, NextResponse } from 'next/server';
import { recordUsage } from '@/lib/usage';
export const runtime='nodejs'; export const dynamic='force-dynamic';
const hits=new Map<string,number[]>();
export async function POST(req:NextRequest){
 const ip=req.headers.get('x-forwarded-for')?.split(',')[0]||'local'; const now=Date.now();
 const arr=(hits.get(ip)||[]).filter(t=>now-t<60000); if(arr.length>=10) return NextResponse.json({error:'demasiadas-peticiones'},{status:429}); arr.push(now); hits.set(ip,arr);
 const key=process.env.GEMINI_API_KEY; if(!key) return NextResponse.json({error:'voz-live-no-configurada'},{status:503});
 const model=process.env.GEMINI_LIVE_MODEL||'gemini-4-live';
 const body={uses:1,expireTime:new Date(now+30*60000).toISOString(),newSessionExpireTime:new Date(now+60000).toISOString(),bidiGenerateContentSetup:{model:`models/${model}`,sessionResumption:{},generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:'Charon'}}}}}};
 const res=await fetch(`https://generativelanguage.googleapis.com/v1beta/auth_tokens`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(body)});
 const data=await res.json().catch(()=>({})); if(!res.ok||!data.name) return NextResponse.json({error:'token-fallo',status:res.status,detail:String(data?.error?.message||'').slice(0,200)},{status:502});
 await recordUsage('voz-live'); return NextResponse.json({token:data.name,model},{headers:{'Cache-Control':'no-store'}});
}
