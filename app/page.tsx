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
  MapPin, FlaskConical, Beaker, Bug, BarChart3, Coins
} from 'lucide-react';

const CROP_ICONS: Record<string, any> = { cacao: Sprout, yuca: Carrot, platano: Banana, cafe: Coffee, palma: TreePalm, hortalizas: Apple };
const ORGAN_ICONS: Record<string, any> = { fruit: Apple, leaf: Leaf, stem: TreeDeciduous, plant: TreePalm };
import LiveVoice from './live-voice';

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
  }
];

// Órganos de la planta (Inspirado en Pl@ntNet y CABI)
const PLANT_ORGANS = [
  { id: 'fruit', name: 'Fruto / Mazorca', icon: '🍫' },
  { id: 'leaf', name: 'Hoja / Follaje', icon: '🍃' },
  { id: 'stem', name: 'Tronco / Tallo', icon: '🪵' },
  { id: 'plant', name: 'Árbol Entero', icon: '🌳' },
];

export default function AgrotecPwaApp() {
  const [activeTab, setActiveTab] = useState<'farmer' | 'admin'>('farmer');
  const [mobileTab, setMobileTab] = useState<'scan' | 'calc' | 'guide' | 'install'>('scan');
  const [selectedCrop, setSelectedCrop] = useState<string>('cacao');
  const [selectedOrgan, setSelectedOrgan] = useState<string>('fruit');
  const [treatmentStrategy, setTreatmentStrategy] = useState<'organic' | 'chemical'>('organic');
  const [backpackCount, setBackpackCount] = useState<number>(1); // Mochilas de 15 Litros

  const [phoneNumber, setPhoneNumber] = useState('+240 222 456 789');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [quotaRemaining, setQuotaRemaining] = useState<number | string>(5);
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
  const [adminCodes, setAdminCodes] = useState<string[]>([
    'GE-30D-K89A2', 'GE-30D-M41B9', 'GE-30D-P73C5', 'BIOKO-VIP-2026'
  ]);
  const [batchCount, setBatchCount] = useState(10);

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
            if (name !== 'agrotec-cache-v3.3.1') {
              console.log('[Agrotec PWA] Purgando caché anterior:', name);
              caches.delete(name);
            }
          });
        });
      }

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').then((reg) => {
          console.log('[Agrotec PWA] Service Worker activo v3.3.0:', reg.scope);
          reg.update();
        }).catch((err) => {
          console.error('[Agrotec PWA] Error SW:', err);
        });
      }
    }
  }, []);

  // Manejar selección de foto
  const handleImageCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setIsDemoMode(false);
      const reader = new FileReader();
      reader.onload = () => {
        setImagePreview(reader.result as string);
        setDiagnosticResult(null);
      };
      reader.readAsDataURL(file);
    }
  };

  // Función central para ejecutar diagnóstico
  const executeDiagnosis = async (file: File, demo: boolean) => {
    setIsScanning(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('phone_number', phoneNumber);
      formData.append('province', 'Bioko Norte');
      formData.append('organ', selectedOrgan);
      if (demo) {
        formData.append('is_demo', 'true');
      }

      const res = await fetch('/api/diagnose', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (res.ok) {
        setDiagnosticResult(data.data);
        if (!demo && data.quota_remaining !== undefined) {
          setQuotaRemaining(data.quota_remaining);
        }
      } else {
        alert(data.error || 'Error al analizar la planta');
      }
    } catch (err) {
      console.error(err);
      alert('Error de conexión con el servicio fitosanitario.');
    } finally {
      setIsScanning(false);
    }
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
        body: JSON.stringify({ phone_number: phoneNumber, activation_code: scratchCode }),
      });
      const data = await res.json();
      if (res.ok) {
        setIsSubscribed(true);
        setQuotaRemaining('Ilimitado');
        setShowRedeemModal(false);
        setScratchCode('');
        alert(data.message);
      } else {
        alert(data.error || 'Código incorrecto');
      }
    } catch (err) {
      alert('Error al canjear código.');
    }
  };

  // Generar códigos prepago (Admin)
  const handleGenerateBatch = async () => {
    try {
      const res = await fetch('/api/admin/codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count: batchCount, duration_days: 30, price_fcfa: 2000 }),
      });
      const data = await res.json();
      if (data.codes) {
        const newCodeStrings = data.codes.map((c: any) => c.code);
        setAdminCodes([...newCodeStrings, ...adminCodes]);
        alert(`${batchCount} Códigos generados exitosamente.`);
      }
    } catch (err) {
      alert('Error generando lote.');
    }
  };

  // Despacho de ficha a WhatsApp ("Segunda Opinión Agronómica")
  const handleShareWhatsApp = () => {
    if (!diagnosticResult) return;
    const patCat = diagnosticResult.pathogen_category ? `[${diagnosticResult.pathogen_category.toUpperCase()}] ` : '';
    const text = `*CONSULTA FITOSANITARIA - AGRÓNOMO GE* 🇬🇶\n` +
      `──────────────────────────────\n` +
      `👨🏾‍🌾 *Cultivo:* ${diagnosticResult.crop_detected}\n` +
      `🔍 *Órgano afectado:* ${diagnosticResult.organ_analyzed || selectedOrgan}\n` +
      `🚨 *Diagnóstico IA:* ${diagnosticResult.condition_detected} (${diagnosticResult.pathogen_scientific || diagnosticResult.scientific_name})\n` +
      `📊 *Certeza:* ${(diagnosticResult.confidence * 100).toFixed(0)}% | *Severidad:* ${diagnosticResult.severity_level || diagnosticResult.severity || 'ALERTA'}\n` +
      `\n` +
      `💊 *Tratamiento Sugerido:*\n` +
      (treatmentStrategy === 'organic' 
        ? `• Modo Agroecológico: ${diagnosticResult.treatments?.organic_home?.title || 'Preparado local'}\n• Dosis: ${diagnosticResult.treatments?.organic_home?.dosage_backpack_15L || 'Ver ficha'}\n`
        : `• Materia Activa: ${diagnosticResult.treatments?.chemical_commercial?.active_ingredient || 'Fungicida cúprico'}\n• Dosis Mochila 15L: ${diagnosticResult.treatments?.chemical_commercial?.dosage_backpack_15L || '4 cucharadas soperas (40g)'}\n• Plazo de Carencia: ${diagnosticResult.treatments?.safety?.phi_days || 14} días\n`) +
      `\n` +
      `📲 *Ficha en línea:* https://agrotec-production.vercel.app\n` +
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
    <div className="ag-bg min-h-screen text-[#0C2417] flex flex-col items-center antialiased">
      {/* Luz ambiental Apple Aura */}


      {/* ============================================================== */}
      {/* 1. BARRA SUPERIOR MINIMALISTA ESTILO PLANTIX                   */}
      {/* ============================================================== */}
      <header className="w-full max-w-[1320px] sticky top-3 z-40 px-4 sm:px-6 lg:px-8">
        <div className="ag-topbar rounded-[20px] px-3.5 py-2.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="relative w-9 h-9 rounded-xl overflow-hidden shadow border border-[#0B3D24]/12 bg-[#0B3D24] flex-shrink-0">
              <img 
                src="/icons/app-icon-3d.png" 
                alt="Agrotec 3D Icon"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="font-display font-semibold text-xl tracking-tight leading-none">Agrotec</h1>
                <span className="text-[9px] font-bold bg-[#E2F1DC] text-[#0B6B34] border border-[#00732F]/25 px-1.5 py-0.2 rounded-full">
                  GE
                </span>
              </div>
              <p className="text-[11px] text-[#68796D] font-medium mt-0.5 hidden sm:block">Clínica IA &amp; fitosanidad</p>
            </div>
          </div>

          <nav aria-label="Herramientas Agrotec" className="hidden lg:flex items-center gap-1 bg-white/60 border border-[#0B3D24]/10 rounded-full p-1">
            {([['scan','Escanear'],['calc','Mochila 15L'],['guide','Guía de plagas'],['install','Instalar app']] as const).map(([id,label]) => (
              <button key={id} type="button" onClick={() => { setMobileTab(id); document.getElementById('herramienta')?.scrollIntoView({ behavior: 'smooth' }); }}
                className={`px-4 py-2 rounded-full text-[13px] font-bold transition-all ${mobileTab === id ? 'bg-[#0B3D24] text-white shadow' : 'text-[#43584A] hover:text-[#0B6B34]'}`}>{label}</button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowRedeemModal(true)}
              className={`whitespace-nowrap text-[10px] font-bold px-2.5 py-1.5 rounded-xl border transition-all flex items-center gap-1 ${
                isSubscribed
                  ? 'bg-[#E2F1DC] text-[#0B6B34] border-[#00732F]/35'
                  : 'bg-[#FBF0DC] text-[#9A5B12] border-[#B46A28]/35'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{isSubscribed ? 'VIP' : `${quotaRemaining} Escaneos`}</span>
            </button>

            <a
              href="/admin"
              className="px-3 py-1.5 rounded-xl font-bold bg-transparent hover:bg-[#0B3D24]/5 text-[#43584A] border border-[#0B3D24]/15 text-[11px] flex items-center gap-1.5 transition-all"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Admin</span>
            </a>
          </div>
        </div>
      </header>

      {/* ============================================================== */}
      {/* 2. VISTA PRINCIPAL: AGRICULTOR (ESTILO PLANTIX TOP UX)         */}
      {/* ============================================================== */}
      {/* ================= HERO EDITORIAL + HERRAMIENTA ================= */}
      <div className="w-full max-w-[1320px] px-4 sm:px-6 lg:px-8 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_560px] gap-6 lg:gap-10 xl:gap-16 items-start">
        <section className="min-w-0 pt-5 lg:pt-12 lg:sticky lg:top-24">
          <p className="ag-in flex items-center gap-2.5 text-[10px] sm:text-[11px] font-bold tracking-[0.18em] sm:tracking-[0.24em] uppercase text-[#0B6B34]">
            <span className="flex shrink-0 overflow-hidden rounded-full border border-[#0B3D24]/15" aria-hidden="true">
              <span className="w-2.5 h-2.5 bg-[#00732F]" /><span className="w-2.5 h-2.5 bg-white" /><span className="w-2.5 h-2.5 bg-[#E31B23]" />
            </span>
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
            <img src="/sample-cacao.jpg" alt="Hoja de cacao con lesiones en una finca de Guinea Ecuatorial" className="w-full sm:h-72 lg:h-[340px] object-cover scale-[1.02]" />
            <div className="ag-scanline" aria-hidden="true" />
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#082616]/70 to-transparent" aria-hidden="true" />
            <figcaption className="absolute left-4 bottom-4 glass-dark rounded-2xl px-4 py-3 flex lg:hidden xl:flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center"><Leaf className="w-5 h-5" /></span>
              <span>
                <span className="block text-[13px] font-bold leading-tight">Muestra real de campo</span>
                <span className="block text-[11px] text-white/80">Hoja de cacao · lesiones foliares</span>
              </span>
            </figcaption>
            <span className="absolute right-4 top-4 glass-dark rounded-full px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5">
              <AudioLines className="w-3.5 h-3.5" /> Diagnóstico con voz
            </span>
            <figcaption className="absolute right-4 bottom-4 w-[248px] ag-result-card rounded-[20px] p-4 hidden lg:block">
              <p className="ag-mono text-[9px] uppercase tracking-[0.18em] text-[#68796D]">Muestra analizada · Cacao</p>
              <p className="font-display font-semibold text-[19px] leading-tight mt-1.5">Antracnosis del cacao</p>
              <p className="text-[11px] italic text-[#68796D]">Colletotrichum gloeosporioides</p>
              <div className="mt-3 space-y-2 text-[11px] font-semibold">
                <div><div className="flex justify-between"><span className="text-[#43584A]">Fiabilidad</span><span>92%</span></div>
                <div className="h-1.5 rounded-full bg-[#0B3D24]/10 mt-1 overflow-hidden"><div className="h-full w-[92%] rounded-full bg-[#00732F]" /></div></div>
                <div><div className="flex justify-between"><span className="text-[#43584A]">Severidad · leve</span><span>15%</span></div>
                <div className="h-1.5 rounded-full bg-[#0B3D24]/10 mt-1 overflow-hidden"><div className="h-full w-[15%] rounded-full bg-[#B46A28]" /></div></div>
              </div>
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
                    <button type="button" onClick={() => { setSelectedCrop(crop.id); setMobileTab('scan'); document.getElementById('herramienta')?.scrollIntoView({ behavior: 'smooth' }); }}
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
      {activeTab === 'farmer' && (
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

                      {!isScanning && (
                        <button
                          onClick={() => {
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

              {/* DOSSIER CLÍNICO AGRONÓMICO (BENCHMARK TOP 10) */}
              {diagnosticResult && (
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
                          {diagnosticResult.scientific_name || 'Especie tropical evaluada'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#E2F1DC] text-[#0B6B34] border border-[#00732F]/35">
                        {((diagnosticResult.confidence || 0.95) * 100).toFixed(0)}% Fiabilidad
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
                        const badge = getPathogenBadge(diagnosticResult.pathogen_category || 'fungal');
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
                    </div>

                    {/* Medidor visual de daño foliar */}
                    <div className="pt-2 border-t border-[#0B3D24]/10 space-y-1">
                      <div className="flex justify-between text-[10px] font-semibold text-[#43584A]">
                        <span>Área Foliar Dañada (% DLA):</span>
                        <span className="font-bold text-[#B46A28]">{diagnosticResult.severity_percentage || 28}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#EAF1E6] rounded-full overflow-hidden border border-[#0B3D24]/10">
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${
                            (diagnosticResult.severity_percentage || 28) > 30 
                              ? 'bg-red-500' 
                              : (diagnosticResult.severity_percentage || 28) > 15 
                              ? 'bg-amber-500' 
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(10, diagnosticResult.severity_percentage || 28))}%` }}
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
                          {diagnosticResult.treatments?.organic_home?.recipe || diagnosticResult.treatments?.biological || 'Retirar partes enfermas y aplicar caldo de ceniza.'}
                        </p>
                        <div className="bg-[#F0F4EA] p-2 rounded-xl border border-[#00732F]/18 text-[10px] text-[#0B6B34] flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5 text-[#0E7A3C] flex-shrink-0" />
                          <span>
                            <strong>Dosis Mochila 15L:</strong> {diagnosticResult.treatments?.organic_home?.dosage_backpack_15L || '4 cucharadas por mochila de 15L'}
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
                            {diagnosticResult.treatments?.chemical_commercial?.active_ingredient || 'Oxicloruro de Cobre al 50% WP'}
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
                                {backpackCount * 4} Cucharadas ({backpackCount * 40}g)
                              </p>
                            </div>
                            <div className="bg-white/60 p-1.5 rounded-lg">
                              <p className="text-[#68796D]">Adherente Antilluvia:</p>
                              <p className="font-bold text-[#0B5FA5]">
                                {backpackCount * 1} Tapón ({backpackCount * 10} ml)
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
                            {diagnosticResult.treatments?.safety?.phi_days || 14} Días antes cosecha
                          </p>
                        </div>
                        <div className="bg-[#F0F4EA] p-1.5 rounded-lg border border-[#B46A28]/25">
                          <p className="text-[#68796D]">Reentrada (REI):</p>
                          <p className="font-bold text-[#0C2417]">
                            {diagnosticResult.treatments?.safety?.rei_hours || 24} Horas restringidas
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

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
          {mobileTab === 'calc' && (
            <div className="flex flex-col gap-3">
              <section className="ios-glass rounded-3xl p-4 border border-[#00732F]/20 shadow-xl space-y-3.5 bg-gradient-to-br from-emerald-950/30 via-white/70 to-white/80">
                <div className="flex items-start justify-between gap-2 border-b border-[#0B3D24]/10 pb-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-8 h-8 rounded-xl bg-[#0B3D24] text-white flex items-center justify-center"><Droplets className="w-4.5 h-4.5 w-[18px] h-[18px]" /></span>
                      <h3 className="font-extrabold text-sm text-[#0C2417]">Calculadora de Mochilas (15 Litros)</h3>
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
                        {calcBackpacks} {calcBackpacks === 1 ? 'mochila' : 'mochilas'} ({calcBackpacks * 15}L)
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
          {mobileTab === 'guide' && (
            <div className="flex flex-col gap-3">
              <div className="px-1">
                <h2 className="text-sm font-black text-[#0C2417] flex items-center gap-1.5">
                  <Leaf className="w-4 h-4 text-[#0E7A3C]" />
                  Biblioteca Fitosanitaria Guinea Ecuatorial
                </h2>
                <p className="text-[11px] text-[#43584A]">
                  Principales plagas y enfermedades comunes en Bioko, Litoral y Río Muni
                </p>
              </div>

              <div className="flex flex-col gap-3">
                {PEST_GUIDE_DATA.map((pest) => (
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
          {mobileTab === 'install' && (
            <div className="flex flex-col gap-3">
              {/* Tarjeta de descarga de APK */}
              <section className="relative overflow-hidden rounded-3xl ios-card p-4 border border-[#00732F]/20 shadow-xl bg-gradient-to-br from-[#EDF5E9] via-[#F4F8EF] to-white/80">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#0E7A3C]">
                        Instalador Oficial Android · 3.6.1
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-[#0C2417] leading-tight">
                      Instala Agrotec en tu Teléfono
                    </h2>
                    <p className="text-[11px] text-[#43584A] leading-relaxed">
                      Descarga directa de la aplicación nativa firmada (.apk, 49,4 MB) para uso con baja cobertura en parcelas. ¿iPhone? Tienes la guía iOS con SideStore más abajo.
                    </p>

                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href="/descargas/Agrotec-3.6.1.apk"
                        download="Agrotec-3.6.1.apk"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B3D24] hover:bg-[#00732F] text-white font-bold text-xs shadow-lg transition-all active:scale-95"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Descargar APK 3.6.1 (49,4 MB)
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
                      alt="QR descarga Agrotec 3.6.1 Android" 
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
                    <p className="text-[10px] text-[#68796D] font-medium">Productor Registrado</p>
                    <p className="text-xs font-bold text-[#22392B]">{phoneNumber}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold border ${
                    isSubscribed 
                      ? 'bg-[#E2F1DC] text-[#0B6B34] border-[#00732F]/35' 
                      : 'bg-[#FBF0DC] text-[#9A5B12] border-[#B46A28]/35'
                  }`}>
                    {isSubscribed ? 'VIP Ilimitado' : `${quotaRemaining} Escaneos`}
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
                    <span>¿Cómo se pagan las tarjetas prepago en FCFA?</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#68796D] shrink-0 transition duration-300 group-open:-rotate-180" />
                  </summary>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#43584A]">
                    No se requiere tarjeta bancaria: puedes usar tarjetas rasca físicas prepago en Francos CFA (2.000 FCFA por 30 días) raspando el PIN de 10 dígitos.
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
                  Agrotec v3.3.0 • Plantix UX Pro • Guinea Ecuatorial
                </p>
              </div>
            </div>
          )}
        </main>
      )}

      {/* ============================================================== */}
      {/* 3. VISTA PANEL ADMIN                                           */}
      {/* ============================================================== */}
      {activeTab === 'admin' && (
        <section className="w-full flex flex-col gap-4">
          <div className="ios-glass border border-[#0B3D24]/12 rounded-3xl p-5 shadow-2xl">
            <h2 className="text-base font-bold text-[#0C2417]">Panel de Control Operativo</h2>
            <p className="text-xs text-[#43584A]">Gestión de Productores, Cupones Prepago y Fitosanidad GE</p>

            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="bg-[#F0F4EA] p-3.5 rounded-2xl border border-[#0B3D24]/10">
                <p className="text-[11px] text-[#68796D]">Total Productores</p>
                <p className="text-2xl font-black text-[#0E7A3C]">1.284</p>
              </div>
              <div className="bg-[#F0F4EA] p-3.5 rounded-2xl border border-[#0B3D24]/10">
                <p className="text-[11px] text-[#68796D]">Ingresos Prepago</p>
                <p className="text-xl font-black text-[#0072CE]">2.568.000 <span className="text-xs font-normal">FCFA</span></p>
              </div>
              <div className="bg-[#F0F4EA] p-3.5 rounded-2xl border border-[#0B3D24]/10">
                <p className="text-[11px] text-[#68796D]">Escaneos Hoy</p>
                <p className="text-2xl font-black text-[#B46A28]">312</p>
              </div>
              <div className="bg-[#F0F4EA] p-3.5 rounded-2xl border border-[#0B3D24]/10">
                <p className="text-[11px] text-[#68796D]">Zona con Mayor Alerta</p>
                <p className="text-sm font-bold text-[#D92D20] truncate">Cacao (Bioko Norte)</p>
              </div>
            </div>
          </div>

          {/* Generador de Tarjetas Prepago */}
          <div className="ios-glass rounded-3xl p-5 border border-[#0B3D24]/10 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-[#0C2417]">Generador de Tarjetas Rasca</h3>
                <p className="text-xs text-[#68796D]">Emisión de lotes comerciales en FCFA</p>
              </div>
              <button
                onClick={handleGenerateBatch}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-xs font-bold text-[#0C2417] transition-all shadow-md active:scale-95"
              >
                + Generar Lote
              </button>
            </div>

            <div className="bg-[#EEF3E9] rounded-2xl p-3 border border-[#0B3D24]/10 max-h-48 overflow-y-auto space-y-1.5 font-mono text-xs">
              {adminCodes.map((code, index) => (
                <div key={index} className="flex justify-between items-center text-[#43584A] py-1 border-b border-[#0B3D24]/8">
                  <span className="text-[#0E7A3C] font-bold">{code}</span>
                  <span className="text-[10px] text-[#68796D]">2.000 FCFA (30 días)</span>
                </div>
              ))}
            </div>
          </div>
        </section>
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

      {/* ================= DESCARGAR LA APP (ANDROID + iOS) ================= */}
      <section id="descargar" className="w-full max-w-7xl px-4 sm:px-6 lg:px-8 mt-16 lg:mt-24 scroll-mt-24">
        <div className="relative overflow-hidden rounded-[30px] bg-[#0B3D24] text-white px-6 py-10 sm:px-12 sm:py-14 shadow-2xl shadow-[#0B3D24]/35">
          <img src="/sample-cacao.jpg" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover opacity-20" />
          <div className="absolute inset-0 bg-gradient-to-br from-[#082616]/95 via-[#0B3D24]/90 to-[#00732F]/70" aria-hidden="true" />
          <div className="relative">
            <p className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#9FE8B8] flex items-center gap-2"><Smartphone className="w-4 h-4" /> Llévala a la finca</p>
            <h3 className="font-display font-semibold text-3xl sm:text-5xl tracking-tight mt-3">Descarga Agrotec <em className="italic text-[#9FE8B8]">en tu teléfono.</em></h3>
            <p className="text-white/80 text-sm sm:text-base leading-relaxed mt-3 max-w-2xl">Escanea el código QR con la cámara o toca el botón desde el móvil. Android instala directo; en iPhone te guiamos paso a paso con SideStore, sin pagar nada.</p>
            <div className="grid sm:grid-cols-2 gap-4 mt-8 max-w-3xl">
              <article className="rounded-[24px] bg-white text-[#0C2417] p-6 flex flex-col items-center text-center shadow-xl">
                <span className="text-[10px] font-extrabold tracking-[0.18em] uppercase text-[#00732F]">Android · Instalación directa</span>
                <h4 className="font-display font-semibold text-2xl mt-2">Agrotec 3.6.1</h4>
                <p className="text-sm text-[#43584A] leading-relaxed mt-1.5">Versión nueva y firmada, lista para instalar. Android 7 o superior · 49,4 MB.</p>
                <img src="/qr-android.svg" alt="Código QR de descarga directa de Agrotec 3.6.1 para Android" className="w-44 h-44 mt-5 rounded-2xl border-2 border-[#00732F]/30 p-2 bg-white" />
                <a href="/descargas/Agrotec-3.6.1.apk" download="Agrotec-3.6.1.apk" className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0B3D24] hover:bg-[#00732F] text-white font-bold text-sm px-5 py-3.5 shadow-lg transition-all active:scale-95">
                  <Download className="w-4 h-4" /> Descargar APK (49,4 MB)
                </a>
              </article>
              <article className="rounded-[24px] bg-white text-[#0C2417] p-6 flex flex-col items-center text-center shadow-xl">
                <span className="text-[10px] font-extrabold tracking-[0.18em] uppercase text-[#B46A28]">iPhone · Con SideStore</span>
                <h4 className="font-display font-semibold text-2xl mt-2">Agrotec iOS 3.0.0</h4>
                <p className="text-sm text-[#43584A] leading-relaxed mt-1.5">Con tu Apple ID gratuito · 1,3 MB. El QR abre las instrucciones paso a paso.</p>
                <img src="/qr-ios.svg" alt="Código QR de las instrucciones de instalación de Agrotec en iPhone" className="w-44 h-44 mt-5 rounded-2xl border-2 border-[#B46A28]/35 p-2 bg-white" />
                <a href="/ios.html" className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0B3D24] hover:bg-[#00732F] text-white font-bold text-sm px-5 py-3.5 shadow-lg transition-all active:scale-95">
                  <Smartphone className="w-4 h-4" /> Cómo instalar en iPhone
                </a>
                <p className="text-[11px] text-[#7a4a12] bg-[#FBF0DC] border border-[#B46A28]/35 rounded-xl px-3 py-2 mt-3 leading-relaxed">Sin letra pequeña: viene sin firma de Apple y con el diseño anterior; se instala con SideStore/AltStore y caduca a los 7 días, renovable gratis.</p>
              </article>
            </div>
          </div>
        </div>
      </section>

      <footer className="w-full max-w-7xl px-4 sm:px-6 lg:px-8 mt-14 pb-32 lg:pb-14">
        <div className="border-t border-[#0B3D24]/12 pt-8 flex flex-col md:flex-row md:items-center gap-6 justify-between">
          <div className="flex items-center gap-3">
            <img src="/icons/app-icon-3d.png" alt="Agrotec" className="w-11 h-11 rounded-2xl object-cover shadow" />
            <div>
              <p className="font-display font-semibold text-xl leading-none">Agrotec</p>
              <p className="text-xs text-[#68796D] mt-1">Clínica IA &amp; fitosanidad · Guinea Ecuatorial</p>
            </div>
          </div>
          <nav aria-label="Contacto y redes de AiDA" className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-[#68796D] mr-1">Una solución de AiDA</span>
            <a href="https://aidasaas.vercel.app/aida" target="_blank" rel="noopener noreferrer" aria-label="Web de AiDA"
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
      </footer>

      {/* ============================================================== */}
      {/* 4. BARRA DE NAVEGACIÓN INFERIOR ESTILO PLANTIX (MOBILE NATIVE) */}
      {/* ============================================================== */}
      {activeTab === 'farmer' && (
        <nav aria-label="Herramientas Agrotec" className="ag-dock lg:hidden fixed bottom-4 left-4 right-4 z-40 rounded-[26px] px-2 py-2 flex justify-around items-center max-w-xl mx-auto">
          <button
            type="button"
            onClick={() => setMobileTab('scan')}
            className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all ${
              mobileTab === 'scan'
                ? 'text-[#0E7A3C] font-extrabold scale-105'
                : 'text-[#68796D] hover:text-[#22392B]'
            }`}
          >
            <div className={`p-1.5 rounded-xl ${mobileTab === 'scan' ? 'bg-[#E2F1DC] text-[#0B6B34]' : ''}`}>
              <Camera className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight">Escanear</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('calc')}
            className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all ${
              mobileTab === 'calc'
                ? 'text-[#0E7A3C] font-extrabold scale-105'
                : 'text-[#68796D] hover:text-[#22392B]'
            }`}
          >
            <div className={`p-1.5 rounded-xl ${mobileTab === 'calc' ? 'bg-[#E2F1DC] text-[#0B6B34]' : ''}`}>
              <Droplets className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight">Mochila 15L</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('guide')}
            className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all ${
              mobileTab === 'guide'
                ? 'text-[#0E7A3C] font-extrabold scale-105'
                : 'text-[#68796D] hover:text-[#22392B]'
            }`}
          >
            <div className={`p-1.5 rounded-xl ${mobileTab === 'guide' ? 'bg-[#E2F1DC] text-[#0B6B34]' : ''}`}>
              <Leaf className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight">Guía Plagas</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('install')}
            className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-2xl transition-all ${
              mobileTab === 'install'
                ? 'text-[#0E7A3C] font-extrabold scale-105'
                : 'text-[#68796D] hover:text-[#22392B]'
            }`}
          >
            <div className={`p-1.5 rounded-xl ${mobileTab === 'install' ? 'bg-[#E2F1DC] text-[#0B6B34]' : ''}`}>
              <Download className="w-5 h-5" />
            </div>
            <span className="text-[10px] tracking-tight">Instalar App</span>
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
                src="/icons/app-icon-3d.png" 
                alt="Agrotec App Icon"
                className="w-full h-full object-cover"
              />
            </div>

            <div>
              <h3 className="font-extrabold text-base text-[#0C2417]">Instalar Agrotec</h3>
              <p className="text-xs text-[#43584A] mt-1">
                Apunta con la cámara al QR de tu teléfono: Android descarga la APK 3.6.1 directa; iPhone abre la guía de instalación con SideStore.
              </p>
            </div>

            {/* Código QR grande de alta definición */}
            <div className="grid grid-cols-2 gap-3 w-full">
              <div className="bg-white p-3 rounded-3xl shadow-2xl border-4 border-emerald-400/50 flex flex-col items-center gap-1.5">
                <img src="/qr-android.svg" alt="Código QR descarga Agrotec 3.6.1 Android" className="w-full aspect-square object-contain" />
                <span className="text-[11px] font-extrabold text-[#0B3D24]">Android 3.6.1</span>
              </div>
              <div className="bg-white p-3 rounded-3xl shadow-2xl border-4 border-[#B46A28]/40 flex flex-col items-center gap-1.5">
                <img src="/qr-ios.svg" alt="Código QR guía de instalación Agrotec iPhone" className="w-full aspect-square object-contain" />
                <span className="text-[11px] font-extrabold text-[#0B3D24]">iPhone (SideStore)</span>
              </div>
            </div>

            <div className="w-full space-y-2 pt-1">
              <a
                href="/descargas/Agrotec-3.6.1.apk"
                download="Agrotec-3.6.1.apk"
                className="w-full py-3 bg-[#0B3D24] hover:bg-[#00732F] text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Descargar APK 3.6.1 Directamente (49,4 MB)
              </a>

              <p className="text-[10px] text-[#68796D] font-mono">
                Android: agrotec-production.vercel.app/descargas/Agrotec-3.6.1.apk · iPhone: agrotec-production.vercel.app/ios.html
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
              Introduce el PIN de 10 dígitos raspado en tu tarjeta prepago adquirida en quioscos autorizados de Guinea Ecuatorial.
            </p>

            <input
              type="text"
              placeholder="Ej: GE-30D-K89A2"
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
