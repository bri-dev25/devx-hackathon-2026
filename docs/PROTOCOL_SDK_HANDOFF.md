# Continuación del Protocol SDK

Última actualización: 13 de diciembre de 2026, hora de Buenos Aires.

## Objetivo y límites

Completar y verificar el flujo no custodial de Cedo mi pozo sobre el contrato
v2.1 de `sdk/types.ts` y `sdk/protocol.ts`. El flujo objetivo es activación con
dos firmas, pago de cuota, cesión con tres firmas y pago por el nuevo titular.
El frontend y el adaptador CIP-30 pertenecen a Bri. Coordinar cualquier cambio
en esas superficies. Consultar `AGENTS.md`, `START_HERE.md`,
`docs/frontend-integration-contract.md` y `spec/position.md`.

Trabajar en `codex/backend-vertical-slice`. Usar únicamente el perfil personal
de GitHub del usuario si se necesita acceso remoto. Los commits locales están
autorizados. El usuario no autorizó push, despliegue en Preprod ni uso de
fondos reales. No imprimir ni copiar credenciales de `.env`, archivos de
wallet ni historial local. El lockfile off-chain tenía un diff de entradas
opcionales generado durante la instalación y se dejó fuera de los commits.
El directorio local `.history/` queda ignorado para evitar publicar
revisiones del editor que pudieran contener configuración privada.

## Código disponible

| Commit local | Alcance |
| --- | --- |
| `a307581` | Validadores Aiken, builders MeshJS y Settings de ContractsLibrary. |
| `0083a5c` | Backend TypeScript y repositorio JSON atómico de un solo proceso. |
| `d0f66b3`, `e75c793` | Autenticación CIP-30, documentos privados, ofertas y compromisos SHA-256. |
| `7a7bb60` | Snapshots de pagador, sesiones de cuerpo inmutable y combinación de witnesses con MeshJS. |
| `3f47646`, `72639a5` | Activación, cuotas, cesiones, reconciliación, API, cliente HTTP, escenario Yaci y validación estricta de clave de pago. |

ContractsLibrary ya participa mediante el UTxO autenticado de Settings.
Transacciones y witnesses usan MeshJS. El cliente navegador
`sdk/httpProtocolSdk.ts` implementa el contrato. La inyección del cliente real
en el frontend queda pendiente de coordinación con Bri.

## Evidencia y pendientes

- Con el toolchain local de Node 22 compilaron backend y off-chain.
  El cliente HTTP pasó `tsc --noEmit` en modo Bundler con las libs de navegador.
  Pasaron 43 pruebas del backend y 15 off-chain. Las pruebas con cadena real
  quedaron omitidas en esa corrida.
- El escenario `backend/src/http/protocol.integration.test.ts` levanta la API
  real, genera tres wallets descartables, usa Settings y el faucet de Yaci,
  prueba un acceso denegado al documento, prepara y firma la activación,
  paga una cuota, rechaza una revisión antigua, transfiere con tres firmas
  y paga la última cuota con el nuevo titular. Usa tADA para el escenario
  local. Pasó completo en Yaci el 13 de diciembre a las 01:32, hora
  de Buenos Aires.
- Yaci requiere acceso a puertos locales y a su directorio de runtime fuera
  del workspace. El último intento con ese permiso llegó al arranque de Yano
  y falló al escribir su PID con `ENOSPC`. Después el usuario liberó espacio.
  Con el espacio recuperado, Yaci arrancó y pasó la prueba de humo del
  indexador y blueprint. La suite se detuvo después en `npm install` de
  off-chain con `Invalid Version` en Arborist. Los paquetes instalados ya
  compilan. Reintentar con el modo de dependencias preinstaladas.
- También pasaron las 24 pruebas del validador Aiken y las 20 del frontend.
- El reintento con dependencias preinstaladas completó las **16 pruebas
  off-chain**, incluida Settings en Yaci. En el escenario HTTP funcionaron
  la creación de tres wallets, la autenticación, la privacidad de documentos
  y la creación de oferta. Falló la preparación de la activación en la
  comprobación del snapshot del pagador. MeshJS puede devolver `null` como
  hash de script ausente desde el indexador y `undefined` desde CBOR. Se
  normalizaron esos valores; queda verificarlo con otra corrida.
