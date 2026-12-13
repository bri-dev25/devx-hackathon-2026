# Preparación local de la cuota en Preprod

La rama `codex/andiamo-preprod-payment` añade una revisión local para
`ROJAS1798-4B`. La pantalla de posición usa los métodos de `ProtocolSDK`
existentes. El preparador Node usa Demeter con la credencial del `.env`
local, verifica la revisión y los UTxOs con Preprod, y llama a
`buildPayInstallment` con el blueprint compilado. La respuesta contiene el
CBOR sin firmar y los importes de la revisión. El modo local deja la firma
deshabilitada y el servidor solo expone la preparación.

Desde la raíz del checkout, con Node 22 o posterior y Aiken disponibles:

```sh
just -f on-chain/Justfile build
npm --prefix off-chain run build
node --env-file=.env off-chain/scripts/serve-preprod-payment.mjs
```

En otro proceso, iniciar `VITE_PREPROD_PAYMENT_PREVIEW=1 npm --prefix frontend run dev -- --strictPort`.
El navegador usa el proxy local de Vite en el puerto 5173. El preparador
escucha en loopback en el puerto 4318 y usa únicamente el acceso a Demeter.

## Verificación del 13 de diciembre de 2026

- El blueprint local deriva la misma dirección publicada en la activación.
- El UTxO vigente es
  `2c286a5b3a255df9af35a9de35a5b32271bf99af9e312c2b6201acea125ceada#0`.
  La cuota 13 mueve 3 tADA y reduce el saldo de 56 a 53 tADA.
- La dirección publicada del titular concentra 5.999,831463 tADA en una
  sola salida. El recorrido desde el proxy de Vite hasta Preprod devolvió
  `INSUFFICIENT_COLLATERAL`. Una prueba real necesita dos UTxOs disponibles,
  con uno configurado en la billetera como colateral de al menos 5 tADA.
- Pasaron 28 tests de Aiken, 20 off-chain y 68 de frontend. El test del
  gift card en devnet quedó omitido en la ejecución de Vitest.
- Después del build, `node --test off-chain/scripts/preprod-payment.test.mjs`
  verifica el pago al emisor, el datum sucesor y los rechazos con entradas
  y evaluación simuladas. La posición de Preprod sigue en la revisión
  original.
- El dato de demostración tiene 18 cuotas de 3 tADA y 56 tADA de deuda.
  Con esos importes, el validador desplegado dejaría 2 tADA pendientes al
  agotar el calendario. La liquidación total queda pendiente de coordinar
  con Bri antes de escoger cómo corregir los datos de la demo.
