'use client';

import React, { useState, useEffect } from 'react';
import { 
  Camera, 
  QrCode, 
  Download, 
  Share2, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  HelpCircle, 
  RefreshCw, 
  Smartphone, 
  Sparkles,
  ChevronDown,
  Info,
  X,
  Leaf,
  Clock,
  ShieldAlert,
  Droplets,
  DollarSign,
  Layers,
  ThermometerSnowflake,
  ExternalLink, Sprout, Banana, Carrot, Coffee, TreePalm, Apple, TreeDeciduous,
  Instagram, MessageCircle, Globe, ArrowRight, ArrowUpRight, ScanLine, AudioLines,
  MapPin, FlaskConical, Beaker, Bug, Coins, Home, MessageSquareText, Send, CloudRain, CalendarDays, History, Settings2, Search, WifiOff, Trash2, Sun
} from 'lucide-react';

const CROP_ICONS: Record<string, any> = { cacao: Sprout, yuca: Carrot, platano: Banana, cafe: Coffee, palma: TreePalm, hortalizas: Apple };
const ORGAN_ICONS: Record<string, any> = { fruit: Apple, leaf: Leaf, stem: TreeDeciduous, plant: TreePalm };
import LiveVoice from './live-voice';
import VoiceTts from './voice-tts';
import AuthPanel from './auth-panel';
import SoundSettings, { playSound } from './sound-system';

// Cultivos prioritarios en Guinea Ecuatorial
const CROP_CATEGORIES = [
  { id: 'cacao', name: 'Cacao Bioko', icon: '🍫', tip: 'Monilia, Mazorca Negra (Phytophthora) y Chinches de la corteza' },
  { id: 'yuca', name: 'Yuca Tropical', icon: '🥔', tip: 'Mosaico de la Yuca (CMD), Mancha Parda y Bacteriosis' },
  { id: 'platano', name: 'Plátano / Banano', icon: '🍌', tip: 'Sigatoka Negra, Picudo Negro y Mal de Panamá' },
  { id: 'cafe', name: 'Café Robusta', icon: '☕', tip: 'Roya del Cafeto, Broca del Fruto y Mancha de Hierro' },
  { id: 'palma', name: 'Palma Aceitera', icon: '🌴', tip: 'Pudrición del Cogollo, Marchitez por Fusarium y Anillo Rojo' },
  { id: 'hortalizas', name: 'Hortalizas y Tomate', icon: '🍅', tip: 'Tizón Tardío, Mosca Blanca, Oídio y Podredumbre apical' },
];

// Guía de Plagas y Enfermedades de Guinea Ecuatorial (Estilo Plantix Library)
const PEST_GUIDE_DATA = [
  {
    id: 'cacao_mazorca_negra',
    crop: 'Cacao (Bioko)',
    cropId: 'cacao',
    cropIcon: '🍫',
    disease: 'Mazorca Negra (Phytophthora palmivora)',
    type: 'Hongo Fitopatógeno',
    typeColor: 'text-[#6941C6] bg-[#F0EAF8] border-[#6941C6]/35',
    symptoms: 'Mancha marrón oscura que invade toda la mazorca en 4-7 días, produciendo podredumbre y pérdida del grano.',
    organicRecipe: 'Poda de ramas para aireación solar + retirar mazorcas enfermas a fosa cubierta con cal viva.',
    chemicalDose: 'Oxicloruro de Cobre al 50%: 4 cucharadas soperas (40g) por mochila de 15L + 1 tapón adherente antilluvia.',
    season: 'Época de lluvias intensas (Mayo - Noviembre)'
  },
  {
    id: 'yuca_mosaico',
    crop: 'Yuca Tropical',
    cropId: 'yuca',
    cropIcon: '🥔',
    disease: 'Mosaico Africano de la Yuca (CMD)',
    type: 'Infección Viral (Mosca Blanca)',
    typeColor: 'text-[#B42318] bg-[#FBE9E7] border-[#D92D20]/35',
    symptoms: 'Hojas arrugadas y retorcidas con manchas amarillas en mosaico. Reduce la cosecha de raíces hasta un 70%.',
    organicRecipe: 'Arrancar y quemar plantas enfermas jóvenes. Emplear estacas sanas provenientes de parcelas limpias.',
    chemicalDose: 'Aceite de Neem o Jabón potásico: 3 tapones (45ml) por mochila de 15L para controlar el vector mosca blanca.',
    season: 'Primeros 3 meses tras la brotación'
  },
  {
    id: 'platano_sigatoka',
    crop: 'Plátano y Banano',
    cropId: 'platano',
    cropIcon: '🍌',
    disease: 'Sigatoka Negra (Pseudocercospora fijiensis)',
    type: 'Hongo Foliar',
    typeColor: 'text-[#6941C6] bg-[#F0EAF8] border-[#6941C6]/35',
    symptoms: 'Rayas rojizas paralelas a las nervaduras que se necrosan, quemando el follaje y madurando el racimo prematuramente.',
    organicRecipe: 'Deshoje fitosanitario semanal eliminando hojas secas y colocándolas boca abajo en el suelo.',
    chemicalDose: 'Fungicida Triazol o Cobre: 4 cucharadas por mochila de 15L cada 21 días en periodos lluviosos.',
    season: 'Humedad relativa superior al 85%'
  },
  {
    id: 'cafe_broca',
    crop: 'Café Robusta',
    cropId: 'cafe',
    cropIcon: '☕',
    disease: 'Broca del Café (Hypothenemus hampei)',
    type: 'Insecto / Plaga Perforadora',
    typeColor: 'text-[#0B6B34] bg-[#E7F2E4] border-[#00732F]/35',
    symptoms: 'Pequeño orificio en la corona del fruto verde o cereza madura. El insecto destruye el grano por dentro.',
    organicRecipe: 'Instalación de trampas de botella con alcohol + café y recolección minuciosa de frutos caídos al suelo.',
    chemicalDose: 'Bioinsecticida Beauveria bassiana: 3 tapones por mochila de 15L dirigidos a la zona de fructificación.',
    season: 'Desde 90 días después de la floración'
  },
  { id:'cacao_monilia', crop:'Cacao (Bioko)', cropId:'cacao', cropIcon:'🍫', disease:'Moniliasis (Moniliophthora roreri)', type:'Hongo Fitopatógeno', typeColor:'text-[#6941C6] bg-[#F0EAF8] border-[#6941C6]/35', symptoms:'Mancha aceitosa en la mazorca que se cubre de polvo blanco-crema; los granos se pudren por dentro aunque fuera parezca sana.', organicRecipe:'Retirar mazorcas enfermas cada semana y enterrarlas o cubrirlas con hojarasca lejos del tronco; poda para que entre sol y aire.', chemicalDose:'Preventivo con cobre: 4 cucharadas soperas (40g) por mochila de 15L en época de lluvias. La mazorca ya enferma no se cura: se retira.', season:'Lluvias y alta humedad (Mayo - Noviembre)' },
  { id:'cacao_antracnosis', crop:'Cacao (Bioko)', cropId:'cacao', cropIcon:'🍫', disease:'Antracnosis (Colletotrichum spp.)', type:'Hongo Fitopatógeno', typeColor:'text-[#6941C6] bg-[#F0EAF8] border-[#6941C6]/35', symptoms:'Manchas marrones con borde oscuro en hojas jóvenes y mazorcas; las hojas se deforman y caen.', organicRecipe:'Podar ramas enfermas, retirar hojas caídas y mejorar la sombra: ni sol directo ni sombra cerrada y húmeda.', chemicalDose:'Oxicloruro de Cobre al 50%: 4 cucharadas soperas (40g) por mochila de 15L + 1 tapón adherente.', season:'Brotes nuevos con lluvia' },
  { id:'yuca_bacteriosis', crop:'Yuca Tropical', cropId:'yuca', cropIcon:'🥔', disease:'Bacteriosis vascular (Xanthomonas)', type:'Bacteria', typeColor:'text-[#9A5B12] bg-[#FBF0DC] border-[#B46A28]/40', symptoms:'Manchas angulares en la hoja, marchitez de brotes y tallos que sueltan goma; la planta se seca por partes.', organicRecipe:'Usar estacas sanas, no trabajar la parcela con plantas mojadas y arrancar las plantas muy enfermas.', chemicalDose:'No hay cura química fiable: preventivo con cobre 4 cucharadas por mochila de 15L solo en plantas aún sanas vecinas.', season:'Lluvias fuertes y viento' },
  { id:'yuca_mancha_parda', crop:'Yuca Tropical', cropId:'yuca', cropIcon:'🥔', disease:'Mancha parda (Cercospora)', type:'Hongo Foliar', typeColor:'text-[#6941C6] bg-[#F0EAF8] border-[#6941C6]/35', symptoms:'Manchas marrones redondas con centro gris en hojas viejas; la hoja amarillea y cae antes de tiempo.', organicRecipe:'Retirar hojas muy afectadas, espaciar la siembra y rotar la parcela si se repite cada año.', chemicalDose:'Cobre o mancozeb según etiqueta: referencia 4 cucharadas por mochila de 15L. Confirmar producto con técnico local.', season:'Final de lluvias, plantas adultas' },
  { id:'platano_picudo', crop:'Plátano y Banano', cropId:'platano', cropIcon:'🍌', disease:'Picudo negro (Cosmopolites sordidus)', type:'Insecto / Plaga', typeColor:'text-[#0B6B34] bg-[#E7F2E4] border-[#00732F]/35', symptoms:'Galerías en la base del tallo, plantas que se caen con viento y racimos pequeños.', organicRecipe:'Trampas con trozos de pseudotallo cortado, retirar restos de cosecha y usar hijuelos limpios.', chemicalDose:'Priorizar trampas y limpieza; cualquier insecticida solo con recomendación técnica y etiqueta.', season:'Todo el año, peor en parcelas viejas' },
  { id:'platano_panama', crop:'Plátano y Banano', cropId:'platano', cropIcon:'🍌', disease:'Mal de Panamá (Fusarium)', type:'Hongo del suelo', typeColor:'text-[#B42318] bg-[#FBE9E7] border-[#D92D20]/35', symptoms:'Hojas viejas amarillas por los bordes que se doblan; al cortar el tallo se ven haces marrones.', organicRecipe:'No mover tierra ni hijuelos de la zona enferma, desinfectar herramientas y aislar las plantas afectadas.', chemicalDose:'Sin cura química eficaz: no gastar en fungicida; consultar técnico antes de replantar.', season:'Se expresa con estrés y lluvias' },
  { id:'cafe_roya', crop:'Café Robusta', cropId:'cafe', cropIcon:'☕', disease:'Roya del cafeto (Hemileia vastatrix)', type:'Hongo Foliar', typeColor:'text-[#6941C6] bg-[#F0EAF8] border-[#6941C6]/35', symptoms:'Polvo anaranjado bajo la hoja y manchas amarillas arriba; defoliación y granos vanos.', organicRecipe:'Poda y sombra regulada para ventilar, retirar hojas caídas y abonar para que la planta rebrote fuerte.', chemicalDose:'Cobre preventivo: 4 cucharadas soperas (40g) por mochila de 15L al inicio de lluvias.', season:'Lluvias y humedad alta' },
  { id:'cafe_mancha_hierro', crop:'Café Robusta', cropId:'cafe', cropIcon:'☕', disease:'Mancha de hierro (Cercospora coffeicola)', type:'Hongo Foliar', typeColor:'text-[#6941C6] bg-[#F0EAF8] border-[#6941C6]/35', symptoms:'Manchas marrones con centro claro y halo amarillo en hoja y cereza; suele indicar planta débil o mal nutrida.', organicRecipe:'Mejorar nutrición y sombra, retirar cerezas muy afectadas y evitar exceso de sol directo.', chemicalDose:'Cobre: 4 cucharadas por mochila de 15L si avanza; corregir primero la nutrición.', season:'Plantas jóvenes o con carencias' },
  { id:'palma_cogollo', crop:'Palma Aceitera', cropId:'palma', cropIcon:'🌴', disease:'Pudrición del cogollo', type:'Hongo / complejo', typeColor:'text-[#B42318] bg-[#FBE9E7] border-[#D92D20]/35', symptoms:'La hoja flecha se pudre y huele mal; si llega al meristemo, la palma muere.', organicRecipe:'Retirar tejido podrido con herramienta limpia, drenar zonas encharcadas y vigilar palmas vecinas.', chemicalDose:'Solo con diagnóstico técnico en campo: no aplicar dosis a ciegas en el cogollo.', season:'Lluvias y suelos encharcados' },
  { id:'palma_anillo_rojo', crop:'Palma Aceitera', cropId:'palma', cropIcon:'🌴', disease:'Anillo rojo (nematodo)', type:'Plaga / nematodo', typeColor:'text-[#0B6B34] bg-[#E7F2E4] border-[#00732F]/35', symptoms:'Amarilleo de hojas bajas que sube, racimos que se pierden y anillo rojizo al cortar el tronco.', organicRecipe:'Eliminar palmas muertas que crían el picudo transmisor y no dejar troncos podridos en la parcela.', chemicalDose:'Sin tratamiento curativo fiable: prevención y saneamiento con técnico.', season:'Todo el año' },
  { id:'palma_marchitez', crop:'Palma Aceitera', cropId:'palma', cropIcon:'🌴', disease:'Marchitez por Fusarium', type:'Hongo del suelo', typeColor:'text-[#B42318] bg-[#FBE9E7] border-[#D92D20]/35', symptoms:'Secado progresivo de hojas de un solo lado y muerte lenta de la palma.', organicRecipe:'No replantar en el mismo hoyo sin consejo técnico, desinfectar herramientas y aislar la zona.', chemicalDose:'Sin cura química eficaz: no gastar en fungicida sin diagnóstico.', season:'Se expresa en época seca tras infección' },
  { id:'hort_tizon', crop:'Hortalizas y Tomate', cropId:'hortalizas', cropIcon:'🍅', disease:'Tizón tardío del tomate (Phytophthora)', type:'Hongo Fitopatógeno', typeColor:'text-[#6941C6] bg-[#F0EAF8] border-[#6941C6]/35', symptoms:'Manchas oscuras con pelusa blanca bajo la hoja en mañanas húmedas; el fruto se pudre rápido.', organicRecipe:'Regar al pie sin mojar hojas, espaciar plantas, retirar hojas enfermas y tutorar para ventilar.', chemicalDose:'Cobre preventivo: 4 cucharadas soperas (40g) por mochila de 15L; respetar plazo de carencia de la etiqueta.', season:'Lluvias y noches frescas húmedas' },
  { id:'hort_mosca_blanca', crop:'Hortalizas y Tomate', cropId:'hortalizas', cropIcon:'🍅', disease:'Mosca blanca (vector de virus)', type:'Insecto / Plaga', typeColor:'text-[#0B6B34] bg-[#E7F2E4] border-[#00732F]/35', symptoms:'Nube de mosquitas blancas bajo la hoja, hojas amarillas y pegajosas con fumagina negra.', organicRecipe:'Trampas amarillas, retirar hojas muy infestadas y evitar exceso de abono nitrogenado.', chemicalDose:'Aceite de neem o jabón potásico: 3 tapones (45ml) por mochila de 15L, repetir a los 7 días.', season:'Época seca y calor' },
  { id:'hort_oidio', crop:'Hortalizas y Tomate', cropId:'hortalizas', cropIcon:'🍅', disease:'Oídio (polvo blanco)', type:'Hongo Foliar', typeColor:'text-[#6941C6] bg-[#F0EAF8] border-[#6941C6]/35', symptoms:'Polvo blanco como harina sobre hojas y tallos; la planta pierde vigor.', organicRecipe:'Ventilar, espaciar, regar por la mañana al pie y retirar hojas muy cubiertas.', chemicalDose:'Azufre o cobre según etiqueta: referencia 4 cucharadas por mochila de 15L. No aplicar azufre con sol fuerte.', season:'Noches húmedas y días secos' },
];