- La corrida siguiente, con `1b4e248`, superó la preparación de la
  activación y la colección de firmas. El último witness devolvió
  `UNAVAILABLE` con resultado de envío desconocido y el test abortó en
  `protocol.integration.test.ts:92`. Aún no se comprobó si la transacción
  llegó a cadena. El próximo paso es consultar el hash de la sesión en Yaci
  tras esa respuesta y capturar un diagnóstico sanitizado de la llamada
  `submitTx` para distinguir un rechazo del ledger de una respuesta
  inesperada o perdida. Conservar el cuerpo, sin reintentar a ciegas.
- La consulta por hash no encontró esa activación. Yaci devolvió HTTP 400 con
  `TimeTranslationPastHorizon`. La ventana de 20 minutos excedía el horizonte
  de Plutus del devnet. Ahora el backend usa 90 segundos desde el último
  bloque indexado en Yaci y conserva 20 minutos para Preprod. Pasaron ambos
  builds y las dos pruebas de la ventana. La prueba HTTP vuelve a consultar
  por hash cuando el backend declara resultado de envío desconocido.
- Con ese cambio Yaci confirmó la activación en cadena. La prueba encontró
  la salida exacta por hash, índice, token y datum. MeshJS no devolvió el
  hash del bloque para ese Yaci Store. El reconciliador ya admite el slot
  indexado y el reloj explícito del devnet como alternativa después de
  verificar la salida. Pasaron ambos builds y dos pruebas que cubren fecha
  por bloque y por slot. En la siguiente prueba HTTP, la activación quedó
  reconciliada y el primer pago falló al verificar el snapshot del titular.
- La investigación aisló una lectura de un UTxO consumido tras la activación.
  El envío del backend ahora invalida la caché compartida de MeshJS. La
  prueba de tres wallets espera a que se indexe el cambio del pagador y
  refresca los UTxOs del wallet de prueba tras cada confirmación.
  `protocol.integration.test.ts` pasó completo en Yaci (18 s). Se verificaron
  activación, primera cuota, rechazo de revisión anterior, cesión con tres
  firmas y última cuota por el nuevo titular. El flujo quedó en `PAID_OFF`.
- El usuario puso `DEMETER_API_KEY` en el `.env` ignorado por Git. Una consulta
  de solo lectura al endpoint documentado de Demeter Preprod con el header
  `project_id` devolvió **HTTP 401**, con `INDEXER_URL` vacío. La clave aún no
  está validada. Pedir al usuario que compruebe que copió la API key del puerto
  **Blockfrost Preprod** activo, sin pedirle que la pegue en el chat. El repo
  todavía construye la URL antigua en backend y off-chain. Revisar el
  constructor MeshJS 2.0.1 y usar la autenticación documentada de Demeter.
- Para el ejercicio público todavía hacen falta un Settings de Preprod, el
  identificador de tUSD y wallets de prueba con tADA y colateral. Ninguno de
  esos pasos bloquea Yaci. No confundir un ID local con un despliegue de Preprod.

## Orden de continuación

1. Confirmar espacio, rama y estado del repo. Desde la raíz, usar el toolchain
   local y volver a compilar los paquetes antes del E2E.

   ```sh
   export PATH="$PWD/.tooling/bin:$PWD/.tooling/node_modules/.bin:$PATH"
   npm --prefix off-chain run build
   npm --prefix backend run build
   CARDANO_INIT_REQUIRE_DEVNET=1 CARDANO_INIT_TEST_PREINSTALLED=1 just test-integration
   ```

2. Si hay cambios, repetir el E2E y guardar los resultados en este documento.
   El escenario central está verificado en Yaci con los cambios de este
   checkpoint.
3. Antes de exponer el backend fuera de localhost, completar la recuperación
   de sesiones vencidas y de envíos inciertos. Un timeout de envío no prueba
   un rechazo. Consultar por hash y verificar el estado de la cadena antes de
   reabrir una operación. La reconciliación actual depende de observar la
   salida esperada en el indexador. Faltan pruebas de reinicio y de gasto
   externo de la posición en la suite de integración.
4. Validar por separado la conectividad de Preprod. Coordinación con Bri,
   publicación de commits y despliegues son decisiones separadas.

Actualizar este archivo al terminar cada bloque con el SHA, la prueba que
realmente pasó y el siguiente paso. El plan original queda en
`docs/superpowers/plans/2026-12-12-protocol-sdk.md`. Los archivos locales en
`.superpowers/` pueden aportar contexto, pero este documento debe bastar para
retomar el trabajo desde el checkout.
