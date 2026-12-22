# Agrotec iOS

Proyecto SwiftUI nativo de Agrotec para iPhone y iPad, iOS 16+.

- Bundle ID: `com.agrotec.app`
- Versión: `3.16.18` (build `59`)
- Backend: `https://agrotec-production.vercel.app`
- Sin claves ni proveedores en el cliente.

## Funciones

Inicio simplificado, cámara AVFoundation con marco 4:5, enfoque táctil, linterna, galería, revisión, diagnóstico, tratamiento, seguimiento, historial local, provincia, cultivos/ayuda/perfil, asistente chat con voz y lectura por voz.

## Compilar en un Mac

1. Abre `Agrotec.xcodeproj` con Xcode 15 o superior.
2. En **Signing & Capabilities**, elige tu equipo de Apple Developer.
3. Conecta un iPhone o elige un simulador.
4. Pulsa **Run**.

La cámara, el micrófono y el reconocimiento de voz deben probarse en un iPhone real.

## Compilar sin firma con GitHub Actions

Sube esta carpeta a un repositorio de GitHub y ejecuta el workflow **Build Agrotec iOS (unsigned)**. Generará el artefacto `Agrotec-iOS-unsigned` con `Agrotec-unsigned.ipa`.

Ese IPA sin firma sirve para verificar que el proyecto compila, pero **no se puede instalar directamente en un iPhone sin firmar** con un certificado/perfil válido.

## TestFlight y App Store

Necesitas una cuenta Apple Developer activa. Después:

1. Registra el App ID `com.agrotec.app`.
2. Crea la app Agrotec en App Store Connect.
3. En Xcode, selecciona tu equipo y **Product → Archive**.
4. En Organizer, pulsa **Distribute App → App Store Connect → Upload**.
5. Añade probadores en TestFlight y, cuando esté validada, envía a revisión.

Apple cobra la membresía anual de Apple Developer; no se ha pagado ningún servicio al preparar este proyecto.
