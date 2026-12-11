# Arquitectura técnica

## Límites entre capas
```text
Frontend Bri (React/TS/Vite propuesto) ── WalletAdapter ── wallet CIP-30 (firmas)
        │
        └── ProtocolSDK (cliente TS, Luis) ── backend/API (Luis)
                                                │
                             persistencia privada + constructor/consulta Cardano
                                                │
                                   Preprod: minting policy + validator(es)
```
El SDK de negocio no accede a `window.cardano`. Bri obtiene contexto público y witnesses; backend selecciona inputs, colateral, fees, construye el cuerpo, ensambla witnesses y envía. Ningún servicio tiene claves de usuarios. SDK devuelve estados y permisos derivados. La wallet solicita autorización explícita al usuario; nunca se firma en el backend en su nombre.

## Fuentes de verdad
| Off-chain | On-chain |
|---|---|
| Oferta inmutable antes de activación, PDF/contratos, referencias de inmueble, enlaces privados, identidad de sesión | Token identificador, emisor y titular criptográficos, hash de acuerdo, términos económicos protegidos, estado de abonos y saldo |
| Solicitud de cesión y revisión administrativa, cotizaciones, sesiones de firma, estado de envío | Liquidación de anticipo/cuotas/cesión y firma exigida de cada parte |

Documentos accesibles solo a participantes autorizados. No exponer datos personales en datums. El backend puede indexar estado de cadena, pero no inventar una titularidad o saldo. No presumir que el ledger conoce pagos bancarios o existencia de inmuebles.

## Modelo on-chain conceptual
Un UTxO independiente por posición, con un token identificador único en un script protegido, y un datum que describe: emisor, titular, hash del acuerdo, activo de pago, precio, anticipo, cronograma o compromiso verificable de cuotas, contador/saldo, comisión. Un mismo validador reutilizable para muchas posiciones. `positionId` estable; `revision` representa la salida vigente. La estructura exacta de Aiken, encoding y combinación con ContractsLibrary se validarán con el scaffold. El token no puede escaparse a una dirección normal para eludir reglas; si se usa CIP-113, verificar su implementación y restricciones reales, no asumir que un NFT convencional hereda restricciones.

### Emisión única y vínculo contractual
Oferta inmutable y `agreementHash` que compromete representación canónica versionada de términos, documento (SHA-256) y partes iniciales. Definir encoding reproducible y pruebas antes de usar hashes. No incluir el hash de una transacción futura en el PDF; usar un identificador contractual estable reconocido por las partes. El hash no valida equivalencia semántica ni legitimidad inmobiliaria.

**Diseño propuesto, pendiente de comprobar en código:** fijar por oferta un anchor de emisión único (p. ej. UTxO previamente identificado del emisor, reservado off-chain y consumido al activar), vincularlo al identificador de oferta/activo y a los términos aceptados. Minting policy debe comprobar consumo del anchor, cantidad exacta, firmas requeridas, datum inicial, ubicación protegida y anticipo correcto. Un anchor consumido no permite repetir la activación. Si se usa un input del emisor, el backend selecciona/verifica y conserva su cambio; el comprador sigue siendo pagador de red/colateral. El frontend no selecciona ese input. Si anchor ya no está disponible, no modificar la oferta: generar otra. Alternativa: registro on-chain de ofertas, si fuese imprescindible, pero introduciría una transacción adicional y cambiaría el flujo acordado; no adoptarlo sin consenso. Unicidad por anchor/compromiso autorizado no impide que un emisor malicioso cree otro acuerdo con otro anchor sobre el mismo inmueble; no confundir estas garantías. El backend debe mantener unicidad de activación de cada oferta y recuperar resultados inciertos. No afirmar que un one-shot NFT por sí solo garantiza que una oferta arbitraria no se remita de nuevo con otro anchor.

