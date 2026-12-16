import { NextResponse } from 'next/server';

// OTP login is DISABLED until a real SMS provider is configured.
// The previous implementation returned the code in the response and accepted
// a master code; that was not authentication. Agrotec works in guest mode
// with per-device/IP limits instead of pretending to verify identity.
export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error: 'Inicio de sesión por SMS no disponible todavía. Usa Agrotec en modo invitado.',
      mode: 'guest',
    },
    { status: 410 },
  );
}
