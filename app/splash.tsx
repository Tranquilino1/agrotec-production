'use client';

import { useEffect, useState } from 'react';

const LETTERS = ['A', 'G', 'R', 'O', 'T', 'E', 'C'];

/** Splash de inicio Agrotec PRO — mazorca 3D, hojas, escaneo y letras que se unen.
 *  2,6 s, fondo blanco, una vez por sesión, toque para saltar,
 *  respeta prefers-reduced-motion (estático y breve). */
export default function Splash() {
  const [phase, setPhase] = useState<'show' | 'leave' | 'gone'>('show');

  useEffect(() => {
    const force = new URLSearchParams(window.location.search).has('splash');
    if (!force && sessionStorage.getItem('agrotec-splash')) {
      setPhase('gone');
      return;
    }
    sessionStorage.setItem('agrotec-splash', '1');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const leave = setTimeout(() => setPhase('leave'), reduced ? 900 : 2400);
    const gone = setTimeout(() => setPhase('gone'), reduced ? 1250 : 2850);
    return () => { clearTimeout(leave); clearTimeout(gone); };
  }, []);

  if (phase === 'gone') return null;

  return (
    <div
      className={`ag-splash ${phase === 'leave' ? 'ag-splash-leave' : ''}`}
      role="img"
      aria-label="Agrotec, IA agrícola de Guinea Ecuatorial"
      onClick={() => setPhase('leave')}
    >
      {/* Hojas de dosel que entran desde las esquinas */}
      <svg className="ag-splash-leaf ag-splash-leaf-l" viewBox="0 0 200 200" aria-hidden="true">
        <path d="M10 190 C10 90 70 20 190 10 C180 130 110 190 10 190 Z" fill="#1E5B3A" opacity=".16" />
        <path d="M18 182 C60 120 120 60 182 18" stroke="#1E5B3A" strokeWidth="3" fill="none" opacity=".35" strokeLinecap="round" />
      </svg>
      <svg className="ag-splash-leaf ag-splash-leaf-r" viewBox="0 0 200 200" aria-hidden="true">
        <path d="M190 190 C190 90 130 20 10 10 C20 130 90 190 190 190 Z" fill="#2E7D4F" opacity=".13" />
        <path d="M182 182 C140 120 80 60 18 18" stroke="#2E7D4F" strokeWidth="3" fill="none" opacity=".3" strokeLinecap="round" />
      </svg>

      <div className="ag-splash-stage">
        <div className="ag-splash-logo-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/agrotec-logo-oficial.webp" alt="" className="ag-splash-logo" width={640} height={640} />
          <span className="ag-splash-shine" aria-hidden="true" />
          <span className="ag-splash-scan" aria-hidden="true" />
          <span className="ag-splash-corner tl" aria-hidden="true" />
          <span className="ag-splash-corner tr" aria-hidden="true" />
          <span className="ag-splash-corner bl" aria-hidden="true" />
          <span className="ag-splash-corner br" aria-hidden="true" />
        </div>
        <div className="ag-splash-shadow" aria-hidden="true" />

        <h1 className="ag-splash-word" aria-hidden="true">
          {LETTERS.map((l, i) => (
            <span key={i} className="ag-splash-letter" style={{ animationDelay: `${0.95 + i * 0.09}s` }}>{l}</span>
          ))}
        </h1>
        <span className="ag-splash-rule" aria-hidden="true" />
        <p className="ag-splash-tag">IA agrícola · Guinea Ecuatorial</p>
      </div>
    </div>
  );
}