const PROVINCES = ['Annobón','Bioko Norte','Bioko Sur','Centro Sur','Djibloho','Kie-Ntem','Litoral','Wele-Nzas'];
const WEATHER_CITIES = [{name:'Malabo',lat:3.75,lon:8.78},{name:'Bata',lat:1.86,lon:9.77},{name:'Djibloho',lat:1.60,lon:10.85}];

// Órganos de la planta (Inspirado en Pl@ntNet y CABI)
const PLANT_ORGANS = [
  { id: 'fruit', name: 'Fruto / Mazorca', icon: '🍫' },
  { id: 'leaf', name: 'Hoja / Follaje', icon: '🍃' },
  { id: 'stem', name: 'Tronco / Tallo', icon: '🪵' },
  { id: 'plant', name: 'Árbol Entero', icon: '🌳' },
];

/* Sello de parcela Agrotec GE: mazorca de cacao dibujada a mano, no icono de catálogo */
function CacaoPod({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 2.6c.5-1 1.5-1.6 2.6-1.6-.2 1-.8 1.9-1.8 2.3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
      <path d="M12 3.4c3.1 1.5 5 4.9 5 8.6 0 4.2-2.2 7.6-5 9.4-2.8-1.8-5-5.2-5-9.4 0-3.7 1.9-7.1 5-8.6Z" fill="currentColor" fillOpacity=".16" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M12 4.6v15.2M9.2 6.2c-.9 3.6-.7 8 .7 11.8M14.8 6.2c.9 3.6.7 8-.7 11.8" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"/>
      <circle cx="12" cy="9" r=".9" fill="currentColor"/><circle cx="10.4" cy="12.4" r=".9" fill="currentColor"/><circle cx="13.6" cy="12.4" r=".9" fill="currentColor"/><circle cx="12" cy="15.8" r=".9" fill="currentColor"/>
    </svg>
  );
}

/* Bandera real de Guinea Ecuatorial: SVG de Wikimedia Commons
   «Flag of Equatorial Guinea.svg», CC0 1.0, sin redibujar ni inventar.
   Franjas horizontales verde/blanca/roja, triángulo azul al asta y escudo
   con seis estrellas en la franja blanca. Proporción oficial 2:3. */
function GuineaFlag({ className = '' }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/flags/guinea-ecuatorial.svg"
      alt="Bandera de Guinea Ecuatorial"
      className={className}
      width={54}
      height={36}
      loading="eager"
      decoding="async"
    />
  );
}

function PilotSeal() {
  return (
    <span className="ag-seal" role="note" aria-label="Agrotec PRO, Guinea Ecuatorial" title="Agrotec PRO · Guinea Ecuatorial">
      <GuineaFlag className="ag-seal-flag" />
      <CacaoPod className="ag-seal-pod" />
      <span className="ag-seal-text">
        <strong className="ag-pro-word" aria-hidden="true"><span>P</span><span>R</span><span>O</span></strong>
      </span>
    </span>
  );
}

/* Fondo vivo: luz de dosel, sombras de hojas en parallax y polen a la deriva.
   Solo transform/opacity (GPU), sin blur costoso; se apaga con movimiento reducido. */
function AmbientCanopy() {
  const leaf = (cls: string) => (
    <svg viewBox="0 0 120 220" className={`ag-leaf ${cls}`} aria-hidden="true">
      <path d="M60 4C96 52 108 118 88 178 78 206 66 218 60 220 54 218 42 206 32 178 12 118 24 52 60 4Z" fill="currentColor"/>
      <path d="M60 10v202M60 52c14-6 26-16 34-30M60 52c-14-6-26-16-34-30M60 104c16-6 30-18 38-34M60 104c-16-6-30-18-38-34M60 156c14-5 26-15 33-28M60 156c-14-5-26-15-33-28" stroke="rgba(246,241,231,.55)" strokeWidth="2.4" fill="none" strokeLinecap="round"/>
    </svg>
  );
  return (
    <div className="ag-ambient" aria-hidden="true">
      <span className="ag-dapple ag-dapple-a"/><span className="ag-dapple ag-dapple-b"/><span className="ag-dapple ag-dapple-c"/>
      {leaf('ag-leaf-a')}{leaf('ag-leaf-b')}{leaf('ag-leaf-c')}
      <span className="ag-pollen"/>
      <svg className="ag-contours" viewBox="0 0 800 260" preserveAspectRatio="none" aria-hidden="true">
        {[0,1,2,3,4].map(i => <path key={i} d={`M-20 ${210-i*34} C 160 ${150-i*30}, 300 ${240-i*36}, 470 ${180-i*32} S 720 ${120-i*28}, 830 ${170-i*30}`} fill="none" stroke="currentColor" strokeWidth="1.4"/>)}
      </svg>
    </div>
  );
}

