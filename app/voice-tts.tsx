'use client';
import { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';

// Selector de voz Agrónomo: Kokoro (servidor propio) principal,
// Álvaro (Microsoft Edge) alternativo, Piper ligero, navegador respaldo.
// Streaming por frases: reproduce la primera mientras precarga la siguiente.
export type VoiceId = 'kokoro' | 'alvaro' | 'piper' | 'browser';

const OPTIONS: { id: VoiceId; label: string; hint: string }[] = [
  { id: 'kokoro', label: 'Kokoro', hint: 'Servidor propio' },
  { id: 'alvaro', label: 'Álvaro', hint: 'Microsoft Edge' },
  { id: 'piper', label: 'Piper', hint: 'Ligero' },
  { id: 'browser', label: 'Navegador', hint: 'Sin conexión' },
];

function sentences(text: string): string[] {
  const parts = text.replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) || [text];
  const out: string[] = [];
  for (const p of parts) {
    const s = p.trim();
    if (!s) continue;
    if (out.length && (out[out.length - 1].length < 60)) out[out.length - 1] += ` ${s}`;
    else out.push(s.slice(0, 600));
  }
  return out;
}

export default function VoiceTts({ text }: { text: string }) {
  const [voice, setVoice] = useState<VoiceId>('kokoro');
  const [state, setState] = useState('');
  const [playing, setPlaying] = useState(false);
  const runRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('agrotec-voice') as VoiceId | null;
    if (saved && OPTIONS.some((o) => o.id === saved)) setVoice(saved);
    return () => stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function choose(v: VoiceId) {
    setVoice(v);
    localStorage.setItem('agrotec-voice', v);
  }

  function stop() {
    runRef.current += 1;
    audioRef.current?.pause();
    audioRef.current = null;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    setPlaying(false);
    setState('');
  }

  function speakBrowser(run: number) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-ES';
    u.rate = 0.97;
    u.onend = () => { if (runRef.current === run) { setPlaying(false); setState(''); } };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    setState('Voz del navegador (respaldo)');
  }

  async function fetchSentence(sentence: string, v: VoiceId): Promise<string | null> {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: sentence, voice: v }),
      });
      if (!res.ok) return null;
      return URL.createObjectURL(await res.blob());
    } catch {
      return null;
    }
  }

  async function play() {
    if (playing) return stop();
    const run = ++runRef.current;
    setPlaying(true);
    if (voice === 'browser') return speakBrowser(run);
    setState(voice === 'alvaro' ? 'Álvaro: el texto se envía a Microsoft…' : 'Preparando voz…');
    const queue = sentences(text);
    let next: Promise<string | null> = fetchSentence(queue[0], voice);
    for (let i = 0; i < queue.length; i++) {
      const url = await next;
      if (runRef.current !== run) return;
      if (!url) { speakBrowser(run); return; }
      if (i + 1 < queue.length) next = fetchSentence(queue[i + 1], voice);
      setState(`Leyendo… ${i + 1}/${queue.length}`);
      await new Promise<void>((resolve) => {
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => { URL.revokeObjectURL(url); resolve(); };
        audio.onerror = () => { URL.revokeObjectURL(url); resolve(); };
        audio.play().catch(() => resolve());
      });
      if (runRef.current !== run) return;
    }
    setPlaying(false);
    setState('');
  }

  return (
    <div className="space-y-2 pt-1">
      <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Voz de Agrónomo">
        {OPTIONS.map((o) => (
          <button
            key={o.id}
            role="radio"
            aria-checked={voice === o.id}
            onClick={() => choose(o.id)}
            className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-all active:scale-[.97] ${
              voice === o.id
                ? 'bg-[#0B3D24] text-white shadow-md shadow-[#0B3D24]/25'
                : 'bg-[#EAF1E6] text-[#43584A] hover:bg-[#DCE8D4]'
            }`}
          >
            {o.label} <span className="font-semibold opacity-70">· {o.hint}</span>
          </button>
        ))}
      </div>
      <button
        onClick={play}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0B3D24] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#0B3D24]/25 transition-all hover:bg-[#00732F] active:scale-[.98]"
      >
        {playing ? <Square className="h-4 w-4" /> : <Volume2 className="h-5 w-5" />}
        {playing ? 'Detener lectura' : 'Escuchar diagnóstico'}
      </button>
      {state && <p className="text-center text-[11px] font-semibold text-[#0B6B34]">{state}</p>}
    </div>
  );
}