### Validadores e invariantes
- Activación: mint único, firmas emisor/comprador, anticipo exacto al emisor en activo permitido, datum inicial consistente, token en output protegido y condiciones económicas vinculadas. No emitir una posición libremente transferible.
- Pago: consume estado vigente y crea exactamente un sucesor con el mismo token; titular autoriza, pago íntegro de la siguiente cuota al emisor en activo correcto; solo campos permitidos cambian; contador avanza uno, deuda disminuye exactamente ese importe; no pago doble, saldo negativo ni alteración de calendario. PAID_OFF al agotar cuotas, sin transferencia de propiedad legal. Evitar salidas falsas, doble satisfacción de un output en operaciones batched; para MVP una posición por tx, si necesario imponer esa restricción en script.
- Cesión: consume estado vigente, exige firmas de cedente, cesionario y emisor; nuevo titular distinto de las otras partes; preserva identificador, emisor, hash, activo, cronograma, contador y deuda; solo cambia titular; precio y distribución acordados en cuerpo firmado y reglas del validador. Comisión floor(precio*bps/10000). Vendedor recibe neto y emisor comisión en activo correcto. Verificar conservación y ubicación del token. No confiar en aprobación administrativa del backend como sustituto de firma.
- El ledger impide doble gasto de un mismo UTxO, pero no reemplaza checks de negocio, autenticidad del token ni validación de outputs. Probar adversarialmente.

## Autenticación y sesiones de firma
CIP-30 `signData` para challenge de un solo uso, dominio/red/expiración ligados al contexto; verificar COSE, bytes, firma y payment key hash, no dirección declarada. El backend usa payment key hash como identidad y verifica participación por contrato; roles globales inexistentes. CIP-30 networkId 0 solo identifica testnet: validar contra Preprod con proveedor. Restricción MVP: wallets de prueba con clave de pago compatible y una clave de pago por actor/input seleccionado; comprobar antes de prometer compatibilidad universal.

Quien paga aporta contexto público, fees y colateral cuando se requiera. Backend genera sesión con cuerpo inmutable, resumen y costes; los otros firmantes recuperan la misma sesión y `signTx(..., true)` devuelve witnesses, no una transacción completa. Backend verifica y conserva witness set de scripts, firmas requeridas y testigos de todos los inputs. No ensamblar cuerpos distintos; cambios requieren sesión nueva. Las firmas de la misma sesión no se reutilizan en otra.

## Concurrencia y recuperación
- Oferta inmutable. Posición/revisión = UTxO vigente. Las solicitudes de cesión congelan revisión, cotización y partes. Backend compara revisión recibida con estado actual; el frontend solo la reenvía.
- No lock global para seguridad económica: si se confirma un pago que cambia UTxO, la cesión anterior queda STALE. Invalidar sesión obsoleta, volver a solicitar aceptaciones/firmas con estado nuevo. Dos tx sobre mismo input no se confirman ambas. Evitar construir duplicados por UX/idempotencia.
- IDs separados: positionId estable, transactionSessionId del backend, txHash de Cardano. El SDK recupera sesiones incluso al recargar. Estado SUBMISSION_UNKNOWN exige reconciliar por txHash (calculable antes de enviar); no emitir otra transacción a ciegas. Confirmar la operación propia antes de inferir STALE a partir de inputs consumidos. Expirar por intervalo real y verificación de cadena. No revocar por DB una tx válida firmada que pudo ser enviada por otro; no reabrir oferta si su activación anterior aún puede confirmarse.
- Política de confirmación y reorgs: definir cuándo se considera confirmada una transacción, reconciliar con el estado de cadena y documentar límite del demo. No considerar SUBMITTED éxito.

## Decisiones de herramientas pendientes
Inspeccionar versiones de cardano-init y ContractsLibrary; reutilización sustantiva obligatoria. Evaluar Event-triggered Assets/CIP-113 y su encaje con estado de posición; alternativa de validador propio compuesto con un componente real de library. No declarar compatibilidad hasta ejecutar. Stack sugerido: Aiken para validadores, Node/TS para backend/SDK, MeshJS o builder del scaffold, proveedor Preprod configurable, SQLite o persistencia simple. No fijar stack backend sin inspección. No introducir Supabase u otro servicio externo si no aporta al MVP. Rutas API y esquema de base de datos son internos; no alterar contrato TS. Proteger credenciales proveedor en backend y `.env.example` sin secretos.

## Referencias técnicas
- https://github.com/input-output-hk/cardano-init
- https://github.com/input-output-hk/contracts-library
- https://cips.cardano.org/cip/CIP-0030
- https://cips.cardano.org/cip/CIP-0008
- https://cips.cardano.org/cip/CIP-0113 (propuesta; validar implementación concreta)
- https://aiken-lang.org/
- https://developers.cardano.org/
