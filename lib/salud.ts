/**
 * Salud GE — orientación sanitaria determinista para Guinea Ecuatorial.
 *
 * REGLAS DE SEGURIDAD (invariantes, no negociables):
 * - Sin diagnóstico: nunca afirma qué enfermedad tiene la persona. Solo
 *   clasifica signos de alarma y orienta sobre dónde y cuándo buscar atención.
 * - Sin prescripción: nunca indica medicamentos, dosis ni tratamientos.
 *   Solo medidas generales (acudir a un centro, hidratarse, no automedicarse).
 * - Determinista: mismas entradas => misma salida. Sin IA ni aleatoriedad.
 * - Ante la duda, escala el nivel de urgencia (fail-safe).
 */

export const SALUD_RULES_VERSION = 'salud-ge-1.0.0';

export const SALUD_DISCLAIMER =
  'Esto es información general y orientación sobre signos de alarma, no un diagnóstico ni una prescripción. ' +
  'Solo el personal sanitario que te examine puede decir qué tienes y qué tratamiento necesitas. ' +
  'Si los síntomas empeoran o aparecen signos de alarma, acude de inmediato al centro de salud u hospital más cercano.';

export type NivelUrgencia = 'emergencia' | 'urgente_hoy' | 'consulta_pronto' | 'informativo';

export interface FichaSalud {
  id: string;
  titulo: string;
  resumen: string;
  contexto_ge: string;
  prevencion: string[];
  signos_alarma: string[];
  que_hacer: string[];
  que_no_hacer: string[];
  donde_acudir: string;
}

