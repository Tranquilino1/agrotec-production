'use client';
import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

// ─── Diseño sonoro Agrotec PRO v2 ────────────────────────────────────────────
// Síntesis física en tiempo real con WebAudio: cero archivos, cero licencias,
// cero descargas. Capas por sonido:
//   · Marimba/madera por síntesis modal (parciales 1 · 3,92 · 9,24 con
//     decaimientos independientes) + golpe de maza + resonancia de caja.
//   · Hoja realista por granos de ruido filtrado con paneo y aleteo.
//   · Reverberación por convolución con impulso estéreo generado (dosel).
//   · Eco suave con realimentación filtrada para avisos.
//   · Mastering: curva de volumen perceptual → compresor de pegamento →
//     techo de seguridad. Cada repetición varía ±0,4 % de tono y velocidad,
//     como un instrumento real: nunca suena dos veces idéntico.
// Nunca autoplay: solo suena tras una acción del usuario.
export type AgrotecSound = 'click' | 'leaf' | 'scan' | 'success' | 'error' | 'notify';
const KEY = 'agrotec-sound';

interface Engine {
  ctx: AudioContext;
  master: GainNode;      // volumen perceptual
  bus: GainNode;         // entrada seca
  verb: ConvolverNode;   // reverb de dosel
  verbGain: GainNode;    // retorno húmedo
  echo: DelayNode;       // eco de avisos
  echoGain: GainNode;
}
let engine: Engine | null = null;
let noiseBuf: AudioBuffer | null = null;

export function soundSettings(): { on: boolean; volume: number } {
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { on: s.on !== false, volume: typeof s.volume === 'number' ? s.volume : 0.5 }; }
  catch { return { on: true, volume: 0.5 }; }
}

// Impulso de reverberación generado: ruido estéreo con decaimiento exponencial
// y oscurecimiento progresivo (el aire y las hojas absorben agudos), como un
// claro de bosque. Sin archivos externos.
function makeImpulse(c: AudioContext, seconds = 1.6, decay = 3.2): AudioBuffer {
  const rate = c.sampleRate, len = Math.floor(rate * seconds);
  const buf = c.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const white = Math.random() * 2 - 1;
      const a = 0.55 * (1 - t) + 0.04;          // paso bajo que se cierra con el tiempo
      lp += a * (white - lp);
      d[i] = lp * Math.pow(1 - t, decay) * 1.6;
    }
  }
  return buf;
}

function getEngine(): Engine | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!engine) {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      // Cadena de mastering: bus → compresor → destino; envíos a reverb y eco.
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20; comp.knee.value = 24; comp.ratio.value = 4;
      comp.attack.value = 0.003; comp.release.value = 0.18;
      const master = ctx.createGain();
      master.connect(comp).connect(ctx.destination);
      const bus = ctx.createGain(); bus.connect(master);
      const verb = ctx.createConvolver(); verb.buffer = makeImpulse(ctx);
      const verbGain = ctx.createGain(); verbGain.gain.value = 0.5;
      verb.connect(verbGain).connect(master);
      const echo = ctx.createDelay(1); echo.delayTime.value = 0.17;
      const echoFilter = ctx.createBiquadFilter(); echoFilter.type = 'lowpass'; echoFilter.frequency.value = 2400;
      const echoFb = ctx.createGain(); echoFb.gain.value = 0.28;
      const echoGain = ctx.createGain(); echoGain.gain.value = 0.35;
      echo.connect(echoFilter).connect(echoFb).connect(echo);
      echo.connect(echoGain).connect(master);
      engine = { ctx, master, bus, verb, verbGain, echo, echoGain };
      const len = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
    }
    if (engine.ctx.state === 'suspended') engine.ctx.resume();
    return engine;
  } catch { return null; }
}

// Salida de una capa: paneo + nivel seco + envío a reverb/eco según la capa.
function out(e: Engine, pan: number, verbSend: number, echoSend = 0): GainNode {
  const g = e.ctx.createGain();
  const p = e.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
  g.connect(p).connect(e.bus);
  if (verbSend > 0) { const s = e.ctx.createGain(); s.gain.value = verbSend; p.connect(s).connect(e.verb); }
  if (echoSend > 0) { const s = e.ctx.createGain(); s.gain.value = echoSend; p.connect(s).connect(e.echo); }
  return g;
}

const vary = () => 1 + (Math.random() - 0.5) * 0.008; // ±0,4 % de tono

