# SDK HTTP sobre el validador de Andiamo

El backend reutiliza la autenticación CIP-30, las ofertas, el registro
de documentos, las sesiones de firma y la reconciliación. Los
constructores usan el blueprint de `main` y el datum desplegado.
El SDK HTTP implementa la interfaz compartida existente, incluida la
lista de posiciones emitidas. El modo HTTP se activa localmente y
las pantallas existentes sirven como cliente.

## Prueba local

Con Node 22 o superior y las herramientas del scaffold, construir
primero el blueprint, la biblioteca off-chain y el backend. Configurar
`DEMETER_API_KEY` en el `.env` de la raíz y `CARDANO_NETWORK=preprod`.
Para tADA de prueba, usar `PAYMENT_ASSET_ID=lovelace` y elegir un
directorio local de datos ignorado por Git.

```sh
just -f on-chain/Justfile build
npm --prefix off-chain ci
npm --prefix off-chain run build
npm --prefix backend ci
npm --prefix backend run build
PAYMENT_ASSET_ID=lovelace node backend/dist/main.js
```

En otro proceso, instalar las dependencias del frontend y arrancar
`VITE_PROTOCOL_BACKEND=1 npm --prefix frontend run dev -- --strictPort`.
Abrir `http://localhost:5173/`. Vite conecta la API por el puerto 8787 y
el servidor valida el origen `http://localhost:5173` de forma
predeterminada. Usar Lace en Cardano Preprod.

El backend conserva las posiciones creadas a través de sus sesiones en
su registro local. Para recorrer las pantallas desde una base vacía,
crear y activar una oferta nueva. Las posiciones creadas con los
scripts anteriores no se incorporan automáticamente a esta base.
Para probar los tres firmantes de cesión, usar cuentas distintas para
emisor, titular y comprador.

El modo HTTP se compila de forma habitual y mantiene la implementación
de lectura pública para producción. La ruta local de inspección de la
primera posición de Bri sigue disponible con su opción independiente.

## Verificación

`npm --prefix backend test` ejecuta las suites de autenticación,
documentos, ofertas, sesiones de firma y reconciliación. `just test-integration`
usa Yaci para la prueba HTTP de activación, primer pago, revisión
obsoleta, cesión y liquidación por el comprador.

En la verificación del 13 de diciembre de 2026, el recorrido HTTP
dirigido pasó en Yaci con tres billeteras. También pasaron el build
off-chain y del backend, 46 pruebas unitarias del backend y 68 del
frontend. Contra la API local configurada con Demeter Preprod se
verificaron la autenticación CIP-30, la carga de un documento, la
creación de una oferta de prueba y la consulta de posiciones emitidas.