export const FICHAS_SALUD: FichaSalud[] = [
  {
    id: 'paludismo',
    titulo: 'Paludismo (malaria)',
    resumen:
      'Enfermedad transmitida por picaduras de mosquito, muy frecuente en Guinea Ecuatorial. ' +
      'La fiebre es su signo más habitual, pero la fiebre también puede deberse a muchas otras causas: ' +
      'solo una prueba realizada en un centro sanitario puede confirmarlo.',
    contexto_ge:
      'El riesgo existe todo el año en Bioko y en la región continental (Río Muni), también en zonas urbanas como Malabo y Bata. ' +
      'Los niños menores de 5 años y las mujeres embarazadas son los grupos con más riesgo de formas graves.',
    prevencion: [
      'Dormir cada noche bajo mosquitera impregnada, también los niños y las embarazadas.',
      'Eliminar aguas estancadas cerca de la vivienda (recipientes, neumáticos, charcos).',
      'Usar ropa que cubra brazos y piernas al anochecer y proteger puertas y ventanas si es posible.',
      'En el embarazo, acudir a todos los controles prenatales: allí te informarán de las medidas de prevención indicadas para ti.',
    ],
    signos_alarma: [
      'Convulsiones, pérdida de conocimiento o somnolencia de la que cuesta despertar.',
      'No poder beber, mamar o vomitar todo lo que se ingiere.',
      'Dificultad para respirar, respiración muy rápida o hundimiento del pecho al respirar.',
      'Palidez intensa, orina muy oscura o escasa, ictericia (ojos amarillos).',
      'Fiebre en un bebé menor de 3 meses o en una mujer embarazada.',
    ],
    que_hacer: [
      'Ante fiebre, acudir el mismo día al centro de salud para que realicen la prueba del paludismo.',
      'Mantener la hidratación con líquidos en pequeñas cantidades frecuentes.',
      'Si hay algún signo de alarma, ir de inmediato a urgencias del hospital más cercano, sin esperar a la mañana siguiente.',
    ],
    que_no_hacer: [
      'No automedicarse ni tomar medicamentos guardados de otra persona o de una enfermedad anterior.',
      'No esperar varios días en casa a ver si la fiebre baja sola, sobre todo en niños pequeños y embarazadas.',
      'No dar por hecho que toda fiebre es paludismo: otras enfermedades también dan fiebre y necesitan atención.',
    ],
    donde_acudir:
      'Centro de salud más cercano para la prueba; hospital de distrito o regional si hay signos de alarma.',
  },
  {
    id: 'fiebre',
    titulo: 'Fiebre',
    resumen:
      'La fiebre es un signo, no una enfermedad. En Guinea Ecuatorial puede acompañar al paludismo, ' +
      'infecciones respiratorias, urinarias, de la piel y otras causas. Su importancia depende de la edad, ' +
      'la duración y los signos que la acompañan.',
    contexto_ge:
      'Por la frecuencia del paludismo, toda fiebre en la zona debe valorarse en un centro sanitario, ' +
      'especialmente en menores de 5 años y embarazadas.',
    prevencion: [
      'Mosquitera cada noche y eliminación de aguas estancadas.',
      'Lavado de manos con agua y jabón, agua de bebida segura y alimentos bien cocinados.',
      'Mantener al día el calendario de vacunación de los niños según indique el centro de salud.',
    ],
    signos_alarma: [
      'Bebé menor de 3 meses con fiebre, o niño que no puede beber/mamar o vomita todo.',
      'Convulsiones, rigidez de cuello, manchas en la piel que no desaparecen al presionar.',
      'Dificultad para respirar, dolor intenso en el pecho o en el abdomen.',
      'Somnolencia excesiva, confusión o dificultad para despertar.',
      'Fiebre que dura más de 2-3 días o que reaparece tras mejorar.',
    ],
    que_hacer: [
      'Acudir el mismo día al centro de salud, sobre todo si es un niño pequeño o una embarazada.',
      'Ofrecer líquidos con frecuencia y ropa ligera; anotar desde cuándo hay fiebre y qué otros síntomas hay.',
      'Llevar la cartilla de vacunación del niño si la tienes.',
    ],
    que_no_hacer: [
      'No automedicarse ni dar medicamentos de otra persona; la dosis y el producto deben indicarlos el personal sanitario.',
      'No aplicar remedios que retrasen la ida al centro si hay signos de alarma.',
    ],
    donde_acudir: 'Centro de salud más cercano; urgencias del hospital si hay signos de alarma.',
  },
  {
    id: 'diarrea',
    titulo: 'Diarrea y deshidratación',
    resumen:
      'La diarrea hace perder agua y sales. El peligro principal, sobre todo en niños pequeños, ' +
      'es la deshidratación. Puede deberse a agua o alimentos contaminados y a otras infecciones; ' +
      'solo la valoración sanitaria puede determinar la causa.',
    contexto_ge:
      'El riesgo aumenta donde el agua de bebida no es segura. Hervir o tratar el agua, lavarse las manos ' +
      'y conservar bien los alimentos reduce mucho los casos en los hogares de Guinea Ecuatorial.',
    prevencion: [
      'Beber agua hervida o tratada y guardarla en recipientes limpios y tapados.',
      'Lavarse las manos con agua y jabón antes de comer y cocinar, y después de ir al baño o cambiar al bebé.',
      'Lavar frutas y verduras, cocinar bien los alimentos y no dejar comida cocinada muchas horas a temperatura ambiente.',
      'Usar letrina o inodoro y mantener alejadas las heces de niños y animales de la zona de cocina y del agua.',
    ],
    signos_alarma: [
      'Ojos hundidos, boca muy seca, llanto sin lágrimas o piel que tarda en volver al pellizcarla.',
      'Orina muy escasa o ausente durante muchas horas.',
      'Sangre en las heces, vómitos repetidos o no poder beber.',
      'Somnolencia, debilidad marcada o convulsiones.',
      'Diarrea en un bebé menor de 6 meses, o que dura más de 2 días en un niño pequeño.',
    ],
    que_hacer: [
      'Dar líquidos en pequeñas cantidades y con frecuencia; si el centro de salud te dio suero oral, usarlo siguiendo sus instrucciones o las del envase.',
      'Seguir alimentando al niño y mantener la lactancia materna.',
      'Acudir el mismo día al centro de salud si es un niño pequeño, hay vómitos o signos de deshidratación; de inmediato si hay signos de alarma.',
    ],
    que_no_hacer: [
      'No dar medicamentos contra la diarrea ni antibióticos por cuenta propia.',
      'No suspender la lactancia ni dejar al niño sin líquidos «para que se le corte» la diarrea.',
      'No preparar bebidas caseras con proporciones improvisadas de sal y azúcar: un exceso puede ser peligroso.',
    ],
    donde_acudir: 'Centro de salud más cercano; urgencias del hospital si hay signos de deshidratación o sangre en heces.',
  },
  {
    id: 'tuberculosis',
    titulo: 'Tos prolongada y tuberculosis (TB)',
    resumen:
      'Una tos que dura 2-3 semanas o más necesita valoración en un centro sanitario. ' +
      'La tuberculosis es una de las causas posibles, pero no la única: solo las pruebas del centro pueden confirmarlo. ' +
      'La TB tiene tratamiento, y detectarla pronto protege a la persona y a su familia.',
    contexto_ge:
      'La TB se transmite por el aire en espacios cerrados y con mucha gente. Ventilar la vivienda y ' +
      'acudir pronto ante tos prolongada son medidas clave en Guinea Ecuatorial.',
    prevencion: [
      'Ventilar a diario las habitaciones y evitar dormir hacinados si es posible.',
      'Cubrirse la boca al toser y no escupir en el suelo.',
      'Si convives con una persona en tratamiento por TB, preguntar en el centro de salud si debes hacerte una revisión.',
      'Mantener la vacunación infantil al día según el calendario del centro de salud.',
    ],
    signos_alarma: [
      'Tos con sangre.',
      'Dificultad para respirar o dolor intenso en el pecho.',
      'Fiebre alta persistente, pérdida de peso importante o sudores nocturnos.',
      'Tos de 2-3 semanas o más, aunque no haya otros síntomas.',
    ],
    que_hacer: [
      'Acudir al centro de salud y explicar desde cuándo dura la tos; allí decidirán qué pruebas hacer.',
      'Si te dan un tratamiento, tomarlo completo hasta el final aunque te sientas mejor, y acudir a las revisiones.',
      'Avisar a las personas que conviven contigo para que pregunten en el centro si necesitan revisión.',
    ],
    que_no_hacer: [
      'No automedicarse ni comprar tratamientos por cuenta propia: un tratamiento incompleto o inadecuado puede crear resistencia.',
      'No ocultar la tos prolongada por vergüenza: es frecuente y tiene solución si se atiende pronto.',
    ],
    donde_acudir: 'Centro de salud u hospital de distrito; allí te orientarán sobre las pruebas y el programa de TB.',
  },
  {
    id: 'hipertension',
    titulo: 'Presión arterial alta (hipertensión)',
    resumen:
      'La presión arterial alta suele no dar síntomas, pero con el tiempo daña el corazón, el cerebro, ' +
      'los riñones y los ojos. Solo se detecta midiéndola, y su manejo debe indicarlo el personal sanitario tras valorarte.',
    contexto_ge:
      'Cada vez es más frecuente en adultos de Guinea Ecuatorial, también en personas jóvenes. ' +
      'Medirse la presión en el centro de salud o la farmacia, aunque uno se sienta bien, permite detectarla a tiempo.',
    prevencion: [
      'Reducir la sal en la comida y evitar añadir sal extra en la mesa.',
      'Moverse a diario (caminar, trabajo físico, deporte) y mantener un peso saludable.',
      'Evitar el tabaco y limitar el alcohol.',
      'Comer más verduras, frutas y legumbres y menos fritos y bebidas azucaradas.',
      'Medirse la presión periódicamente, sobre todo a partir de los 40 años o si hay familiares con hipertensión.',
    ],
    signos_alarma: [
      'Presión muy alta (por ejemplo 180/120 o más) aunque no haya síntomas.',
      'Dolor u opresión en el pecho, dificultad para respirar.',
      'Dolor de cabeza intenso y repentino, visión borrosa o pérdida de visión.',
      'Debilidad o adormecimiento de un lado del cuerpo, dificultad para hablar.',
      'En el embarazo: presión alta con dolor de cabeza, visión borrosa o hinchazón marcada.',
    ],
    que_hacer: [
      'Si la presión es muy alta o hay signos de alarma, acudir de inmediato a urgencias.',
      'Si la presión sale alta sin síntomas, repetir la medición en reposo y acudir al centro de salud en los próximos días para confirmarla.',
      'Anotar las mediciones con fecha y hora y llevarlas a la consulta.',
    ],
    que_no_hacer: [
      'No tomar medicamentos para la presión de otra persona ni ajustar por cuenta propia un tratamiento ya indicado.',
      'No suspender un tratamiento indicado porque «ya me siento bien»: la hipertensión no se nota.',
    ],
    donde_acudir: 'Centro de salud para control periódico; urgencias del hospital ante cifras muy altas o signos de alarma.',
  },
  {
    id: 'salud_materna',
    titulo: 'Salud materna y embarazo',
    resumen:
      'Los controles prenatales periódicos protegen a la madre y al bebé: permiten detectar a tiempo ' +
      'problemas como la presión alta, la anemia o el paludismo. Ante cualquier signo de alarma en el embarazo, ' +
      'no hay que esperar a la próxima cita.',
    contexto_ge:
      'En Guinea Ecuatorial se recomienda iniciar los controles prenatales pronto y acudir a todas las citas ' +
      'en el centro de salud u hospital, dormir bajo mosquitera y planificar con tiempo dónde será el parto.',
    prevencion: [
      'Acudir a todos los controles prenatales y llevar siempre la cartilla de embarazo.',
      'Dormir cada noche bajo mosquitera impregnada.',
      'Comer variado (verduras, legumbres, pescado, carne, huevos, frutas) y beber agua segura.',
      'Evitar alcohol y tabaco, y no tomar medicamentos sin consultar antes con el personal sanitario.',
      'Planificar el transporte y el lugar del parto con antelación, sobre todo si vives lejos del hospital.',
    ],
    signos_alarma: [
      'Sangrado vaginal en cualquier momento del embarazo.',
      'Dolor abdominal intenso, contracciones antes de tiempo o salida de líquido por la vagina.',
      'Dolor de cabeza intenso, visión borrosa, hinchazón marcada de cara o manos.',
      'Fiebre, convulsiones o pérdida de conocimiento.',
      'El bebé se mueve mucho menos de lo habitual o deja de moverse.',
      'Después del parto: sangrado abundante, fiebre, dolor intenso o mal olor del flujo.',
    ],
    que_hacer: [
      'Ante cualquier signo de alarma, acudir de inmediato al hospital o centro de salud más cercano, a cualquier hora.',
      'Llevar la cartilla de embarazo y avisar a un familiar.',
      'Si hay fiebre, acudir el mismo día: en el embarazo la fiebre siempre necesita valoración.',
    ],
    que_no_hacer: [
      'No esperar en casa a ver si el sangrado, el dolor o la fiebre pasan solos.',
      'No tomar medicamentos ni remedios sin consultar: algunos pueden dañar al bebé.',
    ],
    donde_acudir:
      'Controles: centro de salud u hospital. Signos de alarma: urgencias del hospital más cercano, de inmediato.',
  },
];

