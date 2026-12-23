// Emisor Agrotec -> CRM AiDA (webhook firmado). Destino en el repo de
// producción: lib/crm-emitter.ts (import "@/lib/crm-emitter").
//
// Reglas (auditoría 23 dic 2026):
// - Fire-and-forget con timeout 2,5 s, SIEMPRE después de guardar en origen.
//   Si el CRM falla, Agrotec nunca se cae ni se ralentiza para el cliente.
// - Sin AIDA_CRM_WEBHOOK_SECRET en el entorno = apagado, no envía nada.
// - Solo identidad real (teléfono >=9 dígitos o correo). Diagnóstico
//   anónimo/invitado (android-<uuid>, ios-<uuid>, web-<uuid>, "guest")
//   NO se envía: sin identidad no hay ficha.
// - Lista blanca de datos: cultivo, condicion, confianza, severidad,
//   plan, ciudad. Nunca foto, GPS, dirección exacta, tokens ni códigos
//   de activación (todo campo no listado se descarta aquí, en origen,
//   además del sanitize del receptor).
import { createHash, createHmac } from "crypto";

export const CRM_EVENTS_URL = "https://crm.aidage.tech/api/crm-events";
export const CRM_TIMEOUT_MS = 2500;

export type AgrotecEventType = "registro" | "diagnostico" | "suscripcion" | "soporte";

export interface AgrotecCrmDatos {
  cultivo?: string | null;
  condicion?: string | null;
  confianza?: number | null;
  severidad?: string | null;
  plan?: string | null;
  ciudad?: string | null;
}

export interface AgrotecCrmEventInput {
  type: AgrotecEventType;
  eventId: string;
  phone?: string | null;
  email?: string | null;
  nombre?: string | null;
  datos?: AgrotecCrmDatos & Record<string, unknown>;
}

const TYPES: AgrotecEventType[] = ["registro", "diagnostico", "suscripcion", "soporte"];
const str = (v: unknown, n: number): string | null =>
  v == null ? null : String(v).slice(0, n) || null;
const num = (v: unknown): number | null =>
  v != null && Number.isFinite(Number(v)) ? Number(v) : null;

/** Teléfono real (no id de invitado) o correo válido; si no, null. */
export function identifiedIdentity(phone?: string | null, email?: string | null) {
  const rawPhone = String(phone || "").trim();
  const compact = rawPhone.replace(/[\s()-]/g, "");
  const isGuestId = /^(android|ios|web)-[A-Za-z0-9-]{8,64}$/.test(rawPhone) || rawPhone === "guest";
  const digits = compact.replace(/\D/g, "");
  const validPhone = !isGuestId && /^\+?\d{9,15}$/.test(compact) && digits.length >= 9
    ? compact
    : null;
  const em = String(email || "").trim().toLowerCase();
  const validEmail = /^[\w.+-]+@[\w-]+\.[\w.]+$/.test(em) ? em : null;
  if (!validPhone && !validEmail) return null;
  return { phone: validPhone, email: validEmail };
}

/** Lista blanca: descarta foto/GPS/dirección/tokens/códigos y todo lo demás. */
export function sanitizeDatos(d: AgrotecCrmDatos & Record<string, unknown> = {}) {
  return {
    cultivo: str(d.cultivo, 80),
    condicion: str(d.condicion, 120),
    confianza: num(d.confianza),
    severidad: str(d.severidad, 40),
    plan: str(d.plan, 40),
    ciudad: str(d.ciudad, 60),
  };
}

/** Construye el evento o devuelve null si no debe enviarse. */
export function buildEvent(input: AgrotecCrmEventInput, now: number = Date.now()) {
  if (!TYPES.includes(input.type)) return null;
  const eventId = str(input.eventId, 80);
  if (!eventId) return null;
  const identity = identifiedIdentity(input.phone, input.email);
  if (!identity) return null; // anónimo/invitado: no se envía
  return {
    source: "agrotec" as const,
    type: input.type,
    event_id: eventId,
    phone: identity.phone,
    email: identity.email,
    nombre: str(input.nombre, 80),
    ts: now,
    datos: sanitizeDatos(input.datos || {}),
  };
}