// Nota de marimba por síntesis modal: parciales inarmónicos de barra de madera,
// maza (transitorio de ruido) y caja de resonancia. `bright` 0–1.
function marimba(e: Engine, freq: number, t0: number, vol: number, opts: { pan?: number; verb?: number; echo?: number; bright?: number; ring?: number } = {}) {
  const c = e.ctx, f = freq * vary(), bright = opts.bright ?? 0.7, ring = opts.ring ?? 1;
  const dest = out(e, opts.pan ?? 0, opts.verb ?? 0.35, opts.echo ?? 0);
  const partials: [number, number, number][] = [ // [ratio, nivel, decaimiento s]
    [1, 1, 0.9 * ring], [3.92, 0.32 * bright, 0.28 * ring], [9.24, 0.07 * bright, 0.09 * ring], [2.0, 0.12, 0.45 * ring],
  ];
  for (const [ratio, level, dec] of partials) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f * ratio;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol * level, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dec);
    o.connect(g).connect(dest); o.start(t0); o.stop(t0 + dec + 0.05);
  }
  // Maza: golpe corto de ruido filtrado en la zona de contacto.
  if (noiseBuf) {
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.value = Math.min(5200, f * 4.5);
    const g = c.createGain();
    g.gain.setValueAtTime(vol * 0.5 * bright, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
    src.connect(bp).connect(g).connect(dest); src.start(t0, Math.random() * 0.5); src.stop(t0 + 0.06);
  }
}

// Hoja realista: granos de ruido con centro, paneo y duración aleatorios,
// más un roce grave de fondo. Como pasar la mano por el dosel.
function leaf(e: Engine, t0: number, dur: number, vol: number, grains = 14) {
  const c = e.ctx;
  if (!noiseBuf) return;
  for (let i = 0; i < grains; i++) {
    const gt = t0 + (i / grains) * dur * (0.75 + Math.random() * 0.4);
    const gd = 0.05 + Math.random() * 0.11;
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.5;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9 + Math.random() * 1.6;
    const fc = 1400 + Math.random() * 3800;
    bp.frequency.setValueAtTime(fc, gt);
    bp.frequency.exponentialRampToValueAtTime(fc * (0.6 + Math.random() * 0.9), gt + gd);
    const g = c.createGain();
    const peak = vol * (0.35 + Math.random() * 0.65) * Math.sin(Math.PI * Math.min(1, i / grains + 0.12));
    g.gain.setValueAtTime(0, gt);
    g.gain.linearRampToValueAtTime(peak, gt + gd * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, gt + gd);
    src.connect(bp).connect(g).connect(out(e, Math.random() * 1.2 - 0.6, 0.25));
    src.start(gt, Math.random() * 0.6); src.stop(gt + gd + 0.03);
  }
  // Roce grave continuo bajo los granos.
  const src = c.createBufferSource(); src.buffer = noiseBuf;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol * 0.35, t0 + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(lp).connect(g).connect(out(e, 0, 0.15));
  src.start(t0, Math.random() * 0.4); src.stop(t0 + dur + 0.05);
}

// Barrido de escaneo: seno con armónico, paneo izquierda→derecha y brillo.
function sweep(e: Engine, t0: number, dur: number, vol: number) {
  const c = e.ctx;
  const dest = out(e, 0, 0.3);
  const pan = c.createStereoPanner();
  pan.pan.setValueAtTime(-0.55, t0);
  pan.pan.linearRampToValueAtTime(0.55, t0 + dur);
  pan.connect(dest);
  for (const [mult, level] of [[1, 1], [2, 0.22], [3.01, 0.06]] as [number, number][]) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(620 * mult, t0);
    o.frequency.exponentialRampToValueAtTime(1740 * mult, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol * level, t0 + dur * 0.25);
    g.gain.setValueAtTime(vol * level, t0 + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(pan); o.start(t0); o.stop(t0 + dur + 0.05);
  }
}