export interface EntradaSalud {
  texto: string;
  edadAnos: number | null;
  edadMeses: number | null;
  embarazo: boolean;
  temperaturaC: number | null;
  sistolica: number | null;
  diastolica: number | null;
  duracionDias: number | null;
}

interface Regla {
  nivel: NivelUrgencia;
  motivo: string;
  /** Patrones sobre texto normalizado (sin acentos, minúsculas). */
  patrones?: RegExp[];
  /** Condición sobre datos estructurados. */
  condicion?: (e: EntradaSalud) => boolean;
  fichas?: string[];
}

const R = (s: string) => new RegExp(s);

const REGLAS: Regla[] = [
  // ---- Emergencia: acudir ahora ----
  { nivel: 'emergencia', motivo: 'Pérdida de conocimiento o dificultad para despertar', patrones: [R('inconsciente|perdio el conocimiento|no despierta|no responde|desmayo prolongado')] },
  { nivel: 'emergencia', motivo: 'Convulsiones', patrones: [R('convulsion|convulsiones|ataque epileptico')] },
  { nivel: 'emergencia', motivo: 'Dificultad grave para respirar', patrones: [R('no puede respirar|dificultad (grave )?para respirar|le cuesta respirar|respiracion muy rapida|hundimiento del pecho|labios morados|labios azules')] },
  { nivel: 'emergencia', motivo: 'Dolor u opresión intensa en el pecho', patrones: [R('dolor (intenso |fuerte )?en el pecho|opresion en el pecho|dolor de pecho')] },
  { nivel: 'emergencia', motivo: 'Signos compatibles con un problema neurológico agudo (debilidad de un lado, dificultad para hablar)', patrones: [R('no puede mover (el brazo|la pierna|un lado)|debilidad de un lado|boca torcida|no puede hablar|habla raro|paralisis')] },
  { nivel: 'emergencia', motivo: 'Sangrado abundante o vómitos/heces con sangre', patrones: [R('sangrado abundante|vomita sangre|vomito con sangre|heces con sangre|sangre en las heces|sangre en el vomito|hemorragia')] },
  { nivel: 'emergencia', motivo: 'No puede beber ni mamar, o vomita todo lo que ingiere', patrones: [R('no puede beber|no puede mamar|vomita todo|no traga')] },
  { nivel: 'emergencia', motivo: 'Rigidez de cuello con fiebre', patrones: [R('rigidez de cuello|cuello rigido')], fichas: ['fiebre'] },
  { nivel: 'emergencia', motivo: 'Signos de deshidratación grave (ojos hundidos, sin lágrimas, orina ausente, piel que no vuelve)', patrones: [R('ojos hundidos|sin lagrimas|no orina|no ha orinado|piel.*no vuelve|boca muy seca')], fichas: ['diarrea'] },
  { nivel: 'emergencia', motivo: 'Sangrado vaginal durante el embarazo', patrones: [R('sangrado vaginal|sangra por la vagina')], condicion: (e) => e.embarazo, fichas: ['salud_materna'] },
  { nivel: 'emergencia', motivo: 'El bebé se mueve mucho menos o ha dejado de moverse', patrones: [R('no se mueve el bebe|bebe no se mueve|se mueve mucho menos|dejo de moverse')], fichas: ['salud_materna'] },
  { nivel: 'emergencia', motivo: 'Presión arterial muy alta (180/120 o más)', condicion: (e) => (e.sistolica !== null && e.sistolica >= 180) || (e.diastolica !== null && e.diastolica >= 120), fichas: ['hipertension'] },
  { nivel: 'emergencia', motivo: 'Presión alta en el embarazo (160/110 o más)', condicion: (e) => e.embarazo && ((e.sistolica !== null && e.sistolica >= 160) || (e.diastolica !== null && e.diastolica >= 110)), fichas: ['hipertension', 'salud_materna'] },
  { nivel: 'emergencia', motivo: 'Temperatura muy alta (40 °C o más)', condicion: (e) => e.temperaturaC !== null && e.temperaturaC >= 40, fichas: ['fiebre', 'paludismo'] },

  // ---- Urgente hoy ----
  { nivel: 'urgente_hoy', motivo: 'Fiebre en bebé menor de 3 meses', patrones: [R('fiebre|temperatura alta|calentura')], condicion: (e) => e.edadMeses !== null && e.edadMeses < 3, fichas: ['fiebre', 'paludismo'] },
  { nivel: 'urgente_hoy', motivo: 'Fiebre durante el embarazo', patrones: [R('fiebre|temperatura alta|calentura')], condicion: (e) => e.embarazo, fichas: ['fiebre', 'paludismo', 'salud_materna'] },
  { nivel: 'urgente_hoy', motivo: 'Temperatura de 39 °C o más', condicion: (e) => e.temperaturaC !== null && e.temperaturaC >= 39, fichas: ['fiebre', 'paludismo'] },
  { nivel: 'urgente_hoy', motivo: 'Tos con sangre', patrones: [R('tos con sangre|escupe sangre|tose sangre')], fichas: ['tuberculosis'] },
  { nivel: 'urgente_hoy', motivo: 'Dolor abdominal intenso', patrones: [R('dolor (intenso|fuerte) (en el )?(abdomen|vientre|barriga)|dolor abdominal intenso')] },
  { nivel: 'urgente_hoy', motivo: 'Dolor de cabeza intenso', patrones: [R('dolor de cabeza (intenso|fuerte)|cefalea intensa')], fichas: ['hipertension'] },
  { nivel: 'urgente_hoy', motivo: 'Visión borrosa o pérdida de visión', patrones: [R('vision borrosa|ve borroso|perdio la vision|no ve bien')], fichas: ['hipertension'] },
  { nivel: 'urgente_hoy', motivo: 'Vómitos repetidos', patrones: [R('vomitos repetidos|vomita mucho|vomitando mucho|no para de vomitar')], fichas: ['diarrea', 'fiebre'] },
  { nivel: 'urgente_hoy', motivo: 'Hinchazón marcada de cara o manos en el embarazo', patrones: [R('hinchazon.*(cara|manos)|cara hinchada|manos hinchadas')], condicion: (e) => e.embarazo, fichas: ['salud_materna', 'hipertension'] },
  { nivel: 'urgente_hoy', motivo: 'Salida de líquido por la vagina o contracciones antes de tiempo', patrones: [R('salida de liquido|rompio aguas|contracciones')], condicion: (e) => e.embarazo, fichas: ['salud_materna'] },
  { nivel: 'urgente_hoy', motivo: 'Presión arterial alta (160/100 o más)', condicion: (e) => (e.sistolica !== null && e.sistolica >= 160) || (e.diastolica !== null && e.diastolica >= 100), fichas: ['hipertension'] },
  { nivel: 'urgente_hoy', motivo: 'Somnolencia excesiva o confusión', patrones: [R('muy somnoliento|somnolencia excesiva|confundido|confusion|letargo')] },
  { nivel: 'urgente_hoy', motivo: 'Orina muy escasa u oscura', patrones: [R('orina (muy )?(escasa|oscura)|orina poco|pipi oscuro')] },
  { nivel: 'urgente_hoy', motivo: 'Ojos amarillos (ictericia)', patrones: [R('ojos amarillos|piel amarilla|ictericia')], fichas: ['paludismo'] },
  { nivel: 'urgente_hoy', motivo: 'Diarrea en bebé menor de 6 meses', patrones: [R('diarrea')], condicion: (e) => e.edadMeses !== null && e.edadMeses < 6, fichas: ['diarrea'] },

  // ---- Consulta pronto (24-48 h) ----
  { nivel: 'consulta_pronto', motivo: 'Fiebre: en Guinea Ecuatorial debe valorarse en un centro sanitario (prueba de paludismo)', patrones: [R('fiebre|calentura|cuerpo caliente|escalofrios')], fichas: ['fiebre', 'paludismo'] },
  { nivel: 'consulta_pronto', motivo: 'Temperatura de 38 °C o más', condicion: (e) => e.temperaturaC !== null && e.temperaturaC >= 38, fichas: ['fiebre', 'paludismo'] },
  { nivel: 'consulta_pronto', motivo: 'Diarrea', patrones: [R('diarrea|heces liquidas|deposiciones liquidas')], fichas: ['diarrea'] },
  { nivel: 'consulta_pronto', motivo: 'Tos de 2 semanas o más', patrones: [R('tos')], condicion: (e) => e.duracionDias !== null && e.duracionDias >= 14, fichas: ['tuberculosis'] },
  { nivel: 'consulta_pronto', motivo: 'Tos prolongada con pérdida de peso o sudores nocturnos', patrones: [R('perdida de peso|ha adelgazado|sudores nocturnos|suda por la noche')], fichas: ['tuberculosis'] },
  { nivel: 'consulta_pronto', motivo: 'Presión arterial elevada (140/90 o más): hay que confirmarla en el centro de salud', condicion: (e) => (e.sistolica !== null && e.sistolica >= 140) || (e.diastolica !== null && e.diastolica >= 90), fichas: ['hipertension'] },
  { nivel: 'consulta_pronto', motivo: 'Síntomas que duran 3 días o más sin mejorar', condicion: (e) => e.duracionDias !== null && e.duracionDias >= 3 },
  { nivel: 'consulta_pronto', motivo: 'Dolor al orinar', patrones: [R('dolor al orinar|arde al orinar|escozor al orinar')] },
  { nivel: 'consulta_pronto', motivo: 'Herida con enrojecimiento creciente, pus o mal olor', patrones: [R('herida.*(pus|mal olor|enrojec)|pus en')] },
];

