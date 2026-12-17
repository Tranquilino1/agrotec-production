# Agrotec — Paquete Google Play

## Qué es el AAB
El **AAB (Android App Bundle)** es el formato que Google Play exige para publicar. No se instala directamente en el móvil: Play lo convierte en APKs optimizados para cada dispositivo (idioma, pantalla, procesador), así la descarga pesa menos.

## Qué significa «firmada»
La app va **firmada digitalmente** con la clave privada de AiDA. Esa firma prueba que la app es auténtica y que nadie la ha modificado. Google Play exige siempre la misma clave para actualizar: hay que guardar el keystore y su contraseña en un lugar seguro, nunca en el repositorio.

## Contenido del paquete
- `Agrotec_3.1-final.aab` — AAB firmado para subir a Play Console (SHA-256 `5e0fbb678260a1957a924c334ebe92bde8a98dddc9d2c474ef95094cb9d97b04`)
- `Agrotec_3.1-final.apk` — APK firmado para instalar/probar directamente (SHA-256 `6fa38788a2a733df74b11001efe90f9985bbedc635c5fd807dff2e1a86ab4589`)
- `imagenes/icono-512.png` — icono 512×512 exigido por Play
- `imagenes/grafico-destacado-1024x500.png` — gráfico destacado 1024×500
- `imagenes/capturas/` — capturas de teléfono
- `docs/` — ficha, privacidad, seguridad de datos, suscripción y checklist

## Pendiente en Play Console
Cuenta desarrollador (25 USD una vez), crear app, subir AAB a prueba cerrada, crear suscripción mensual Play Billing, fijar precio/países, publicar privacidad en HTTPS y completar Data Safety.