export function playSound(name: AgrotecSound) {
  const { on, volume } = soundSettings(); if (!on || volume <= 0) return;
  const e = getEngine(); if (!e) return;
  // Volumen perceptual (ley de potencia) y techo: a 50 % suena a mitad, no a cuarto.
  e.master.gain.setTargetAtTime(Math.pow(volume, 1.6) * 0.9, e.ctx.currentTime, 0.01);
  const t = e.ctx.currentTime + 0.015;
  const vel = 0.92 + Math.random() * 0.16; // velocidad humana
  if (name === 'click') {
    // Toque de madera: nota corta y seca, casi sin reverb.
    marimba(e, 1568, t, 0.16 * vel, { verb: 0.08, bright: 0.55, ring: 0.32 });
  } else if (name === 'leaf') {
    leaf(e, t, 0.55, 0.20 * vel, 16);
    marimba(e, 880, t + 0.10, 0.05 * vel, { verb: 0.45, bright: 0.4, ring: 0.8 });
  } else if (name === 'scan') {
    leaf(e, t, 0.4, 0.07 * vel, 8);
    sweep(e, t + 0.03, 0.52, 0.085 * vel);
    marimba(e, 2093, t + 0.56, 0.11 * vel, { pan: 0.3, verb: 0.5, bright: 0.8, ring: 0.9 });
  } else if (name === 'success') {
    // Arpegio pentatónico cálido Mi–Sol–Do con hoja de fondo.
    leaf(e, t, 0.6, 0.06 * vel, 10);
    marimba(e, 1318.5, t, 0.15 * vel, { pan: -0.25, verb: 0.45 });
    marimba(e, 1568, t + 0.12, 0.15 * vel, { pan: 0, verb: 0.45 });
    marimba(e, 2093, t + 0.24, 0.17 * vel, { pan: 0.25, verb: 0.55, ring: 1.3 });
  } else if (name === 'error') {
    // Dos notas graves y suaves, sin alarma.
    marimba(e, 392, t, 0.13 * vel, { verb: 0.25, bright: 0.35, ring: 0.8 });
    marimba(e, 311, t + 0.16, 0.12 * vel, { verb: 0.25, bright: 0.3, ring: 1.0 });
  } else if (name === 'notify') {
    // Aviso con eco de claro: dos notas que respiran.
    marimba(e, 1174.7, t, 0.13 * vel, { pan: -0.15, verb: 0.5, echo: 0.5 });
    marimba(e, 1760, t + 0.15, 0.12 * vel, { pan: 0.15, verb: 0.55, echo: 0.5, ring: 1.2 });
  }
}

export default function SoundSettings() {
  const [on, setOn] = useState(true); const [volume, setVolume] = useState(0.5);
  useEffect(() => { const s = soundSettings(); setOn(s.on); setVolume(s.volume); }, []);
  const save = (o: boolean, vol: number) => { setOn(o); setVolume(vol); try { localStorage.setItem(KEY, JSON.stringify({ on: o, volume: vol })); } catch {} };
  return (
    <div className="rounded-2xl bg-[#F6F1E7] p-3.5">
      <label className="flex items-center justify-between gap-3 min-h-[48px] cursor-pointer">
        <span className="font-semibold text-[13px] flex items-center gap-2">{on ? <Volume2 className="w-5 h-5 text-[#1E5B3A]"/> : <VolumeX className="w-5 h-5 text-[#6F6257]"/>} Sonidos de la app</span>
        <input type="checkbox" checked={on} className="w-6 h-6 accent-[#1E5B3A]" aria-label="Activar sonidos"
          onChange={e => { save(e.target.checked, volume); if (e.target.checked) setTimeout(() => playSound('success'), 30); }} />
      </label>
      <p className="text-[11px] text-[#6F6257] leading-relaxed">Marimba, hoja y escaneo con reverberación natural. Suaves, solo tras tus acciones; nunca solos.</p>
      {on && <>
        <label className="block mt-2"><span className="font-semibold text-[13px]">Volumen</span>
          <input type="range" min={0} max={1} step={0.05} value={volume} aria-label="Volumen de sonidos"
            onChange={e => save(on, Number(e.target.value))} onMouseUp={() => playSound('click')} onTouchEnd={() => playSound('click')}
            className="w-full min-h-[44px] accent-[#1E5B3A]" /></label>
        <div className="flex gap-1.5 flex-wrap">
          {([['click','Click'],['leaf','Hoja'],['scan','Escaneo'],['success','Diagnóstico'],['error','Error'],['notify','Aviso']] as [AgrotecSound,string][]).map(([s,label]) => (
            <button key={s} type="button" onClick={() => playSound(s)} className="min-h-[44px] px-3.5 rounded-full bg-white font-bold text-[13px] text-[#1E5B3A] border border-[#E4D9C8]">{label}</button>
          ))}
        </div>
      </>}
    </div>
  );
}