const FICHA_KEYWORDS: Record<string, RegExp> = {
  paludismo: R('paludismo|malaria|mosquito|escalofrios'),
  fiebre: R('fiebre|calentura|temperatura'),
  diarrea: R('diarrea|heces liquidas|deshidrat|vomit'),
  tuberculosis: R('tuberculosis|\\btb\\b|tos'),
  hipertension: R('hipertension|presion (arterial|alta)|tension alta'),
  salud_materna: R('embaraz|parto|prenatal|bebe se mueve|contracciones'),
};

const NIVEL_INFO: Record<NivelUrgencia, { titulo: string; accion: string; plazo: string }> = {
  emergencia: {
    titulo: 'Acude ahora a urgencias',
    accion:
      'Hay signos de alarma que necesitan atención inmediata. Ve ahora mismo a urgencias del hospital más cercano ' +
      'o pide ayuda a alguien cercano para que te lleve. No esperes a ver si mejora.',
    plazo: 'ahora',
  },
  urgente_hoy: {
    titulo: 'Acude hoy a un centro sanitario',
    accion:
      'Hay signos que deben valorarse hoy mismo. Acude hoy al centro de salud u hospital más cercano; ' +
      'si empeora o aparece un signo de alarma, ve de inmediato a urgencias.',
    plazo: 'hoy',
  },
  consulta_pronto: {
    titulo: 'Consulta en un centro de salud en 24-48 horas',
    accion:
      'Conviene que te valore el personal sanitario en las próximas 24-48 horas (hoy si es un niño pequeño o una embarazada). ' +
      'Vigila los signos de alarma de las fichas y acude antes si aparecen.',
    plazo: '24-48 horas',
  },
  informativo: {
    titulo: 'Sin signos de alarma detectados en lo que describes',
    accion:
      'Con la información aportada no se detectan signos de alarma, pero esto no descarta un problema de salud. ' +
      'Si los síntomas continúan, empeoran o te preocupa, acude al centro de salud. Revisa las fichas informativas.',
    plazo: 'si persisten los síntomas',
  },
};