export function signEvent(secret: string, timestamp: string, rawBody: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
}

/** Hash irreversible para event_id determinista sin filtrar el código. */
export function opaqueId(value: string): string {
  return createHash("sha256").update(String(value)).digest("hex").slice(0, 24);
}

interface EmitDeps {
  secret?: string;
  url?: string;
  fetchFn?: typeof fetch;
  now?: () => number;
}

/**
 * Envía el evento firmado. Devuelve true si el CRM aceptó (2xx).
 * Nunca lanza: cualquier fallo devuelve false.
 */
export async function emitCrmEvent(
  input: AgrotecCrmEventInput,
  deps: EmitDeps = {},
): Promise<boolean> {
  try {
    const secret = deps.secret ?? process.env.AIDA_CRM_WEBHOOK_SECRET;
    if (!secret) return false; // apagado por defecto
    const now = deps.now ? deps.now() : Date.now();
    const event = buildEvent(input, now);
    if (!event) return false;
    const rawBody = JSON.stringify(event);
    const ts = String(now);
    const fetchFn = deps.fetchFn ?? fetch;
    const res = await fetchFn(deps.url ?? CRM_EVENTS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-aida-source": "agrotec",
        "x-aida-timestamp": ts,
        "x-aida-signature": signEvent(secret, ts, rawBody),
      },
      body: rawBody,
      signal: AbortSignal.timeout(CRM_TIMEOUT_MS),
    });
    return res.ok;
  } catch {
    return false; // el CRM caído nunca afecta a Agrotec
  }
}

/** Fire-and-forget: no bloquea la respuesta al cliente. */
export function emitCrmEventFireAndForget(input: AgrotecCrmEventInput): void {
  void emitCrmEvent(input).catch(() => {});
}

// --- Ayudantes por evento (event_id determinista = dedupe en el CRM) ---

/** Primer alta de perfil identificado (profileId = id guardado en origen). */
export function emitRegistro(args: {
  profileId: string; phone?: string | null; email?: string | null;
  nombre?: string | null; ciudad?: string | null; plan?: string | null;
}): void {
  emitCrmEventFireAndForget({
    type: "registro",
    eventId: `agrotec:registro:${args.profileId}`,
    phone: args.phone, email: args.email, nombre: args.nombre,
    datos: { ciudad: args.ciudad, plan: args.plan },
  });
}

/** Diagnóstico YA guardado y solo con sesión identificada. */
export function emitDiagnostico(args: {
  diagnosisId: string; phone?: string | null; email?: string | null;
  cultivo?: string | null; condicion?: string | null;
  confianza?: number | null; severidad?: string | null;
  ciudad?: string | null; plan?: string | null;
}): void {
  emitCrmEventFireAndForget({
    type: "diagnostico",
    eventId: `agrotec:diagnostico:${args.diagnosisId}`,
    phone: args.phone, email: args.email,
    datos: {
      cultivo: args.cultivo, condicion: args.condicion,
      confianza: args.confianza, severidad: args.severidad,
      ciudad: args.ciudad, plan: args.plan,
    },
  });
}

/**
 * Suscripción activada. activationCode solo se usa para derivar un
 * event_id opaco (hash); el código nunca viaja al CRM.
 */
export function emitSuscripcion(args: {
  phone?: string | null; email?: string | null;
  activationCode: string; plan?: string | null; ciudad?: string | null;
}): void {
  emitCrmEventFireAndForget({
    type: "suscripcion",
    eventId: `agrotec:suscripcion:${opaqueId(args.activationCode.trim().toUpperCase())}`,
    phone: args.phone, email: args.email,
    datos: { plan: args.plan || "premium", ciudad: args.ciudad },
  });
}

/** Solicitud de soporte identificada (ticketId = id guardado en origen). */
export function emitSoporte(args: {
  ticketId: string; phone?: string | null; email?: string | null;
  nombre?: string | null; ciudad?: string | null; plan?: string | null;
}): void {
  emitCrmEventFireAndForget({
    type: "soporte",
    eventId: `agrotec:soporte:${args.ticketId}`,
    phone: args.phone, email: args.email, nombre: args.nombre,
    datos: { ciudad: args.ciudad, plan: args.plan },
  });
}