export default function AgrotecPwaApp() {
  const [mobileTab, setMobileTab] = useState<'inicio' | 'scan' | 'cultivos' | 'agronomo'>('inicio');
  const [cultivosView, setCultivosView] = useState<'guia' | 'calc'>('guia');
  const [selectedCrop, setSelectedCrop] = useState<string>('cacao');
  const [selectedOrgan, setSelectedOrgan] = useState<string>('fruit');
  const [treatmentStrategy, setTreatmentStrategy] = useState<'organic' | 'chemical'>('organic');
  const [backpackCount, setBackpackCount] = useState<number>(1); // Mochilas de 15 Litros

  const [phoneNumber, setPhoneNumber] = useState('');
  const [province, setProvince] = useState('Bioko Norte');
  const [guestId, setGuestId] = useState('');
  const [toast, setToast] = useState('');
  const [online, setOnline] = useState(true);
  const [queued, setQueued] = useState(0);
  const [photoWarnings, setPhotoWarnings] = useState<string[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [weather, setWeather] = useState<any>(null);
  const [weatherCity, setWeatherCity] = useState(0);
  const [guideQuery, setGuideQuery] = useState('');
  const [guideCrop, setGuideCrop] = useState('todos');
  const [backpackSize, setBackpackSize] = useState(15);
  const [lowData, setLowData] = useState(false);
  const [chat, setChat] = useState<{role:string;content:string}[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const notify = (m:string) => { setToast(m); setTimeout(()=>setToast(''), 5200); };
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [quotaRemaining, setQuotaRemaining] = useState<number | string>('PRO');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState<any>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  
  // Modales
  const [showQrModal, setShowQrModal] = useState(false);
  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [scratchCode, setScratchCode] = useState('');

  // Admin state

  // Estado para Calculadora Rápida de Mochilas (15L) en Finca
  const [calcProduct, setCalcProduct] = useState<'cobre' | 'neem' | 'bordeles' | 'foliar'>('cobre');
  const [calcBackpacks, setCalcBackpacks] = useState(2);

  // Función para forzar limpieza total de caché PWA
  const handleClearCacheAndReload = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          await reg.unregister();
        }
      }
      window.location.reload();
    } catch {
      window.location.reload();
    }
  };

  // Registrar Service Worker y purgar cachés antiguos automáticamente
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Purgar caches de versiones anteriores
      if ('caches' in window) {
        caches.keys().then((names) => {
          names.forEach((name) => {
            if (name !== 'agrotec-cache-v4') {
              console.log('[Agrotec PWA] Purgando caché anterior:', name);
              caches.delete(name);
            }
          });
        });
      }

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').then((reg) => {
          console.log('[Agrotec PWA] Service Worker activo v4:', reg.scope);
          reg.update();
        }).catch((err) => {
          console.error('[Agrotec PWA] Error SW:', err);
        });
      }
    }
  }, []);

  useEffect(() => {
    let gid = localStorage.getItem('agrotec-guest-id') || '';
    if (!gid) { gid = 'web-' + (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())); localStorage.setItem('agrotec-guest-id', gid); }
    setGuestId(gid);
    setProvince(localStorage.getItem('agrotec-province') || 'Bioko Norte');
    setPhoneNumber(localStorage.getItem('agrotec-phone') || '');
    setBackpackSize(Number(localStorage.getItem('agrotec-backpack') || 15));
    setLowData(localStorage.getItem('agrotec-lowdata') === '1');
    try { setHistory(JSON.parse(localStorage.getItem('agrotec-history') || '[]')); } catch {}
    try { setQueued(JSON.parse(localStorage.getItem('agrotec-queue') || '[]').length); } catch {}
    setOnline(navigator.onLine);
    const on = () => { setOnline(true); retryQueue(); };
    const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    if (navigator.onLine) retryQueue();
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveHistory = (h:any[]) => { setHistory(h.slice(0,30)); try { localStorage.setItem('agrotec-history', JSON.stringify(h.slice(0,30))); } catch {} };

  const retryQueue = async () => {
    let q:any[] = [];
    try { q = JSON.parse(localStorage.getItem('agrotec-queue') || '[]'); } catch {}
    if (!q.length) return;
    const item = q[0];
    try {
      const blob = await (await fetch(item.dataUrl)).blob();
      const file = new File([blob], 'foto-cola.jpg', { type: 'image/jpeg' });
      const ok = await executeDiagnosis(file, false, item);
      if (ok) { const rest = q.slice(1); localStorage.setItem('agrotec-queue', JSON.stringify(rest)); setQueued(rest.length); notify('Foto en cola analizada al volver la red.'); }
    } catch {}
  };

  useEffect(() => {
    const city = WEATHER_CITIES[weatherCity];
    const cacheKey = 'agrotec-weather-' + city.name;
    try { const c = JSON.parse(localStorage.getItem(cacheKey) || 'null'); if (c) setWeather(c); } catch {}
    if (!navigator.onLine) return;
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&hourly=precipitation_probability,precipitation,relative_humidity_2m&forecast_days=2&timezone=Africa%2FMalabo`)
      .then(r => r.json()).then(d => {
        const h = d.hourly; if (!h) return;
        const nowH = new Date().getHours();
        const idx = Math.max(0, h.time.findIndex((t:string) => new Date(t).getTime() >= Date.now() - 3600e3));
        const slice = (a:number[], n:number) => a.slice(idx, idx+n);
        const w = { city: city.name, updated: new Date().toISOString(),
          rain6: Math.max(...slice(h.precipitation_probability,6), 0),
          rain48mm: slice(h.precipitation,48).reduce((a:number,b:number)=>a+(b||0),0),
          humidity: Math.max(...slice(h.relative_humidity_2m,24), 0) };
        setWeather(w); try { localStorage.setItem(cacheKey, JSON.stringify(w)); } catch {}
      }).catch(()=>{});
  }, [weatherCity]);

  // Calidad de foto + recompresión (ahorra datos): máx 1280px JPEG
  const processPhoto = async (file: File): Promise<{file:File; preview:string; warnings:string[]}> => {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width*scale), h = Math.round(bmp.height*scale);
    const cv = document.createElement('canvas'); cv.width=w; cv.height=h;
    cv.getContext('2d')!.drawImage(bmp,0,0,w,h);
    // métricas en miniatura 160px
    const tw=160, th=Math.max(1,Math.round(160*h/w));
    const tc=document.createElement('canvas'); tc.width=tw; tc.height=th;
    const tctx=tc.getContext('2d')!; tctx.drawImage(bmp,0,0,tw,th);
    const px=tctx.getImageData(0,0,tw,th).data; const gray=new Float32Array(tw*th);
    let sum=0; for(let i=0;i<tw*th;i++){ gray[i]=0.299*px[i*4]+0.587*px[i*4+1]+0.114*px[i*4+2]; sum+=gray[i]; }
    const brightness=sum/(tw*th); let edge=0,cnt=0;
    for(let y=1;y<th;y++)for(let x=1;x<tw;x++){ edge+=Math.abs(gray[y*tw+x]-gray[y*tw+x-1])+Math.abs(gray[y*tw+x]-gray[(y-1)*tw+x]); cnt++; }
    const sharpness=edge/Math.max(1,cnt);
    const warnings:string[]=[];
    if (brightness<55) warnings.push('Foto oscura: busca luz natural sin sombra dura.');
    if (brightness>225) warnings.push('Foto con exceso de luz: evita el sol directo sobre la hoja.');
    if (sharpness<7) warnings.push('Foto posiblemente borrosa: acerca la lesión, apoya la mano y enfoca antes de disparar.');
    if (Math.min(bmp.width,bmp.height)<480) warnings.push('Foto pequeña: acércate más a la lesión para un diagnóstico fiable.');
    const blob: Blob = await new Promise(res => cv.toBlob(b=>res(b as Blob),'image/jpeg',0.82));
    return { file: new File([blob],'muestra.jpg',{type:'image/jpeg'}), preview: cv.toDataURL('image/jpeg',0.7), warnings };
  };

  // Manejar selección de foto
  const handleImageCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsDemoMode(false); setDiagnosticResult(null);
    try {
      const p = await processPhoto(file);
      setImageFile(p.file); setImagePreview(p.preview); setPhotoWarnings(p.warnings);
      if (p.warnings.length) notify(p.warnings[0]);
    } catch { setImageFile(file); const r=new FileReader(); r.onload=()=>setImagePreview(r.result as string); r.readAsDataURL(file); }
  };

  // Función central para ejecutar diagnóstico
  const executeDiagnosis = async (file: File, demo: boolean, queuedItem?: any): Promise<boolean> => {
    const cropId = queuedItem?.crop || selectedCrop;
    const organId = queuedItem?.organ || selectedOrgan;
    const prov = queuedItem?.province || province;
    if (!demo && !navigator.onLine) {
      const dataUrl = queuedItem?.dataUrl || imagePreview;
      if (dataUrl) {
        let q:any[]=[]; try{ q=JSON.parse(localStorage.getItem('agrotec-queue')||'[]'); }catch{}
        q.push({ dataUrl, crop: cropId, organ: organId, province: prov, ts: Date.now() });
        try { localStorage.setItem('agrotec-queue', JSON.stringify(q.slice(-3))); setQueued(Math.min(q.length,3)); } catch {}
        notify('Sin conexión: foto guardada. Se analizará sola al volver la red.');
        return false;
      }
    }
    setIsScanning(true); playSound('scan');
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('phone_number', phoneNumber.trim() || guestId || 'web-guest');
      formData.append('device_id', guestId || 'web-guest');
      formData.append('province', prov);
      formData.append('organ', organId);
      formData.append('crop', cropId);
      if (demo) formData.append('is_demo', 'true');
      const res = await fetch('/api/diagnose', { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok) {
        setDiagnosticResult(data.data); playSound('success');
        setQuotaRemaining('PRO');
        if (!demo && data.data?.diagnosis_status === 'diagnostico') {
          const d = data.data; const now = Date.now();
          const entry = { id: data.diagnosis_id || String(now), date: new Date(now).toISOString(),
            crop: d.crop_detected, cropId, condition: d.condition_detected, severity: d.severity_level || d.severity || '',
            confidence: d.confidence, province: prov, thumb: (queuedItem?.dataUrl || imagePreview || '').slice(0, 60000), improved: null,
            tasks: [0,7,14,21].map((days,i)=>({ label: i===0?'Aplicar el tratamiento indicado': i===3?'Foto de revisión: ¿mejoró?':'Repetir / revisar según la ficha', due: new Date(now+days*864e5).toISOString(), done:false })) };
          setHistory(prev => { const h=[entry,...prev].slice(0,30); try{localStorage.setItem('agrotec-history',JSON.stringify(h));}catch{} return h; });
        }
        return true;
      }
      playSound('error'); notify(data.error || 'Error al analizar la planta');
      return false;
    } catch (err) {
      if (!demo && imagePreview && !queuedItem) {
        let q:any[]=[]; try{ q=JSON.parse(localStorage.getItem('agrotec-queue')||'[]'); }catch{}
        q.push({ dataUrl: imagePreview, crop: cropId, organ: organId, province: prov, ts: Date.now() });
        try { localStorage.setItem('agrotec-queue', JSON.stringify(q.slice(-3))); setQueued(Math.min(q.length,3)); } catch {}
        notify('Sin conexión: foto guardada. Se analizará sola al volver la red.');
      } else notify('Error de conexión con el servicio fitosanitario.');
      return false;
    } finally { setIsScanning(false); }
  };

  const askAgronomo = async (text?: string) => {
    const q = (text || chatInput).trim(); if (!q || chatBusy) return;
    const next = [...chat, { role:'user', content:q }]; setChat(next); setChatInput(''); setChatBusy(true);
    try {
      const res = await fetch('/api/assistant', { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ question:q, client_id: guestId || 'web-guest', province, history: chat.slice(-6),
          diagnosis: diagnosticResult ? { crop: diagnosticResult.crop_detected, condition: diagnosticResult.condition_detected, severity: diagnosticResult.severity_level, description: diagnosticResult.description } : undefined }) });
      const data = await res.json();
      setChat([...next, { role:'assistant', content: data.answer || data.error || 'Sin respuesta ahora mismo. Inténtalo de nuevo.' }]);
    } catch { setChat([...next, { role:'assistant', content:'Sin conexión. La guía y la calculadora siguen disponibles sin red.' }]); }
    finally { setChatBusy(false); }
  };

  // Cargar imagen de muestra de Cacao (Demo en 1-Clic automática)
  const handleLoadDemoImage = async () => {
    try {
      const response = await fetch('/sample-cacao.jpg');
      const blob = await response.blob();
      const file = new File([blob], 'sample-cacao.jpg', { type: 'image/jpeg' });
      setImageFile(file);
      setImagePreview('/sample-cacao.jpg');
      setIsDemoMode(true);
      setDiagnosticResult(null);
      await executeDiagnosis(file, true);
    } catch (err) {
      console.error('Error cargando demo:', err);
    }
  };

  // Enviar imagen seleccionada manualmente
  const handleAnalyzePlant = async () => {
    if (!imageFile) return;
    await executeDiagnosis(imageFile, isDemoMode);
  };

  // Canjear código prepago
  const handleRedeemCode = async () => {
    if (!scratchCode) return;
    try {
      const res = await fetch('/api/subscription/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone_number: phoneNumber.trim() || guestId, activation_code: scratchCode }),
      });
      const data = await res.json();
      if (res.ok) {
        setIsSubscribed(true);
        setQuotaRemaining('Ilimitado');
        setShowRedeemModal(false);
        setScratchCode('');
        notify(data.message);
      } else {
        notify(data.error || 'Código incorrecto');
      }
    } catch (err) {
      notify('Error al canjear código.');
    }
  };


  // Despacho de ficha a WhatsApp ("Segunda Opinión Agronómica")
  const handleShareWhatsApp = () => {
    if (!diagnosticResult) return;
    const patCat = diagnosticResult.pathogen_category ? `[${diagnosticResult.pathogen_category.toUpperCase()}] ` : '';
    const text = `*CONSULTA FITOSANITARIA - AGRÓNOMO GE* 🇬🇶\n` +
      `──────────────────────────────\n` +
      `👨🏾‍🌾 *Cultivo:* ${diagnosticResult.crop_detected || diagnosticResult.condition_detected || 'Sin confirmar'}\n` +
      `🔍 *Órgano afectado:* ${diagnosticResult.organ_analyzed || selectedOrgan}\n` +
      `🚨 *Diagnóstico IA:* ${diagnosticResult.condition_detected} (${diagnosticResult.pathogen_scientific || diagnosticResult.scientific_name})\n` +
      `📊 *Confianza:* ${diagnosticResult.confidence>=0.85?'alta':diagnosticResult.confidence>=0.6?'media':'baja'} | *Severidad:* ${diagnosticResult.severity_level || diagnosticResult.severity || 'ALERTA'}\n` +
      `\n` +
      `💊 *Tratamiento Sugerido:*\n` +
      (treatmentStrategy === 'organic' 
        ? `• Modo Agroecológico: ${diagnosticResult.treatments?.organic_home?.title || 'Preparado local'}\n• Dosis: ${diagnosticResult.treatments?.organic_home?.dosage_backpack_15L || 'Ver ficha'}\n`
        : `• Materia Activa: ${diagnosticResult.treatments?.chemical_commercial?.active_ingredient || 'Sin recomendación química'}\n• Dosis Mochila 15L: ${diagnosticResult.treatments?.chemical_commercial?.dosage_backpack_15L || 'Sin dosis indicada'}\n• Plazo de Carencia: ${diagnosticResult.treatments?.safety?.phi_days ?? '—'} días\n`) +
      `\n` +
      `📲 *Ficha en línea:* https://agrotec.aidage.tech\n` +
      `_¿Confirma este diagnóstico y tratamiento, Ingeniero?_`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  // Auxiliares de presentación de patógenos
  const getPathogenBadge = (category: string) => {
    switch (category) {
      case 'fungal':
        return { label: 'Hongo Fitopatógeno', color: 'bg-[#F0EAF8] text-[#6941C6] border-[#6941C6]/35', icon: FlaskConical };
      case 'bacterial':
        return { label: 'Bacteriosis Vascular', color: 'bg-[#FBF0DC] text-[#9A5B12] border-[#B46A28]/40', icon: '🦠' };
      case 'viral':
        return { label: 'Infección Viral', color: 'bg-[#FBE9E7] text-[#B42318] border-[#D92D20]/35', icon: '🧬' };
      case 'pest':
        return { label: 'Plaga / Insecto', color: 'bg-[#E2F1DC] text-[#0B6B34] border-[#00732F]/35', icon: '🐛' };
      case 'deficiency':
        return { label: 'Carencia Nutricional', color: 'bg-[#FBF6D8] text-[#8A6D00] border-yellow-500/40', icon: Beaker };
      default:
        return { label: 'Patología Vegetal', color: 'bg-[#EDF1EA] text-[#43584A] border-slate-500/40', icon: Sprout };
    }
  };

  const getSeverityBadge = (level: string) => {
    switch (level) {
      case 'critical':
      case 'Alta':
      case 'Severa':
        return { label: 'CRÍTICA - RIESGO DE PÉRDIDA', color: 'bg-[#FBE9E7] text-[#B42318] border-[#D92D20]/35', bar: 'w-11/12 bg-red-500' };
      case 'moderate':
      case 'Moderada':
        return { label: 'MODERADA - INTERVENIR EN 48H', color: 'bg-[#FBF0DC] text-[#9A5B12] border-[#B46A28]/40', bar: 'w-6/12 bg-amber-500' };
      default:
        return { label: 'LEVE / FOCAL (<10% DAÑO)', color: 'bg-[#E2F1DC] text-[#0B6B34] border-[#00732F]/35', bar: 'w-3/12 bg-emerald-500' };
    }
  };

  return (
    <div data-tab={mobileTab} className="ag-bg min-h-screen text-[#241A12] flex flex-col items-center antialiased">
      <AmbientCanopy />
      {toast && <div role="status" className="fixed top-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-[60] rounded-2xl bg-[#1E5B3A] text-white text-sm font-semibold px-4 py-3.5 shadow-2xl">{toast}</div>}
      {!online && <div className="w-full bg-[#8A4B1F] text-white text-center text-[13px] font-bold px-4 py-2.5 flex items-center justify-center gap-2"><WifiOff className="w-4 h-4"/> Sin conexión: la guía y la calculadora funcionan; las fotos se guardan y se analizan al volver la red.{queued>0?` (${queued} en cola)`:''}</div>}
      {online && queued>0 && <div className="w-full bg-[#DDEBDD] text-[#1E5B3A] text-center text-[13px] font-bold px-4 py-2.5">{queued} foto(s) en cola: analizando al volver la red…</div>}
      {/* Luz ambiental Apple Aura */}


      {/* ============================================================== */}
      {/* 1. BARRA SUPERIOR MINIMALISTA ESTILO PLANTIX                   */}
      {/* ============================================================== */}
      <header className="w-full max-w-[1320px] sticky top-3 z-40 px-4 sm:px-6 lg:px-8">
        <div className="ag-topbar rounded-[20px] px-3.5 py-2.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="relative w-9 h-9 rounded-xl overflow-hidden shadow border border-[#0B3D24]/12 bg-[#0B3D24] flex-shrink-0">
              <img 
                src="/icons/logo/agrotec-icono-192.webp" 
                alt="Logo oficial de Agrotec"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="font-display font-semibold text-xl tracking-tight leading-none">Agrotec</h1>
              </div>
              <p className="text-[11px] text-[#68796D] font-medium mt-0.5 hidden sm:block">Clínica IA &amp; fitosanidad</p>
            </div>
          </div>

          <nav aria-label="Herramientas Agrotec" className="hidden lg:flex items-center gap-1 bg-white/60 border border-[#0B3D24]/10 rounded-full p-1">
            {([['inicio','Inicio'],['scan','Escanear'],['cultivos','Cultivos'],['agronomo','Agrónomo']] as const).map(([id,label]) => (
              <button key={id} type="button" onClick={() => { setMobileTab(id); document.getElementById('herramienta')?.scrollIntoView({ behavior: 'smooth' }); }}
                className={`px-4 py-2 rounded-full text-[13px] font-bold transition-all ${mobileTab === id ? 'bg-[#0B3D24] text-white shadow' : 'text-[#43584A] hover:text-[#0B6B34]'}`}>{label}</button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <PilotSeal />
          </div>
        </div>
      </header>

      {/* ============================================================== */}
      {/* 2. VISTA PRINCIPAL: AGRICULTOR (ESTILO PLANTIX TOP UX)         */}
      {/* ============================================================== */}
      {/* ================= HERO EDITORIAL + HERRAMIENTA ================= */}
      <div className="w-full max-w-[1320px] px-4 sm:px-6 lg:px-8 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_560px] gap-6 lg:gap-10 xl:gap-16 items-start">
        <section className={`min-w-0 pt-5 lg:pt-12 lg:sticky lg:top-24 ${mobileTab !== 'inicio' ? 'hidden lg:block' : ''}`}>
          <p className="ag-in flex items-center gap-2.5 text-[10px] sm:text-[11px] font-bold tracking-[0.18em] sm:tracking-[0.24em] uppercase text-[#0B6B34]">
            <GuineaFlag className="ag-hero-flag" />
            Guinea Ecuatorial · Bioko — Río Muni
            <span className="hidden sm:block h-px flex-1 bg-[#0B3D24]/20" aria-hidden="true" />
            <span className="hidden sm:block ag-mono normal-case tracking-normal text-[#68796D]">Nº 01 / Fitosanidad</span>
          </p>
          <h2 className="ag-in ag-in-1 font-display font-semibold text-[40px] leading-[0.98] sm:text-6xl xl:text-[86px] tracking-[-0.02em] text-[#0C2417] mt-4">
            La clínica de tu cultivo, <em className="italic font-medium text-[#0B6B34]">en el bolsillo.</em>
          </h2>
          <p className="ag-in ag-in-2 text-[15px] sm:text-[17px] leading-[1.65] text-[#43584A] mt-4 sm:mt-5 max-w-[34rem]">
            Fotografía la hoja o el fruto enfermo y Agrotec identifica la plaga, su severidad
            y el tratamiento exacto para tu mochila de 15 litros<span className="hidden sm:inline"> — pensado para el cacao de Bioko, la yuca, el plátano, el café y la palma de nuestras fincas</span>.
          </p>
          <div className="ag-in ag-in-3 flex flex-wrap items-center gap-2.5 sm:gap-3 mt-5 sm:mt-7">
            <button type="button" onClick={() => { setMobileTab('scan'); document.getElementById('herramienta')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
              className="ag-cta inline-flex items-center gap-2.5 rounded-full bg-[#0B3D24] hover:bg-[#00732F] text-white font-bold text-sm pl-6 pr-2 py-2 shadow-xl shadow-[#0B3D24]/25 active:scale-[.98] transition-all">
              <ScanLine className="w-[18px] h-[18px]" /> Escanear mi cultivo <span className="w-9 h-9 rounded-full bg-[#C6F16D] text-[#0B3D24] flex items-center justify-center"><ArrowRight className="w-4 h-4" /></span>
            </button>
            <button type="button" onClick={() => { document.getElementById('herramienta')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); handleLoadDemoImage(); }}
              className="inline-flex items-center gap-2 rounded-full ios-glass font-bold text-sm px-5 py-3 sm:px-6 sm:py-3.5 text-[#0C2417] active:scale-[.98] transition-all">
              Probar con muestra de cacao <ArrowRight className="w-4 h-4 text-[#0B6B34]" />
            </button>
          </div>

          <figure className="ag-in ag-in-4 relative mt-10 rounded-[30px] overflow-hidden shadow-2xl shadow-[#0B3D24]/30 border border-white/60 hidden sm:block">
            <img src="/v4/manos-hoja.jpg" alt="Manos sosteniendo una hoja a contraluz en una parcela" className="w-full sm:h-72 lg:h-[340px] object-cover scale-[1.02]" />
            <div className="ag-scanline" aria-hidden="true" />
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#082616]/70 to-transparent" aria-hidden="true" />
            <figcaption className="absolute left-4 bottom-4 glass-dark rounded-2xl px-4 py-3 flex lg:hidden xl:flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center"><Leaf className="w-5 h-5" /></span>
              <span>
                <span className="block text-[13px] font-bold leading-tight">Parcela real, luz real</span>
                <span className="block text-[11px] text-white/80">Revisa el envés de la hoja tras la lluvia</span>
              </span>
            </figcaption>
            <span className="absolute right-4 top-4 glass-dark rounded-full px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5">
              <AudioLines className="w-3.5 h-3.5" /> Diagnóstico con voz
            </span>
            <figcaption className="absolute right-4 bottom-4 w-[248px] ag-result-card rounded-[20px] p-4 hidden lg:block">
              <p className="ag-mono text-[9px] uppercase tracking-[0.18em] text-[#68796D]">Muestra analizada · Cacao</p>
              <p className="font-display font-semibold text-[19px] leading-tight mt-1.5">Antracnosis del cacao</p>
              <p className="text-[11px] italic text-[#68796D]">Colletotrichum gloeosporioides</p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span className="rounded-full bg-[#DDEBDD] text-[#1E5B3A] px-2.5 py-1">Confianza alta</span>
                <span className="rounded-full bg-[#FBF0DC] text-[#8A4B1F] px-2.5 py-1">Severidad leve · focal</span>
              </div>
              <p className="text-[11px] text-[#6F6257] mt-2.5 leading-relaxed">Confírmalo en otra hoja antes de tratar toda la parcela.</p>
            </figcaption>
          </figure>

          <dl className="hidden sm:grid grid-cols-3 mt-7 max-w-xl border-y border-[#0B3D24]/15 divide-x divide-[#0B3D24]/15">
            {[
              ['6', 'cultivos prioritarios GE'],
              ['15 L', 'dosis exacta por mochila'],
              ['48 h', 'ventana de intervención'],
            ].map(([n, l]) => (
              <div key={l} className="px-4 py-4 first:pl-0">
                <dt className="sr-only">{l}</dt>
                <dd className="font-display text-3xl sm:text-4xl font-semibold text-[#0B3D24] leading-none tracking-tight">{n}</dd>
                <dd className="text-[11px] font-medium text-[#68796D] mt-1.5 leading-snug">{l}</dd>
              </div>
            ))}
          </dl>

          <div className="hidden lg:block mt-10">
            <h3 className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#68796D]">Índice de cultivos</h3>
            <ul className="mt-3 divide-y divide-[#0B3D24]/10 border-y border-[#0B3D24]/10">
              {CROP_CATEGORIES.map((crop, i) => {
                const Icon = CROP_ICONS[crop.id] || Sprout;
                return (
                  <li key={crop.id}>
                    <button type="button" onClick={() => { setSelectedCrop(crop.id); setGuideCrop(crop.id); setMobileTab('cultivos'); document.getElementById('herramienta')?.scrollIntoView({ behavior: 'smooth' }); }}
                      className={`group w-full flex items-center gap-4 py-3.5 text-left transition-all hover:pl-2 ${selectedCrop === crop.id ? 'pl-2' : ''}`}>
                      <span className="font-display italic text-[#B46A28] w-7">{String(i + 1).padStart(2, '0')}</span>
                      <span className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-colors ${selectedCrop === crop.id ? 'bg-[#0B3D24] text-[#C6F16D]' : 'bg-[#E2F1DC] text-[#0B6B34] group-hover:bg-[#0B3D24] group-hover:text-white'}`}><Icon className="w-5 h-5" /></span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-bold text-[15px]">{crop.name}</span>
                        <span className="block text-xs text-[#68796D] truncate">{crop.tip}</span>
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-[#68796D] group-hover:text-[#0B6B34] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <div id="herramienta" className="min-w-0 scroll-mt-24 lg:pt-12 w-full max-w-xl mx-auto lg:max-w-none">
      {true && (
        <main className="w-full flex flex-col gap-3">

          {/* ========================================================== */}
          {/* TAB 1: ESCANEAR (CÁMARA INMEDIATA, RETÍCULA & DOSSIER)     */}
          {/* ========================================================== */}
          {mobileTab === 'scan' && (
            <div className="flex flex-col gap-3">
              <div className="ag-readout flex items-center justify-between gap-3 px-1" aria-live="polite">
                <span className="flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${isScanning ? 'bg-[#B46A28] animate-pulse' : 'bg-[#00732F]'}`} aria-hidden="true" />
                {isScanning ? 'Analizando muestra…' : diagnosticResult ? 'Dossier listo' : 'Instrumento listo'}</span>
                <span className="truncate">{CROP_CATEGORIES.find((c) => c.id === selectedCrop)?.name} · {PLANT_ORGANS.find((o) => o.id === selectedOrgan)?.name}</span>
              </div>
              {/* SELECTOR HORIZONTAL DE CULTIVOS (PLANTIX CHIPS) */}
              {!diagnosticResult && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold text-[#43584A] flex items-center gap-1">
                      <Leaf className="w-3.5 h-3.5 text-[#0E7A3C]" />
                      Cultivo a examinar:
                    </span>
                    <span className="text-[10px] text-[#0E7A3C] font-medium">Desliza →</span>
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {CROP_CATEGORIES.map((crop) => {
                      const isSelected = selectedCrop === crop.id;
                      return (
                        <button
                          key={crop.id}
                          type="button"
                          onClick={() => setSelectedCrop(crop.id)}
                          className={`flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-full border transition-all text-xs ${
                            isSelected
                              ? 'ag-chip-on border-[#0B3D24] font-bold shadow-lg shadow-[#0B3D24]/25'
                              : 'bg-white/60 border-[#0B3D24]/10 text-[#68796D] hover:text-[#0B5A2E]'
                          }`}
                        >
                          {(() => { const Icon = CROP_ICONS[crop.id] || Sprout; return <Icon className="w-4 h-4" />; })()}
                          <span className="truncate">{crop.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Micro-pills de Órgano botánico */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
                    <span className="text-[10px] text-[#68796D] flex-shrink-0 px-1">Órgano:</span>
                    {PLANT_ORGANS.map((organ) => {
                      const isSelected = selectedOrgan === organ.id;
                      return (
                        <button
                          key={organ.id}
                          type="button"
                          onClick={() => setSelectedOrgan(organ.id)}
                          className={`flex-shrink-0 px-2.5 py-1 rounded-full text-[10px] border transition-all flex items-center gap-1 ${
                            isSelected
                              ? 'ag-chip-on border-[#0B3D24] font-bold'
                              : 'bg-white/70 border-[#0B3D24]/10 text-[#68796D] hover:text-[#22392B]'
                          }`}
                        >
                          {(() => { const Icon = ORGAN_ICONS[organ.id] || Leaf; return <Icon className="w-3.5 h-3.5" />; })()}
                          <span>{organ.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* VISOR ÓPTICO DE CÁMARA & RETÍCULA INTELIGENTE (PLANTIX FRONT-AND-CENTER) */}
              {!diagnosticResult && (
                <div className="ag-instrument relative rounded-[30px] overflow-hidden p-4 sm:p-5 flex flex-col items-center justify-center min-h-[300px]">
                  {/* Viewfinder brackets */}
                  <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-[#C6F16D] rounded-tl-xl pointer-events-none" />
                  <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-[#C6F16D] rounded-tr-xl pointer-events-none" />
                  <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-[#C6F16D] rounded-bl-xl pointer-events-none" />
                  <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-[#C6F16D] rounded-br-xl pointer-events-none" />

                  {imagePreview ? (
                    <div className="relative w-full flex flex-col items-center">
                      <div className="relative w-full max-h-[290px] rounded-2xl overflow-hidden border border-[#0B3D24]/12 shadow-2xl bg-black">
                        <img
                          src={imagePreview}
                          alt="Muestra botánica cargada"
                          className="w-full h-full max-h-[290px] object-cover object-center"
                        />
                        {isScanning && (
                          <div className="absolute inset-0 bg-emerald-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
                            <div className="w-12 h-12 rounded-full border-4 border-emerald-400/20 border-t-emerald-400 animate-spin" />
                            <div className="text-center px-4">
                              <p className="text-sm font-extrabold text-white">
                                Diagnosticando patología tropical...
                              </p>
                              <p className="text-[11px] text-white/70 mt-0.5">
                                Calculando severidad y receta fitosanitaria
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      {photoWarnings.length>0 && <div className="mt-3 w-full rounded-2xl bg-[#FBF0DC] border border-[#C98A2D]/50 text-[#8A4B1F] text-[13px] font-semibold px-4 py-3 space-y-1">{photoWarnings.map((w,i)=><p key={i}>⚠ {w}</p>)}<p className="font-normal">Puedes analizarla igual o repetir la foto.</p></div>}
                      {!isScanning && (
                        <button
                          onClick={() => {
                            setPhotoWarnings([]);
                            setImagePreview(null);
                            setImageFile(null);
                            setDiagnosticResult(null);
                            setIsDemoMode(false);
                          }}
                          className="mt-2.5 text-xs text-white/70 hover:text-white flex items-center gap-1 underline underline-offset-4"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Cambiar fotografía
                        </button>
                      )}
                    </div>
                  ) : (
                    /* Shutter Plantix: Acción instantánea */
                    <div className="flex flex-col items-center text-center gap-3.5 py-2 z-10 w-full max-w-[430px]">
                      <div className="relative w-full rounded-[22px] overflow-hidden shadow-xl border border-white/70">
                        <img src="/sample-cacao.jpg" alt="Hoja de cacao de muestra" className="w-full h-44 sm:h-52 object-cover" />
                        <div className="ag-scanline" aria-hidden="true" />
                        <span className="absolute left-3 bottom-3 glass-dark rounded-full px-3 py-1 text-[10px] font-bold">Retícula de análisis</span>
                        <span className="absolute right-3 top-3 glass-dark rounded-full px-2.5 py-1 ag-mono text-[9px] uppercase tracking-[0.14em]">Muestra · Cacao</span>
                      </div>

                      <div>
                        <h3 className="font-display font-semibold text-[22px] leading-tight text-white">Enfoca la hoja o el fruto enfermo</h3>
                        <p className="text-[12px] text-white/70 mt-1 leading-relaxed">Centra la lesión en la retícula, con buena luz natural. Sin sombras duras.</p>
                      </div>

                      {/* Disparadores principales */}
                      <div className="flex flex-col gap-2 w-full pt-1">
                        <label className="w-full flex items-center justify-center gap-2 py-4 px-4 rounded-2xl bg-[#C6F16D] hover:bg-[#D4F98A] text-[#0B3D24] font-black text-sm shadow-xl shadow-black/30 cursor-pointer active:scale-[.98] transition-all">
                          <Camera className="w-5 h-5" />
                          <span>Tomar Fotografía</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={handleImageCapture}
                            className="hidden"
                          />
                        </label>

                        <label className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs border border-white/20 cursor-pointer active:scale-[.98] transition-all">
                          <span>Subir de Galería</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageCapture}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {/* 1-Tap Demo Sample */}
                      <button
                        onClick={handleLoadDemoImage}
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#C6F16D] hover:text-white underline underline-offset-4 pt-0.5"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#B46A28]" />
                        <span>Probar con muestra de Cacao (Demo instantánea)</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Botón de análisis manual si se subió foto manualmente */}
              {imagePreview && !diagnosticResult && (
                <button
                  onClick={handleAnalyzePlant}
                  disabled={isScanning}
                  className="w-full py-3.5 rounded-2xl font-black text-xs bg-[#0B3D24] hover:bg-[#00732F] text-white shadow-xl shadow-emerald-500/25 border border-[#0B3D24]/15 flex items-center justify-center gap-2 hover:opacity-95 active:scale-98 transition-all disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 text-emerald-950" />
                  <span>Ejecutar Diagnóstico Fitosanitario con IA</span>
                </button>
              )}

              {/* COMPUERTA ANTI-FICCIÓN: abstención o no-es-planta, sin
                  enfermedad, sin tratamiento y sin dosis de relleno. */}
              {diagnosticResult && diagnosticResult.diagnosis_status && diagnosticResult.diagnosis_status !== 'diagnostico' && (
                <section className="ag-dossier rounded-[26px] p-4 sm:p-5 space-y-3 animate-in fade-in slide-in-from-bottom-3 duration-300">
                  <h3 className="text-base font-black text-[#0C2417] leading-tight">
                    {diagnosticResult.condition_detected || 'No puedo asegurarlo'}
                  </h3>
                  <p className="text-[12px] text-[#43584A] leading-relaxed">{diagnosticResult.description}</p>
                  {Array.isArray(diagnosticResult.crop_candidates) && diagnosticResult.crop_candidates.length > 0 && (
                    <p className="text-[11px] text-[#68796D]">
                      Candidatos sin confirmar: {diagnosticResult.crop_candidates.map((c: any) => c.crop).join(' · ')}
                    </p>
                  )}
                  {Array.isArray(diagnosticResult.next_steps) && diagnosticResult.next_steps.length > 0 && (
                    <ul className="text-[12px] text-[#43584A] space-y-1 list-disc pl-4">
                      {diagnosticResult.next_steps.map((step: string, i: number) => <li key={i}>{step}</li>)}
                    </ul>
                  )}
                  <button
                    onClick={() => { setImagePreview(null); setImageFile(null); setDiagnosticResult(null); setIsDemoMode(false); }}
                    className="w-full py-3 px-4 rounded-xl bg-[#0B3D24] text-white font-bold text-xs transition-all active:scale-95"
                  >
                    Repetir foto
                  </button>
                </section>
              )}

              {/* DOSSIER CLÍNICO AGRONÓMICO (BENCHMARK TOP 10) */}
              {diagnosticResult && (!diagnosticResult.diagnosis_status || diagnosticResult.diagnosis_status === 'diagnostico') && (
                <section className="ag-dossier rounded-[26px] p-4 sm:p-5 space-y-3.5 animate-in fade-in slide-in-from-bottom-3 duration-300">
                  {/* Encabezado clínico */}
                  <div className="flex items-start justify-between gap-3 border-b border-[#0B3D24]/10 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-11 h-11 rounded-2xl bg-[#0B3D24] text-white flex items-center justify-center shadow-lg flex-shrink-0"><ShieldCheck className="w-6 h-6" /></div>
                      <div>
                        <span className="text-[9px] font-extrabold text-[#0E7A3C] uppercase tracking-widest">
                          Dossier Fitosanitario GE
                        </span>
                        <h3 className="text-base font-black text-[#0C2417] leading-tight">
                          {diagnosticResult.crop_detected}
                        </h3>
                        <p className="text-[11px] italic text-[#68796D]">
                          {diagnosticResult.scientific_name || ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#DDEBDD] text-[#1E5B3A] border border-[#1E5B3A]/25">
                        Confianza {(diagnosticResult.confidence ?? 0) >= 0.85 ? 'alta' : (diagnosticResult.confidence ?? 0) >= 0.6 ? 'media' : 'baja'}
                      </span>
                      <p className="text-[9px] text-[#68796D] font-mono mt-0.5">
                        {diagnosticResult.organ_analyzed || 'Muestra campo'}
                      </p>
                    </div>
                  </div>

                  {/* Patología y Categoría */}
                  <div className="bg-[#F0F4EA] rounded-2xl p-3.5 border border-[#0B3D24]/10 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-1.5">
                      {(() => {
                        const badge = getPathogenBadge(diagnosticResult.pathogen_category || 'abiotic');
                        return (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.color}`}>
                            <Bug className="w-3.5 h-3.5" />
                            <span>{badge.label}</span>
                          </span>
                        );
                      })()}

                      {(() => {
                        const sev = getSeverityBadge(diagnosticResult.severity_level || diagnosticResult.severity || 'moderate');
                        return (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${sev.color}`}>
                            {sev.label}
                          </span>
                        );
                      })()}
                    </div>

                    <div>
                      <h4 className="text-sm font-extrabold text-[#0C2417]">
                        {diagnosticResult.condition_detected}
                      </h4>
                      {diagnosticResult.pathogen_scientific && (
                        <p className="text-[11px] italic text-[#0E7A3C]">
                          Agente causal: {diagnosticResult.pathogen_scientific}
                        </p>
                      )}
                      <p className="text-[11px] text-[#43584A] leading-relaxed pt-1">
                        {diagnosticResult.description}
                      </p>
                      <LiveVoice context={`${diagnosticResult.crop_detected}. ${diagnosticResult.condition_detected}. ${diagnosticResult.description}`} />
                      <VoiceTts text={`${diagnosticResult.crop_detected}. ${diagnosticResult.condition_detected}. ${diagnosticResult.description}`} />
                    </div>

                    {/* Medidor visual de daño foliar */}
                    <div className="pt-2 border-t border-[#0B3D24]/10 space-y-1">
                      <div className="flex justify-between text-[10px] font-semibold text-[#43584A]">
                        <span>Área Foliar Dañada (% DLA):</span>
                        <span className="font-bold text-[#B46A28]">{diagnosticResult.severity_percentage ?? 0}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#EAF1E6] rounded-full overflow-hidden border border-[#0B3D24]/10">
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${
                            (diagnosticResult.severity_percentage ?? 0) > 30 
                              ? 'bg-red-500' 
                              : (diagnosticResult.severity_percentage ?? 0) > 15 
                              ? 'bg-amber-500' 
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, diagnosticResult.severity_percentage ?? 0))}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Diagnósticos Diferenciales */}
                  {diagnosticResult.differential_diagnoses && diagnosticResult.differential_diagnoses.length > 0 && (
                    <div className="bg-white/60 rounded-2xl p-2.5 border border-[#0B3D24]/8 space-y-1 text-xs">
                      <p className="font-bold text-[#43584A] flex items-center gap-1.5 text-[11px]">
                        <HelpCircle className="w-3.5 h-3.5 text-[#0072CE]" />
                        Descarte Diferencial:
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {diagnosticResult.differential_diagnoses.map((diff: any, idx: number) => (
                          <span key={idx} className="bg-[#F0F4EA] text-[#43584A] px-2 py-0.5 rounded-lg border border-[#0B3D24]/10 text-[10px]">
                            {diff.condition} ({(diff.probability * 100).toFixed(0)}%)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Síntomas verificados */}
                  {diagnosticResult.symptoms && (
                    <div className="bg-white/60 rounded-2xl p-3 border border-[#0B3D24]/8 space-y-1 text-xs">
                      <p className="font-bold text-[#0B6B34] flex items-center gap-1.5 text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0E7A3C]" />
                        Síntomas Característicos:
                      </p>
                      {Array.isArray(diagnosticResult.symptoms) ? (
                        <ul className="list-disc list-inside text-[#43584A] space-y-0.5 pl-1 text-[11px]">
                          {diagnosticResult.symptoms.map((sym: string, i: number) => (
                            <li key={i}>{sym}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[#43584A] pl-1 leading-relaxed text-[11px]">
                          {String(diagnosticResult.symptoms)}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Plan de Tratamiento Dual */}
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#0E7A3C] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        Tratamiento Recomendado:
                      </h4>

                      <div className="flex bg-[#EEF3E9] p-0.5 rounded-xl border border-[#0B3D24]/10 text-[10px]">
                        <button
                          onClick={() => setTreatmentStrategy('organic')}
                          className={`px-2 py-1 rounded-lg font-bold transition-all ${
                            treatmentStrategy === 'organic'
                              ? 'bg-emerald-600 text-[#0C2417] shadow'
                              : 'text-[#68796D] hover:text-[#0B5A2E]'
                          }`}
                        >
                          Casero / Bio
                        </button>
                        <button
                          onClick={() => setTreatmentStrategy('chemical')}
                          className={`px-2 py-1 rounded-lg font-bold transition-all ${
                            treatmentStrategy === 'chemical'
                              ? 'bg-sky-600 text-[#0C2417] shadow'
                              : 'text-[#68796D] hover:text-[#0B5A2E]'
                          }`}
                        >
                          Químico
                        </button>
                      </div>
                    </div>

                    {/* Estrategia 1: Casero */}
                    {treatmentStrategy === 'organic' && (
                      <div className="bg-gradient-to-r from-[#E7F2E4] to-[#DDEED6] border border-[#00732F]/25 rounded-2xl p-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <p className="font-extrabold text-[#0B6B34] text-xs">
                            {diagnosticResult.treatments?.organic_home?.title || 'Remedio Agroecológico'}
                          </p>
                          <span className="text-[9px] font-bold bg-[#E2F1DC] text-[#0B6B34] px-2 py-0.5 rounded-full border border-[#00732F]/35">
                            {diagnosticResult.treatments?.organic_home?.cost_estimate || '0 FCFA'}
                          </span>
                        </div>
                        <p className="text-[#22392B] text-[11px] leading-relaxed">
                          {diagnosticResult.treatments?.organic_home?.recipe || diagnosticResult.treatments?.biological || 'Sin receta casera indicada para este caso.'}
                        </p>
                        <div className="bg-[#F0F4EA] p-2 rounded-xl border border-[#00732F]/18 text-[10px] text-[#0B6B34] flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5 text-[#0E7A3C] flex-shrink-0" />
                          <span>
                            <strong>Dosis Mochila 15L:</strong> {diagnosticResult.treatments?.organic_home?.dosage_backpack_15L || 'Sin dosis indicada'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Estrategia 2: Fitosanitario Comercial */}
                    {treatmentStrategy === 'chemical' && (
                      <div className="bg-gradient-to-r from-[#E8F1FA] to-[#EEF2FB] border border-[#0072CE]/30 rounded-2xl p-3 text-xs space-y-2">
                        <div>
                          <span className="text-[9px] uppercase font-bold text-[#0072CE] tracking-wider">
                            Materia Activa Recomendada
                          </span>
                          <p className="font-extrabold text-[#0C2417] text-xs">
                            {diagnosticResult.treatments?.chemical_commercial?.active_ingredient || 'Sin recomendación química para este caso'}
                          </p>
                        </div>

                        {/* Calculadora en el reporte */}
                        <div className="bg-[#EAF1E6] rounded-xl p-2.5 border border-[#0072CE]/30 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#22392B] text-[11px] flex items-center gap-1">
                              <Droplets className="w-3.5 h-3.5 text-[#0072CE]" />
                              Mochilas de 15 Litros:
                            </span>
                            <div className="flex items-center gap-1.5 bg-white/75 px-2 py-0.5 rounded-lg">
                              <button
                                onClick={() => setBackpackCount(Math.max(1, backpackCount - 1))}
                                className="text-xs font-black text-[#0072CE] hover:text-[#0B5A2E] px-1"
                              >
                                -
                              </button>
                              <span className="font-mono font-bold text-[#0C2417] text-xs">{backpackCount} ({backpackCount * 15}L)</span>
                              <button
                                onClick={() => setBackpackCount(backpackCount + 1)}
                                className="text-xs font-black text-[#0072CE] hover:text-[#0B5A2E] px-1"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                            <div className="bg-white/60 p-1.5 rounded-lg">
                              <p className="text-[#68796D]">Dosis Producto:</p>
                              <p className="font-bold text-[#0B5FA5]">
                                {diagnosticResult.treatments?.chemical_commercial?.dosage_backpack_15L || 'Sin dosis química indicada'}
                              </p>
                            </div>
                            <div className="bg-white/60 p-1.5 rounded-lg">
                              <p className="text-[#68796D]">Cobertura estimada:</p>
                              <p className="font-bold text-[#0B5FA5]">
                                {diagnosticResult.treatments?.chemical_commercial?.coverage_estimate || 'Confirmar en la etiqueta del producto'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Plazos de Seguridad */}
                    <div className="bg-[#FBF0DC] border border-[#B46A28]/35 rounded-2xl p-2.5 text-xs space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[#9A5B12] font-extrabold text-[11px]">
                        <ShieldAlert className="w-3.5 h-3.5 text-[#B46A28]" />
                        <span>Seguridad Fitosanitaria:</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                        <div className="bg-[#F0F4EA] p-1.5 rounded-lg border border-[#B46A28]/25">
                          <p className="text-[#68796D]">Plazo Carencia (PHI):</p>
                          <p className="font-bold text-[#0C2417]">
                            {diagnosticResult.treatments?.safety?.phi_days ?? '—'} Días antes cosecha
                          </p>
                        </div>
                        <div className="bg-[#F0F4EA] p-1.5 rounded-lg border border-[#B46A28]/25">
                          <p className="text-[#68796D]">Reentrada (REI):</p>
                          <p className="font-bold text-[#0C2417]">
                            {diagnosticResult.treatments?.safety?.rei_hours ?? '—'} Horas restringidas
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {(diagnosticResult.confidence ?? 1) < 0.7 && (
                    <div className="rounded-2xl bg-[#FBF0DC] border border-[#C98A2D]/50 px-4 py-3 text-[13px] text-[#8A4B1F] font-semibold">
                      Confianza baja: haz una segunda foto del envés de la hoja (la parte de abajo) y compárala antes de aplicar tratamiento químico.
                    </div>
                  )}
                  {!isDemoMode && history[0] && (
                    <div className="rounded-2xl bg-[#FFFCF5] border border-[#E4D9C8] px-4 py-3.5">
                      <p className="font-bold text-sm flex items-center gap-2"><CalendarDays className="w-4 h-4 text-[#1E5B3A]"/> Plan de seguimiento guardado</p>
                      <ul className="mt-2 space-y-1.5 text-[13px] text-[#6F6257]">
                        {history[0].tasks.map((t:any,i:number)=>(<li key={i} className="flex justify-between gap-3"><span>{t.label}</span><span className="font-semibold text-[#241A12] whitespace-nowrap">{new Date(t.due).toLocaleDateString('es-ES',{day:'numeric',month:'short'})}</span></li>))}
                      </ul>
                      <button type="button" onClick={()=>setMobileTab('inicio')} className="mt-2.5 text-[13px] font-bold text-[#1E5B3A] underline underline-offset-4">Ver en Mis plantas (Inicio)</button>
                    </div>
                  )}
                  {/* Acciones */}
                  <div className="flex flex-col sm:flex-row items-center gap-2 pt-2 border-t border-[#0B3D24]/10">
                    <button
                      onClick={handleShareWhatsApp}
                      className="w-full sm:flex-1 py-3 px-3 rounded-xl bg-[#1FA855] hover:bg-[#178A44] text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Enviar a WhatsApp (Segunda Opinión)</span>
                    </button>

                    <button
                      onClick={() => {
                        setImagePreview(null);
                        setImageFile(null);
                        setDiagnosticResult(null);
                        setIsDemoMode(false);
                      }}
                      className="w-full sm:w-auto py-3 px-4 rounded-xl bg-white/75 hover:bg-[#EAF1E6] border border-[#0B3D24]/10 text-[#0C2417] font-bold text-xs transition-all active:scale-95"
                    >
                      Nuevo Escaneo
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ========================================================== */}
          {/* TAB 2: CALCULADORA RÁPIDA DE MOCHILAS 15L                  */}
          {/* ========================================================== */}
          {mobileTab === 'cultivos' && (
            <div className="flex flex-col gap-3">
              <div className="px-1 pt-1">
                <h2 className="text-[28px] leading-tight font-bold tracking-tight">Cultivos de Guinea</h2>
                <p className="text-sm text-[#6F6257] mt-0.5">18 fichas de campo, buscables y disponibles sin conexión.</p>
              </div>
              {!lowData && <figure className="relative rounded-[28px] overflow-hidden shadow-xl">
                <img src="/v4/cacao-bosque.jpg" alt="Mazorcas de cacao en el árbol" className="w-full h-40 object-cover" />
                <figcaption className="absolute left-4 bottom-4 glass-dark rounded-2xl px-4 py-2.5 text-[13px] font-bold">Mi parcela · {province}</figcaption>
              </figure>}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-[18px] bg-[#EFE7D8]" role="tablist" aria-label="Guía o calculadora">
                <button type="button" onClick={()=>setCultivosView('guia')} className={`min-h-[48px] rounded-[14px] font-bold text-sm ${cultivosView==='guia'?'bg-[#FFFCF5] shadow text-[#241A12]':'text-[#6F6257]'}`}>Guía de plagas</button>
                <button type="button" onClick={()=>setCultivosView('calc')} className={`min-h-[48px] rounded-[14px] font-bold text-sm ${cultivosView==='calc'?'bg-[#FFFCF5] shadow text-[#241A12]':'text-[#6F6257]'}`}>Mochila {backpackSize} L</button>
              </div>
            </div>
          )}
          {mobileTab === 'cultivos' && cultivosView === 'calc' && (
            <div className="flex flex-col gap-3">
              <section className="ios-glass rounded-3xl p-4 border border-[#00732F]/20 shadow-xl space-y-3.5 bg-gradient-to-br from-emerald-950/30 via-white/70 to-white/80">
                <div className="flex items-start justify-between gap-2 border-b border-[#0B3D24]/10 pb-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-8 h-8 rounded-xl bg-[#0B3D24] text-white flex items-center justify-center"><Droplets className="w-4.5 h-4.5 w-[18px] h-[18px]" /></span>
                      <h3 className="font-extrabold text-sm text-[#0C2417]">Calculadora de Mochilas ({backpackSize} Litros)</h3>
                    </div>
                    <p className="text-[11px] text-[#43584A]">
                      Dosificación exacta calibrada para pulverizadores de espalda en Guinea Ecuatorial
                    </p>
                  </div>
                  <span className="text-[9px] font-bold bg-[#E2F1DC] text-[#0B6B34] border border-[#00732F]/25 px-2 py-0.5 rounded-full flex-shrink-0">
                    Uso en Finca
                  </span>
                </div>

                {/* Selector de Producto */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-[#43584A]">Selecciona el tratamiento fitosanitario:</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'cobre', name: 'Oxicloruro Cobre', sub: 'Fungicida Cacao/Café', icon: FlaskConical },
                      { id: 'neem', name: 'Aceite de Neem / Jabón', sub: 'Insecticida Bio Plagas', icon: Leaf },
                      { id: 'bordeles', name: 'Caldo Bordelés', sub: 'Cobre + Cal tradicional', icon: Beaker },
                      { id: 'foliar', name: 'Abono Foliar NPK', sub: 'Vigorizante Foliar', icon: Sprout },
                    ].map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => setCalcProduct(prod.id as any)}
                        className={`p-2 rounded-xl text-left border transition-all ${
                          calcProduct === prod.id
                            ? 'bg-emerald-500/25 border-[#0E7A3C] text-[#0C2417] shadow'
                            : 'bg-white/60 border-[#0B3D24]/10 text-[#68796D] hover:text-[#0B5A2E]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <prod.icon className="w-4 h-4 text-[#0B6B34]" />
                          <p className="font-bold text-[11px] text-[#0C2417] leading-tight truncate">{prod.name}</p>
                        </div>
                        <p className="text-[9px] text-[#43584A] truncate mt-0.5">{prod.sub}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Contador de Mochilas y Cálculos */}
                <div className="bg-[#EEF3E9] rounded-2xl p-3.5 border border-[#0B3D24]/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#22392B]">
                      ¿Cuántas mochilas vas a preparar?
                    </span>
                    <div className="flex items-center gap-2 bg-white/75 px-2.5 py-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setCalcBackpacks(Math.max(1, calcBackpacks - 1))}
                        className="text-base font-black text-[#0E7A3C] hover:text-[#0B5A2E] px-1 leading-none"
                      >
                        -
                      </button>
                      <span className="font-mono font-bold text-[#0C2417] text-xs">
                        {calcBackpacks} {calcBackpacks === 1 ? 'mochila' : 'mochilas'} ({calcBackpacks * backpackSize}L)
                      </span>
                      <button
                        type="button"
                        onClick={() => setCalcBackpacks(calcBackpacks + 1)}
                        className="text-base font-black text-[#0E7A3C] hover:text-[#0B5A2E] px-1 leading-none"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Receta calculada */}
                  {(() => {
                    let doseText = '';
                    let adherenceText = `${calcBackpacks * 1} Tapón (${calcBackpacks * 10} ml) Jabón/Adherente`;
                    let approxCost = `${calcBackpacks * 1500} - ${calcBackpacks * 2500} FCFA`;
                    let coverageText = `~${calcBackpacks * 35} árboles adultos / ${calcBackpacks * 150}m²`;

                    if (calcProduct === 'cobre') {
                      doseText = `${calcBackpacks * 4} Cucharadas soperas (${calcBackpacks * 40}g de Cobre al 50%)`;
                    } else if (calcProduct === 'neem') {
                      doseText = `${calcBackpacks * 3} Tapones dosificadores (${calcBackpacks * 45}ml de extracto)`;
                      approxCost = `${calcBackpacks * 1000} FCFA`;
                    } else if (calcProduct === 'bordeles') {
                      doseText = `${calcBackpacks * 5} Cucharadas (${calcBackpacks * 50}g Sulfato + ${calcBackpacks * 50}g Cal)`;
                      approxCost = `${calcBackpacks * 800} FCFA`;
                    } else {
                      doseText = `${calcBackpacks * 2.5} Cucharadas (${calcBackpacks * 30}g soluble foliar)`;
                      approxCost = `${calcBackpacks * 1200} FCFA`;
                    }

                    return (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="bg-white/60 p-2.5 rounded-xl border border-[#0B3D24]/8">
                            <p className="text-[10px] text-[#68796D]">Dosis de Producto:</p>
                            <p className="text-xs font-bold text-[#0B6B34] mt-0.5">{doseText}</p>
                          </div>
                          <div className="bg-white/60 p-2.5 rounded-xl border border-[#0B3D24]/8">
                            <p className="text-[10px] text-[#68796D]">Adherente Antilluvia:</p>
                            <p className="text-xs font-bold text-[#0B5FA5] mt-0.5">{adherenceText}</p>
                          </div>
                        </div>

                        <div className="flex justify-between items-center text-[10px] text-[#43584A] px-1 pt-1 border-t border-[#0B3D24]/10">
                          <span>🌾 Cobertura: {coverageText}</span>
                          <span>💰 Coste estimado: {approxCost}</span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <p className="text-[10px] text-emerald-400/90 italic flex items-center gap-1 px-1">
                  💡 <span>En climas lluviosos de Guinea Ecuatorial, pulverizar temprano sin sol directo y usar boquilla cónica.</span>
                </p>
              </section>
            </div>
          )}

          {/* ========================================================== */}
          {/* TAB 3: GUÍA FITOSANITARIA DE PLAGAS GE (PLANTIX LIBRARY)    */}
          {/* ========================================================== */}
          {mobileTab === 'cultivos' && cultivosView === 'guia' && (
            <div className="flex flex-col gap-3">
              <div className="px-1">
                <h2 className="text-sm font-black text-[#0C2417] flex items-center gap-1.5">
                  <Leaf className="w-4 h-4 text-[#0E7A3C]" />
                  Biblioteca Fitosanitaria Guinea Ecuatorial
                </h2>
                <p className="text-[11px] text-[#43584A]">
                  18 fichas: síntomas, manejo agroecológico y dosis por mochila. Sin conexión también.
                </p>
              </div>

              <label className="flex items-center gap-2.5 rounded-[18px] bg-[#FFFCF5] border border-[#E4D9C8] px-4 min-h-[52px]">
                <Search className="w-5 h-5 text-[#6F6257] flex-shrink-0"/>
                <input value={guideQuery} onChange={e=>setGuideQuery(e.target.value)} placeholder="Buscar: mazorca negra, sigatoka, broca…" className="flex-1 min-w-0 bg-transparent outline-none text-[15px] font-medium placeholder:text-[#6F6257]"/>
              </label>
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Filtrar por cultivo">
                {[['todos','Todos'],...CROP_CATEGORIES.map(c=>[c.id,c.name])].map(([id,label])=>(
                  <button key={id} type="button" onClick={()=>setGuideCrop(id)} className={`flex-shrink-0 min-h-[44px] px-4 rounded-full text-[13px] font-bold whitespace-nowrap ${guideCrop===id?'bg-[#1E5B3A] text-white':'bg-[#FFFCF5] border border-[#E4D9C8] text-[#6F6257]'}`}>{label}</button>
                ))}
              </div>
              <div className="flex flex-col gap-3">
                {PEST_GUIDE_DATA.filter(pest => (guideCrop==='todos'||pest.cropId===guideCrop) && (pest.disease+' '+pest.crop+' '+pest.symptoms).toLowerCase().includes(guideQuery.trim().toLowerCase())).map((pest) => (
                  <div key={pest.id} className="ios-glass rounded-2xl p-3.5 border border-[#0B3D24]/10 space-y-2.5">
                    <div className="flex items-start justify-between gap-2 border-b border-[#0B3D24]/10 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-10 h-10 rounded-2xl bg-[#E2F1DC] text-[#0B6B34] flex items-center justify-center flex-shrink-0">{(() => { const Icon = CROP_ICONS[pest.cropId] || Sprout; return <Icon className="w-5 h-5" />; })()}</span>
                        <div>
                          <p className="text-[10px] uppercase font-bold text-[#68796D]">{pest.crop}</p>
                          <h3 className="font-extrabold text-xs text-[#0C2417] leading-tight">{pest.disease}</h3>
                        </div>
                      </div>
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${pest.typeColor} flex-shrink-0`}>
                        {pest.type}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      <p className="text-[#43584A] leading-relaxed">
                        <strong className="text-[#9A5B12]">Síntomas:</strong> {pest.symptoms}
                      </p>
                      <div className="bg-[#EDF5E9] p-2 rounded-xl border border-[#00732F]/18 text-[#0B5A2E]">
                        <strong>Manejo Agroecológico:</strong> {pest.organicRecipe}
                      </div>
                      <div className="bg-[#E8F1FA] p-2 rounded-xl border border-sky-500/20 text-[#0B5FA5]">
                        <strong>Dosis Mochila 15L:</strong> {pest.chemicalDose}
                      </div>
                      <p className="text-[10px] text-[#68796D] italic">
                        Época de riesgo: {pest.season}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCrop(pest.cropId);
                        setMobileTab('scan');
                      }}
                      className="w-full py-2 rounded-xl bg-[#E2F1DC] hover:bg-[#D8EDD2] text-[#0B6B34] font-bold text-xs border border-[#00732F]/25 flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Escanear muestra de {pest.crop}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================== */}
          {/* TAB 4: INSTALAR APP, TARJETAS PREPAGO & FAQ                */}
          {/* ========================================================== */}
          {mobileTab === 'inicio' && (
            <div className="flex flex-col gap-3">
              <div className="px-1 pt-1">
                <h2 className="text-[28px] leading-tight font-bold tracking-tight">Tu parcela, hoy</h2>
                <p className="text-sm text-[#6F6257] mt-0.5">{province} · PRO</p>
              </div>
              {!lowData && <figure className="relative rounded-[28px] overflow-hidden shadow-xl">
                <img src="/v4/parcela-lluvia.jpg" alt="Parcela tras la lluvia" className="w-full h-44 object-cover" />
                <figcaption className="absolute left-4 bottom-4 glass-dark rounded-2xl px-4 py-2.5 text-[13px] font-bold">Tras la lluvia, revisa mazorcas y envés de hojas</figcaption>
              </figure>}

              <section className="rounded-[20px] bg-[#FFFCF5] border border-[#E4D9C8] p-4 shadow-sm" aria-label="Clima y pulverización">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="font-bold text-[15px] flex items-center gap-2"><CloudRain className="w-5 h-5 text-[#1E5B3A]"/> Clima para pulverizar</h3>
                  <div className="flex gap-1" role="group" aria-label="Ciudad">
                    {WEATHER_CITIES.map((c,i)=>(<button key={c.name} type="button" onClick={()=>setWeatherCity(i)} className={`min-h-[40px] px-3 rounded-full text-[13px] font-bold ${weatherCity===i?'bg-[#1E5B3A] text-white':'bg-[#F6F1E7] text-[#6F6257]'}`}>{c.name}</button>))}
                  </div>
                </div>
                {weather ? <div className="mt-3 space-y-2">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-2xl bg-[#F6F1E7] p-3"><p className="text-xl font-bold">{Math.round(weather.rain6)}%</p><p className="text-[11px] text-[#6F6257] font-semibold">lluvia en 6 h</p></div>
                    <div className="rounded-2xl bg-[#F6F1E7] p-3"><p className="text-xl font-bold">{weather.rain48mm.toFixed(1)} mm</p><p className="text-[11px] text-[#6F6257] font-semibold">lluvia 48 h</p></div>
                    <div className="rounded-2xl bg-[#F6F1E7] p-3"><p className="text-xl font-bold">{Math.round(weather.humidity)}%</p><p className="text-[11px] text-[#6F6257] font-semibold">humedad máx. 24 h</p></div>
                  </div>
                  <p className={`rounded-2xl px-4 py-3 text-[13px] font-semibold ${weather.rain6>=50?'bg-[#FBF0DC] text-[#8A4B1F]':'bg-[#DDEBDD] text-[#1E5B3A]'}`}>
                    {weather.rain6>=50 ? 'No pulverices ahora: es probable que llueva en las próximas 6 horas y se lavaría el producto.' : 'Ventana razonable para pulverizar temprano, sin sol fuerte y con adherente antilluvia.'}
                    {weather.humidity>=85 ? ' Humedad muy alta: riesgo de hongos (sigatoka, mazorca negra); ventila y revisa.' : ''}
                  </p>
                  <p className="text-[11px] text-[#6F6257]">Fuente: Open-Meteo · {weather.city} · actualizado {new Date(weather.updated).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}{online?'':' · guardado sin conexión'}</p>
                </div> : <p className="mt-2 text-sm text-[#6F6257]">Clima no disponible ahora; se guardará la última previsión para consultarla sin conexión.</p>}
              </section>

              <section className="rounded-[20px] bg-[#FFFCF5] border border-[#E4D9C8] p-4 shadow-sm" aria-label="Mis plantas e historial">
                <h3 className="font-bold text-[15px] flex items-center gap-2"><History className="w-5 h-5 text-[#1E5B3A]"/> Mis plantas · historial y seguimiento</h3>
                {history.length===0 ? <p className="mt-2 text-sm text-[#6F6257] leading-relaxed">Aún no hay diagnósticos guardados en este teléfono. Escanea una hoja y aquí quedará su plan: aplicar hoy y revisar a los 7, 14 y 21 días.</p>
                : <ul className="mt-3 divide-y divide-[#E4D9C8]">
                  {history.slice(0,6).map((h:any,hi:number)=>(<li key={h.id} className="py-3">
                    <div className="flex gap-3">
                      {h.thumb ? <img src={h.thumb} alt="" className="w-14 h-14 rounded-2xl object-cover flex-shrink-0"/> : <span className="w-14 h-14 rounded-2xl bg-[#DDEBDD] flex items-center justify-center flex-shrink-0"><Leaf className="w-6 h-6 text-[#1E5B3A]"/></span>}
                      <div className="min-w-0">
                        <p className="font-bold text-sm leading-snug">{h.condition}</p>
                        <p className="text-[12px] text-[#6F6257]">{h.crop} · {h.province} · {new Date(h.date).toLocaleDateString('es-ES',{day:'numeric',month:'short'})}</p>
                      </div>
                    </div>
                    <ul className="mt-2 space-y-1">
                      {h.tasks.map((t:any,ti:number)=>(<li key={ti}><label className="flex items-center gap-2.5 min-h-[40px] text-[13px] cursor-pointer">
                        <input type="checkbox" checked={t.done} className="w-5 h-5 accent-[#1E5B3A]" onChange={()=>{ const copy=[...history]; copy[hi]={...h,tasks:h.tasks.map((x:any,j:number)=>j===ti?{...x,done:!x.done}:x)}; saveHistory(copy); }}/>
                        <span className={t.done?'line-through text-[#6F6257]':''}>{t.label} · {new Date(t.due).toLocaleDateString('es-ES',{day:'numeric',month:'short'})}</span>
                      </label></li>))}
                    </ul>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <span className="text-[13px] font-semibold">¿Mejoró?</span>
                      {['Sí','Igual','Peor'].map(v=>(<button key={v} type="button" onClick={()=>{ const copy=[...history]; copy[hi]={...h,improved:v}; saveHistory(copy); if(v==='Peor') notify('Si empeora, pide segunda opinión por WhatsApp o al Agrónomo con una foto nueva.'); }} className={`min-h-[40px] px-3.5 rounded-full text-[13px] font-bold ${h.improved===v?'bg-[#1E5B3A] text-white':'bg-[#F6F1E7] text-[#6F6257]'}`}>{v}</button>))}
                      <button type="button" onClick={()=>setMobileTab('scan')} className="min-h-[40px] px-3.5 rounded-full text-[13px] font-bold bg-[#DDEBDD] text-[#1E5B3A]">Foto de revisión</button>
                    </div>
                  </li>))}
                </ul>}
              </section>

              <section className="rounded-[20px] bg-[#FFFCF5] border border-[#E4D9C8] p-4 shadow-sm" aria-label="Calendario agrícola">
                <h3 className="font-bold text-[15px] flex items-center gap-2"><CalendarDays className="w-5 h-5 text-[#1E5B3A]"/> Calendario de la finca · {new Date().toLocaleDateString('es-ES',{month:'long'})}</h3>
                <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-[#43584A]">
                  {(new Date().getMonth()>=4 && new Date().getMonth()<=10
                    ? ['Época de lluvias: ronda semanal de mazorcas enfermas de cacao y deshoje de plátano.','Pulveriza solo con ventana sin lluvia de 6 h y adherente antilluvia.','Drena zonas encharcadas: la palma y la yuca sufren con el agua parada.']
                    : ['Época seca: vigila mosca blanca en hortalizas y picudo en plátano con trampas.','Prepara estacas sanas de yuca y revisa hijuelos antes de plantar.','Poda cacao y café para ventilar antes de que vuelvan las lluvias.']
                  ).map((t,i)=>(<li key={i} className="flex gap-2.5"><CheckCircle2 className="w-4.5 h-4.5 w-[18px] h-[18px] text-[#2E7D4F] flex-shrink-0 mt-0.5"/><span>{t}</span></li>))}
                </ul>
                <p className="text-[11px] text-[#6F6257] mt-2">Orientación general para Guinea Ecuatorial; ajusta a tu provincia y a tu parcela.</p>
              </section>

              <section id="ajustes" className="rounded-[20px] bg-[#FFFCF5] border border-[#E4D9C8] p-4 shadow-sm" aria-label="Ajustes">
                <h3 className="font-bold text-[15px] flex items-center gap-2"><Settings2 className="w-5 h-5 text-[#1E5B3A]"/> Ajustes de mi finca</h3>
                <div className="mt-3 space-y-3 text-sm">
                  <AuthPanel province={province} history={history}
                    onProvince={(pr)=>{setProvince(pr); localStorage.setItem('agrotec-province',pr);}}
                    onHistoryMerged={(h)=>saveHistory(h)} notify={notify} />
                  <label className="block"><span className="font-semibold text-[13px]">Provincia</span>
                    <select value={province} onChange={e=>{setProvince(e.target.value); localStorage.setItem('agrotec-province',e.target.value);}} className="mt-1 w-full min-h-[48px] rounded-2xl border border-[#E4D9C8] bg-[#F6F1E7] px-3.5 font-semibold">
                      {PROVINCES.map(pr=>(<option key={pr} value={pr}>{pr}</option>))}
                    </select></label>
                  <label className="block"><span className="font-semibold text-[13px]">Teléfono (opcional, solo para tu historial)</span>
                    <input value={phoneNumber} onChange={e=>{setPhoneNumber(e.target.value); localStorage.setItem('agrotec-phone',e.target.value);}} inputMode="tel" placeholder="+240 …" className="mt-1 w-full min-h-[48px] rounded-2xl border border-[#E4D9C8] bg-[#F6F1E7] px-3.5 font-semibold"/></label>
                  <div><span className="font-semibold text-[13px]">Tamaño de mi mochila</span>
                    <div className="flex gap-1.5 mt-1.5">{[15,16,20].map(v=>(<button key={v} type="button" onClick={()=>{setBackpackSize(v); localStorage.setItem('agrotec-backpack',String(v));}} className={`flex-1 min-h-[48px] rounded-2xl font-bold ${backpackSize===v?'bg-[#1E5B3A] text-white':'bg-[#F6F1E7] text-[#6F6257]'}`}>{v} L</button>))}</div></div>
                  <SoundSettings />
                  <label className="flex items-center justify-between gap-3 min-h-[48px] cursor-pointer"><span className="font-semibold text-[13px]">Modo datos bajos (sin fotos decorativas)</span>
                    <input type="checkbox" checked={lowData} className="w-6 h-6 accent-[#1E5B3A]" onChange={e=>{setLowData(e.target.checked); localStorage.setItem('agrotec-lowdata',e.target.checked?'1':'0');}}/></label>
                  <div className="flex gap-2 flex-wrap">
                    <button type="button" onClick={()=>setShowRedeemModal(true)} className="min-h-[48px] px-4 rounded-2xl bg-[#F6F1E7] font-bold text-[13px]">Tengo una tarjeta prepago</button>
                    <button type="button" onClick={()=>{ saveHistory([]); localStorage.removeItem('agrotec-queue'); setQueued(0); notify('Historial y fotos en cola borrados de este teléfono.'); }} className="min-h-[48px] px-4 rounded-2xl bg-[#FBE9E7] text-[#B42318] font-bold text-[13px] flex items-center gap-1.5"><Trash2 className="w-4 h-4"/> Borrar historial</button>
                  </div>
                  <p className="text-[11px] text-[#6F6257]">Como invitado, este teléfono se identifica con un código anónimo y el historial vive en tu móvil. Con tu cuenta Google, tu perfil e historial se guardan en el servidor y te siguen a cualquier teléfono.</p>
                </div>
              </section>

              {/* Tarjeta de descarga de APK */}
              <section className="relative overflow-hidden rounded-3xl ios-card p-4 border border-[#00732F]/20 shadow-xl bg-gradient-to-br from-[#EDF5E9] via-[#F4F8EF] to-white/80">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#0E7A3C]">
                        Instalador Oficial Android
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-[#0C2417] leading-tight">
                      Instala Agrotec en tu Teléfono
                    </h2>
                    <p className="text-[11px] text-[#43584A] leading-relaxed">
                      Android 3.16.22 firmada, instalación directa. En iPhone: versión 3.0.0 con SideStore (sin firma, caduca a los 7 días y se renueva gratis) en <a className="font-bold underline" href="/ios.html">la guía paso a paso</a>. O usa esta web sin instalar nada.
                    </p>

                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href="/descargas/Agrotec-3.16.22.apk"
                        download="Agrotec-3.16.22.apk"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B3D24] hover:bg-[#00732F] text-white font-bold text-xs shadow-lg transition-all active:scale-95"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Descargar APK 3.16.22 (45,7 MB)
                      </a>
                      <button
                        onClick={() => setShowQrModal(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/75 hover:bg-[#EAF1E6] text-[#22392B] text-xs font-semibold border border-[#0B3D24]/10 transition-all"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        Ver QR
                      </button>
                    </div>
                  </div>

                  <div 
                    onClick={() => setShowQrModal(true)}
                    className="cursor-pointer bg-white p-2 rounded-2xl shadow-md border-2 border-[#00732F]/35 hover:scale-105 transition-transform flex-shrink-0 flex flex-col items-center"
                    title="Toca para ampliar el QR"
                  >
                    <img 
                      src="/qr-android.svg" 
                      alt="QR descarga Android 3.16.22" 
                      className="w-16 h-16 object-contain"
                    />
                    <span className="text-[9px] font-bold text-emerald-950 mt-0.5">Escanear</span>
                  </div>
                </div>
              </section>

              {/* Perfil & Tarjetas Prepago en FCFA */}
              <div className="ios-glass rounded-2xl p-3.5 flex items-center justify-between border border-[#0B3D24]/10 shadow-lg">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EDF5E9] border border-[#00732F]/25 flex items-center justify-center text-[#0E7A3C]">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10px] text-[#68796D] font-medium">Mi finca</p>
                    <p className="text-xs font-bold text-[#22392B]">{province}{phoneNumber ? ' · ' + phoneNumber : ' · sin teléfono (opcional)'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold border ${
                    isSubscribed 
                      ? 'bg-[#E2F1DC] text-[#0B6B34] border-[#00732F]/35' 
                      : 'bg-[#FBF0DC] text-[#9A5B12] border-[#B46A28]/35'
                  }`}>
                    PRO
                  </span>
                  <button
                    onClick={() => setShowRedeemModal(true)}
                    className="text-[10px] font-bold text-[#0072CE] hover:text-[#0B5FA5] bg-[#E8F1FA] hover:bg-sky-500/20 border border-[#0072CE]/30 px-2.5 py-1 rounded-xl transition-all"
                  >
                    + Tarjeta
                  </button>
                </div>
              </div>

              {/* Preguntas Frecuentes FAQ */}
              <section className="ios-glass rounded-3xl p-4 border border-[#0B3D24]/10 shadow-xl space-y-2.5">
                <div className="flex items-center gap-2 mb-1">
                  <HelpCircle className="w-4 h-4 text-[#0E7A3C]" />
                  <h3 className="font-bold text-xs text-[#0B6B34]">
                    Preguntas Frecuentes (Guinea Ecuatorial)
                  </h3>
                </div>
                
                <details className="group bg-[#F0F4EA] rounded-xl p-3 border border-[#0B3D24]/8 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#22392B]">
                    <span>¿Cómo funciona el diagnóstico de plantas con IA?</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#68796D] shrink-0 transition duration-300 group-open:-rotate-180" />
                  </summary>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#43584A]">
                    Apunta la cámara a la zona enferma. La IA examina los síntomas frente a cientos de patologías tropicales de Bioko y Río Muni (Mazorca Negra, Monilia, Mosaico de la Yuca o Sigatoka).
                  </p>
                </details>

                <details className="group bg-[#F0F4EA] rounded-xl p-3 border border-[#0B3D24]/8 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#22392B]">
                    <span>¿Cómo se calculan las dosis en la mochila de 15L?</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#68796D] shrink-0 transition duration-300 group-open:-rotate-180" />
                  </summary>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#43584A]">
                    Agrotec calibra las dosis para mochilas pulverizadoras de espalda de 15 Litros, indicando la cantidad exacta en cucharadas soperas o tapones para evitar quemar la cosecha.
                  </p>
                </details>

                <details className="group bg-[#F0F4EA] rounded-xl p-3 border border-[#0B3D24]/8 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#22392B]">
                    <span>¿Cuánto cuesta escanear?</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#68796D] shrink-0 transition duration-300 group-open:-rotate-180" />
                  </summary>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#43584A]">
                    En Agrotec PRO los escaneos son libres y gratuitos por ahora, sin tarjeta bancaria. Si tienes una tarjeta prepago, puedes activarla en Ajustes; no la necesitas para escanear.
                  </p>
                </details>
                <details className="group bg-[#F0F4EA] rounded-xl p-3 border border-[#0B3D24]/8 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#22392B]">
                    <span>¿Funciona sin conexión en la parcela?</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#68796D] shrink-0 transition duration-300 group-open:-rotate-180" />
                  </summary>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#43584A]">
                    La guía de plagas y la calculadora de mochila funcionan sin red. Si fotografías sin cobertura, la foto se guarda y se analiza sola cuando vuelva la conexión.
                  </p>
                </details>
              </section>

              {/* Botón de purga de caché y footer */}
              <div className="flex flex-col items-center text-center gap-2 pt-2">
                <button
                  onClick={handleClearCacheAndReload}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/75 hover:bg-[#EAF1E6] text-[#22392B] border border-[#0B3D24]/10 text-[11px] font-semibold transition-all shadow"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#0E7A3C]" />
                  <span>Limpiar Caché y Actualizar App</span>
                </button>
                <p className="text-[10px] text-[#7C8B80]">
                  Agrotec web v4 natural · Guinea Ecuatorial
                </p>
              </div>
            </div>
          )}
          {mobileTab === 'agronomo' && (
            <div className="flex flex-col gap-3">
              <div className="px-1 pt-1">
                <h2 className="text-[28px] leading-tight font-bold tracking-tight">Agrónomo</h2>
                <p className="text-sm text-[#6F6257] mt-0.5">Pregunta en español sencillo. {diagnosticResult ? 'Tiene en cuenta tu último diagnóstico.' : 'Si escaneas antes, responde sobre tu diagnóstico.'}</p>
              </div>
              <section className="flex flex-col rounded-[24px] bg-[#FFFCF5] border border-[#E4D9C8] shadow-sm overflow-hidden" style={{height:'min(68dvh,640px)'}} aria-label="Chat con el Agrónomo">
                <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3">
                  {chat.length===0 && <div className="max-w-[82%] rounded-[22px] rounded-bl-md bg-[#F6F1E7] px-4 py-3 text-[15px] leading-relaxed">
                    Hola. Cuéntame qué ves en tu parcela: cultivo, qué parte está afectada y desde cuándo. Te oriento con pasos claros; ante un brote grave, confirma con un técnico local.
                  </div>}
                  {chat.map((m,i)=>(<div key={i} className={m.role==='user'?'flex justify-end':'flex justify-start'}>
                    <div className={`max-w-[82%] rounded-[22px] px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap ${m.role==='user'?'bg-[#1E5B3A] text-white rounded-br-md':'bg-[#F6F1E7] rounded-bl-md'}`}>{m.content}</div>
                  </div>))}
                  {chatBusy && <p className="text-sm text-[#6F6257] font-semibold" aria-live="polite">El Agrónomo está pensando…</p>}
                </div>
                <div className="flex gap-1.5 overflow-x-auto px-3 pb-2 scrollbar-none">
                  {['¿Qué hago tras la lluvia en el cacao?','¿Cuándo repito el tratamiento?','Mi yuca tiene hojas amarillas'].map(q=>(
                    <button key={q} type="button" onClick={()=>askAgronomo(q)} className="flex-shrink-0 min-h-[44px] px-3.5 rounded-full bg-[#DDEBDD] text-[#1E5B3A] text-[13px] font-bold whitespace-nowrap">{q}</button>
                  ))}
                </div>
                <form className="flex items-end gap-2 border-t border-[#E4D9C8] bg-[#FFFCF5] px-3 py-3" onSubmit={e=>{e.preventDefault(); askAgronomo();}}>
                  <label className="sr-only" htmlFor="agronomo-input">Tu pregunta</label>
                  <input id="agronomo-input" value={chatInput} onChange={e=>setChatInput(e.target.value)} placeholder="Escribe tu pregunta…" className="flex-1 min-w-0 min-h-[52px] rounded-full border border-[#E4D9C8] bg-[#F6F1E7] px-4 text-[15px] outline-none"/>
                  <button type="submit" disabled={chatBusy||!chatInput.trim()} aria-label="Enviar pregunta" className="w-[52px] h-[52px] rounded-full bg-[#1E5B3A] text-white flex items-center justify-center flex-shrink-0 disabled:opacity-40 active:scale-95 transition-transform"><Send className="w-5 h-5"/></button>
                </form>
              </section>
              <p className="text-[11px] text-[#6F6257] px-1">Orientación agrícola general. No sustituye la visita de un técnico, sobre todo con tratamientos químicos.</p>
            </div>
          )}
        </main>
      )}


        </div>
      </div>

      <div className="ag-ticker w-full mt-14 lg:mt-20" aria-hidden="true">
        <div className="ag-ticker-track">
          {[0,1].map((dup) => (
            <span key={dup} className="flex items-center shrink-0">
              {CROP_CATEGORIES.map((c) => (
                <span key={`${dup}-${c.id}`} className="flex items-center gap-6 px-6 font-display italic text-xl sm:text-2xl text-[#0B3D24]/70 whitespace-nowrap">{c.name}<span className="w-1.5 h-1.5 rounded-full bg-[#B46A28]" /></span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {/* ================= CÓMO FUNCIONA + PIE ================= */}
      <section className="w-full max-w-7xl px-4 sm:px-6 lg:px-8 mt-16 lg:mt-24">
        <div className="flex items-end justify-between gap-6 flex-wrap">
          <h3 className="font-display font-semibold text-3xl sm:text-5xl tracking-tight">Del síntoma al tratamiento, <em className="italic text-[#0B6B34]">en tres pasos.</em></h3>
          <p className="text-sm text-[#68796D] max-w-sm leading-relaxed">Sin tarjeta bancaria. Dosis en cucharadas y tapones, como se trabaja en la finca.</p>
        </div>
        <div className="grid sm:grid-cols-3 gap-4 mt-8">
          {[
            { n: '01', icon: Camera, t: 'Fotografía la lesión', d: 'Centra la hoja o el fruto enfermo en la retícula, con buena luz natural.' },
            { n: '02', icon: ScanLine, t: 'Recibe el dossier clínico', d: 'Patógeno, severidad, síntomas verificados y diagnósticos diferenciales.' },
            { n: '03', icon: Droplets, t: 'Trata con dosis exacta', d: 'Receta agroecológica o materia activa, calculada por mochila de 15 litros.' },
          ].map((s) => (
            <article key={s.n} className="ag-step rounded-[26px] p-6">
              <div className="flex items-center justify-between">
                <span className="w-12 h-12 rounded-2xl bg-[#0B3D24] text-white flex items-center justify-center"><s.icon className="w-6 h-6" /></span>
                <span className="font-display italic text-4xl leading-none text-[#B46A28]/80">{s.n}</span>
              </div>
              <h4 className="font-bold text-lg mt-5">{s.t}</h4>
              <p className="text-sm text-[#43584A] leading-relaxed mt-1.5">{s.d}</p>
            </article>
          ))}
        </div>

        <div className="relative overflow-hidden rounded-[30px] bg-[#0B3D24] text-white mt-6 px-6 py-10 sm:px-12 sm:py-14 shadow-2xl shadow-[#0B3D24]/35">
          <img src="/sample-cacao.jpg" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover opacity-25" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#082616]/95 via-[#0B3D24]/85 to-transparent" aria-hidden="true" />
          <div className="relative max-w-2xl">
            <p className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#9FE8B8] flex items-center gap-2"><MapPin className="w-4 h-4" /> Malabo · Bata · Djibloho · Río Muni</p>
            <p className="font-display text-3xl sm:text-[44px] leading-[1.08] font-medium mt-4">«Cada mazorca sana es ingreso que se queda en Guinea Ecuatorial.»</p>
            <p className="text-white/80 text-sm sm:text-base leading-relaxed mt-4 max-w-xl">Agrotec acompaña al productor desde la primera mancha en la hoja hasta la cosecha, con segunda opinión agronómica por WhatsApp cuando la necesitas.</p>
          </div>
        </div>
      </section>

      {/* ================= PANTALLAS REALES DE LA APP ================= */}
      <section className="w-full max-w-7xl px-4 sm:px-6 lg:px-8 mt-16 lg:mt-24" aria-label="Pantallas de Agrotec 3.16.22">
        <div className="flex items-end justify-between gap-6 flex-wrap">
          <h3 className="font-display font-semibold text-3xl sm:text-5xl tracking-tight">Así se ve Agrotec, <em className="italic text-[#0B6B34]">en tu teléfono.</em></h3>
          <p className="text-sm text-[#68796D] max-w-sm leading-relaxed">Pantallas de la versión 3.16.22 con sus iconos, colores y fotos reales de cultivos de Guinea Ecuatorial.</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mt-8">
          {[
            { src: '/pantallas/inicio.webp', t: 'Inicio', d: 'Cultivos, clima y alertas en una pantalla limpia.', alt: 'Pantalla de inicio de Agrotec 3.16.22 con foto real de cacao y dock de navegación' },
            { src: '/pantallas/escanear.webp', t: 'Escanear', d: 'Cámara con encuadre para centrar la hoja enferma.', alt: 'Pantalla de escaneo de Agrotec 3.16.22 con cámara y esquinas de encuadre' },
            { src: '/pantallas/diagnostico.webp', t: 'Diagnóstico', d: 'Enfermedad probable, alerta por color y voz en tu idioma.', alt: 'Pantalla de diagnóstico de Agrotec 3.16.22 con mazorca de cacao enferma real' },
            { src: '/pantallas/agronomo.webp', t: 'Agrónomo IA', d: 'Foto, texto o nota de voz con un solo botón de enviar.', alt: 'Pantalla del Agrónomo IA de Agrotec 3.16.22 con foto real de mango' },
          ].map((p) => (
            <figure key={p.src} className="flex flex-col items-center">
              <div className="relative w-full max-w-[300px] rounded-[38px] bg-[#101410] p-2 shadow-2xl shadow-[#0B3D24]/35 ring-1 ring-black/40">
                <span className="absolute left-1/2 top-[14px] z-10 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#101410]/90 ring-2 ring-white/25" aria-hidden="true" />
                <img src={p.src} alt={p.alt} width={720} height={900} loading="lazy" decoding="async" className="block w-full h-auto rounded-[30px]" />
              </div>
              <figcaption className="mt-4 text-center max-w-[300px]">
                <span className="block font-bold text-[15px]">{p.t}</span>
                <span className="block text-[13px] text-[#68796D] leading-relaxed mt-1">{p.d}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section id="descargar" className="w-full max-w-7xl px-4 sm:px-6 lg:px-8 mt-14" aria-label="Descargar Agrotec">
        <h3 className="font-display font-semibold text-3xl sm:text-5xl tracking-tight">Llévala a la finca</h3>
        <p className="text-sm sm:text-base text-[#6F6257] mt-3 max-w-2xl leading-relaxed">Descarga Agrotec en tu teléfono. Escanea el código QR con la cámara o toca el botón desde el móvil. Android instala directo; en iPhone te guiamos paso a paso con SideStore, sin pagar nada.</p>
        <div className="grid sm:grid-cols-2 gap-4 mt-7">
          <article className="rounded-[26px] bg-[#FFFCF5] border border-[#E4D9C8] p-6 flex flex-col items-center text-center shadow-sm">
            <p className="text-[11px] font-extrabold tracking-[0.18em] uppercase text-[#2E7D4F]">Android · Instalación directa</p>
            <h4 className="text-2xl font-bold mt-2">Agrotec 3.16.22</h4>
            <p className="text-sm text-[#6F6257] mt-1.5">Versión nueva y firmada, lista para instalar. Android 7 o superior · 45,7 MB.</p>
            <img src="/qr-android.svg" alt="Código QR de descarga directa de Agrotec 3.16.22 para Android" className="w-44 h-44 mt-5 bg-white p-3 rounded-[22px] border-2 border-[#1E5B3A]/25"/>
            <a href="/descargas/Agrotec-3.16.22.apk" download="Agrotec-3.16.22.apk" className="mt-5 w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-[18px] bg-[#1E5B3A] text-white font-bold shadow-lg active:scale-[.98] transition-transform"><Download className="w-5 h-5"/> Descargar APK (45,7 MB)</a>
          </article>
          <article className="rounded-[26px] bg-[#FFFCF5] border border-[#E4D9C8] p-6 flex flex-col items-center text-center shadow-sm">
            <p className="text-[11px] font-extrabold tracking-[0.18em] uppercase text-[#2E7D4F]">iPhone · Con SideStore</p>
            <h4 className="text-2xl font-bold mt-2">Agrotec iOS 3.0.0</h4>
            <p className="text-sm text-[#6F6257] mt-1.5">Con tu Apple ID gratuito · 1,3 MB. El QR abre las instrucciones paso a paso.</p>
            <img src="/qr-ios.svg" alt="Código QR de las instrucciones de instalación de Agrotec en iPhone" className="w-44 h-44 mt-5 bg-white p-3 rounded-[22px] border-2 border-[#1E5B3A]/25"/>
            <a href="/ios.html" className="mt-5 w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-[18px] bg-[#1E5B3A] text-white font-bold shadow-lg active:scale-[.98] transition-transform">Cómo instalar en iPhone</a>
            <p className="mt-4 rounded-2xl bg-[#FBF0DC] border border-[#C98A2D]/40 px-4 py-3 text-[13px] leading-relaxed text-left"><strong>Sin letra pequeña:</strong> viene sin firma de Apple y con el diseño anterior; se instala con SideStore/AltStore y caduca a los 7 días, renovable gratis.</p>
          </article>
        </div>
      </section>

      <footer className="w-full max-w-7xl px-4 sm:px-6 lg:px-8 mt-14 pb-32 lg:pb-14">
        <div className="border-t border-[#0B3D24]/12 pt-8 flex flex-col md:flex-row md:items-center gap-6 justify-between">
          <div className="flex items-center gap-3">
            <img src="/icons/logo/agrotec-icono-192.webp" alt="Logo oficial de Agrotec" className="w-11 h-11 rounded-2xl object-cover shadow" />
            <div>
              <p className="font-display font-semibold text-xl leading-none">Agrotec</p>
              <p className="text-xs text-[#68796D] mt-1">Clínica IA &amp; fitosanidad · Guinea Ecuatorial</p>
            </div>
          </div>
          <nav aria-label="Contacto y redes de AiDA" className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-[#68796D] mr-1">Una solución de AiDA</span>
            <a href="https://aidage.tech/aida" target="_blank" rel="noopener noreferrer" aria-label="Web de AiDA"
              className="inline-flex items-center gap-2 rounded-full ios-glass px-4 py-2.5 text-[13px] font-bold hover:-translate-y-0.5 transition-transform">
              <Globe className="w-4 h-4 text-[#0B6B34]" /> AiDA
            </a>
            <a href="https://www.instagram.com/aidasaas2026/" target="_blank" rel="noopener noreferrer" aria-label="Instagram de AiDA, @aidasaas2026"
              className="inline-flex items-center gap-2 rounded-full ios-glass px-4 py-2.5 text-[13px] font-bold hover:-translate-y-0.5 transition-transform">
              <Instagram className="w-4 h-4 text-[#0B6B34]" /> @aidasaas2026
            </a>
            <a href="https://wa.me/240555320017" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp de soporte AiDA, +240 555 320 017"
              className="inline-flex items-center gap-2 rounded-full bg-[#0B3D24] text-white px-4 py-2.5 text-[13px] font-bold shadow-lg shadow-[#0B3D24]/25 hover:-translate-y-0.5 transition-transform">
              <MessageCircle className="w-4 h-4" /> Soporte WhatsApp
            </a>
          </nav>
        </div>
        <p className="text-[11px] text-[#7C8B80] mt-6">Agrotec orienta el diagnóstico fitosanitario; ante brotes graves, confirma siempre con un técnico agrónomo local.</p>
        <nav aria-label="Legal" className="flex flex-wrap gap-4 mt-4 text-[12px] font-bold text-[#0B6B34]"><a href="/privacidad.html">Privacidad</a><a href="/terminos.html">Términos</a><a href="/licencias.html">Licencias y créditos</a></nav>
      </footer>

      {/* ============================================================== */}
      {/* 4. BARRA DE NAVEGACIÓN INFERIOR ESTILO PLANTIX (MOBILE NATIVE) */}
      {/* ============================================================== */}
      {true && (
        <nav aria-label="Herramientas Agrotec" className="ag-dock lg:hidden fixed bottom-3 left-3 right-3 z-40 rounded-[26px] px-1.5 py-1.5 flex items-stretch max-w-xl mx-auto" style={{paddingBottom:'max(6px, env(safe-area-inset-bottom))'}}>
          <button type="button" onClick={() => { playSound('click'); setMobileTab('inicio'); }} aria-current={mobileTab === 'inicio' ? 'page' : undefined}
            className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 min-h-[56px] rounded-[20px] transition-colors"
            style={{ background: mobileTab === 'inicio' ? '#DDEBDD' : 'transparent', color: mobileTab === 'inicio' ? '#1E5B3A' : '#6F6257' }}>
            <Home className="w-[25px] h-[25px]" />
            <span className="text-[11px] font-semibold whitespace-nowrap leading-none">Inicio</span>
          </button>
          <button type="button" onClick={() => { playSound('scan'); setMobileTab('scan'); }} aria-current={mobileTab === 'scan' ? 'page' : undefined}
            className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 min-h-[56px] rounded-[20px] transition-colors"
            style={{ background: mobileTab === 'scan' ? '#DDEBDD' : 'transparent', color: mobileTab === 'scan' ? '#1E5B3A' : '#6F6257' }}>
            <ScanLine className="w-[25px] h-[25px]" />
            <span className="text-[11px] font-semibold whitespace-nowrap leading-none">Escanear</span>
          </button>
          <button type="button" onClick={() => { playSound('leaf'); setMobileTab('cultivos'); }} aria-current={mobileTab === 'cultivos' ? 'page' : undefined}
            className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 min-h-[56px] rounded-[20px] transition-colors"
            style={{ background: mobileTab === 'cultivos' ? '#DDEBDD' : 'transparent', color: mobileTab === 'cultivos' ? '#1E5B3A' : '#6F6257' }}>
            <Leaf className="w-[25px] h-[25px]" />
            <span className="text-[11px] font-semibold whitespace-nowrap leading-none">Cultivos</span>
          </button>
          <button type="button" onClick={() => { playSound('notify'); setMobileTab('agronomo'); }} aria-current={mobileTab === 'agronomo' ? 'page' : undefined}
            className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 min-h-[56px] rounded-[20px] transition-colors"
            style={{ background: mobileTab === 'agronomo' ? '#DDEBDD' : 'transparent', color: mobileTab === 'agronomo' ? '#1E5B3A' : '#6F6257' }}>
            <MessageSquareText className="w-[25px] h-[25px]" />
            <span className="text-[11px] font-semibold whitespace-nowrap leading-none">Agrónomo</span>
          </button>
        </nav>
      )}

      {/* ============================================================== */}
      {/* MODAL 1: CÓDIGO QR AMPLIADO PARA INSTALACIÓN RÁPIDA           */}
      {/* ============================================================== */}
      {showQrModal && (
        <div className="fixed inset-0 bg-[#0C2417]/60 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="ios-glass border border-[#00732F]/35 rounded-3xl p-6 w-full max-w-sm shadow-2xl flex flex-col items-center gap-4 text-center relative">
            <button
              onClick={() => setShowQrModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full bg-white/75 hover:bg-[#E3EDDC] text-[#43584A] transition-all"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-lg border border-[#0B3D24]/12 bg-[#0B3D24]">
              <img 
                src="/icons/logo/agrotec-icono-192.webp" 
                alt="Logo oficial de Agrotec"
                className="w-full h-full object-cover"
              />
            </div>

            <div>
              <h3 className="font-extrabold text-base text-[#0C2417]">Instalar Agrotec</h3>
              <p className="text-xs text-[#43584A] mt-1">
                Apunta con la cámara de tu teléfono al código QR para iniciar la descarga automática de la APK.
              </p>
            </div>

            {/* Código QR grande de alta definición */}
            <div className="bg-white p-4 rounded-3xl shadow-2xl border-4 border-emerald-400/50">
              <img 
                src="/qr-android.svg" 
                alt="Código QR APK Agrotec"
                className="w-52 h-52 object-contain"
              />
            </div>

            <div className="w-full space-y-2 pt-1">
              <a
                href="/descargas/Agrotec-3.16.22.apk"
                download="Agrotec-3.16.22.apk"
                className="w-full py-3 bg-[#0B3D24] hover:bg-[#00732F] text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Descargar APK 3.16.22 (45,7 MB)
              </a>

              <p className="text-[10px] text-[#68796D] font-mono">
                URL: https://agrotec.aidage.tech/descargas/Agrotec-3.16.22.apk
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: CANJEAR TARJETA RASCA PREPAGO                         */}
      {/* ============================================================== */}
      {showRedeemModal && (
        <div className="fixed inset-0 bg-[#0C2417]/60 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="ios-glass border border-[#00732F]/35 rounded-3xl p-6 w-full max-w-sm shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-[#0C2417]">Activar Tarjeta Prepago</h3>
              <button
                onClick={() => setShowRedeemModal(false)}
                className="p-1 rounded-full bg-white/75 hover:bg-[#E3EDDC] text-[#43584A] transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#43584A] leading-relaxed">
              Solo si tienes una tarjeta prepago: introduce su PIN. En PRO los escaneos ya son libres y gratuitos, sin tarjeta.
            </p>

            <input
              type="text"
              placeholder="PIN de tu tarjeta"
              value={scratchCode}
              onChange={(e) => setScratchCode(e.target.value.toUpperCase())}
              className="w-full bg-[#EAF1E6] border border-[#00732F]/35 rounded-xl p-3 text-center font-mono font-bold text-[#0B6B34] tracking-widest text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setShowRedeemModal(false)}
                className="flex-1 py-2.5 bg-white/75 hover:bg-[#EAF1E6] rounded-xl text-xs font-bold text-[#43584A] transition-all"
              >
                Cancelar
              </button>
              <button
                onClick={handleRedeemCode}
                className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-xs font-bold text-slate-950 shadow-lg transition-all"
              >
                Activar Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