const ORDEN: Record<NivelUrgencia, number> = {
  informativo: 0,
  consulta_pronto: 1,
  urgente_hoy: 2,
  emergencia: 3,
};

export function normalizarTexto(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** true si el patrón aparece y no está negado («sin fiebre», «no tiene fiebre»). */
function apareceSinNegar(texto: string, patron: RegExp): boolean {
  const global = new RegExp(patron.source, 'g');
  let m: RegExpExecArray | null;
  while ((m = global.exec(texto)) !== null) {
    const antes = texto.slice(Math.max(0, m.index - 24), m.index);
    if (!/\b(sin|no|niega|nunca|tampoco)\b[^.,;]*$/.test(antes)) return true;
    if (m.index === global.lastIndex) global.lastIndex += 1;
  }
  return false;
}

export interface ResultadoSalud {
  nivel: NivelUrgencia;
  titulo: string;
  accion_inmediata: string;
  plazo: string;
  motivos: string[];
  fichas_relevantes: FichaSalud[];
  recomendaciones_generales: string[];
  que_no_hacer: string[];
  disclaimer: string;
  version_reglas: string;
  es_diagnostico: false;
  es_prescripcion: false;
}

export function evaluarSalud(entrada: EntradaSalud): ResultadoSalud {
  const texto = normalizarTexto(entrada.texto || '');
  const motivosPorNivel: { nivel: NivelUrgencia; motivo: string }[] = [];
  const fichaIds = new Set<string>();
  let nivel: NivelUrgencia = 'informativo';

  for (const regla of REGLAS) {
    const porTexto = regla.patrones ? regla.patrones.some((p) => apareceSinNegar(texto, p)) : false;
    const porDatos = regla.condicion ? regla.condicion(entrada) : false;
    // Si la regla combina texto y datos, exige ambos; si solo tiene uno, basta ese.
    const activa =
      regla.patrones && regla.condicion ? porTexto && porDatos : porTexto || porDatos;
    if (!activa) continue;
    if (ORDEN[regla.nivel] > ORDEN[nivel]) nivel = regla.nivel;
    if (!motivosPorNivel.some((m) => m.motivo === regla.motivo)) {
      motivosPorNivel.push({ nivel: regla.nivel, motivo: regla.motivo });
    }
    (regla.fichas || []).forEach((f) => fichaIds.add(f));
  }

  // Fichas por palabras clave y por contexto (embarazo / cifras de presión).
  for (const [id, patron] of Object.entries(FICHA_KEYWORDS)) {
    if (apareceSinNegar(texto, patron)) fichaIds.add(id);
  }
  if (entrada.embarazo) fichaIds.add('salud_materna');
  if (entrada.sistolica !== null || entrada.diastolica !== null) fichaIds.add('hipertension');
  if (entrada.temperaturaC !== null && entrada.temperaturaC >= 37.5) {
    fichaIds.add('fiebre');
    fichaIds.add('paludismo');
  }
  // Fiebre sin ficha asociada en GE: siempre ofrecer paludismo + fiebre.
  if (fichaIds.has('fiebre')) fichaIds.add('paludismo');

  const fichas = FICHAS_SALUD.filter((f) => fichaIds.has(f.id));
  const info = NIVEL_INFO[nivel];
  // Solo los motivos del nivel más alto alcanzado (evita duplicar, p. ej.,
  // «presión 140/90» cuando ya hay emergencia por 180/120).
  const motivos = motivosPorNivel.filter((m) => m.nivel === nivel).map((m) => m.motivo);

  return {
    nivel,
    titulo: info.titulo,
    accion_inmediata: info.accion,
    plazo: info.plazo,
    motivos,
    fichas_relevantes: fichas,
    recomendaciones_generales: [
      'Acude al centro de salud u hospital más cercano según el plazo indicado; lleva tu cartilla de salud o de vacunación si la tienes.',
      'Explica desde cuándo tienes los síntomas, si hay fiebre y qué has tomado, si has tomado algo.',
      'Mantén la hidratación con líquidos en pequeñas cantidades frecuentes si puedes beber con normalidad.',
      'Duerme bajo mosquitera y mantén el agua de bebida segura y tapada.',
    ],
    que_no_hacer: [
      'No te automediques ni tomes medicamentos de otra persona o guardados de otra enfermedad.',
      'No esperes en casa si aparecen signos de alarma: convulsiones, dificultad para respirar, sangrado, no poder beber o somnolencia de la que cuesta despertar.',
    ],
    disclaimer: SALUD_DISCLAIMER,
    version_reglas: SALUD_RULES_VERSION,
    es_diagnostico: false,
    es_prescripcion: false,
  };
}
