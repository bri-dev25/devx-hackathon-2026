# Plan de ejecución del hackathon

Prioridad: una demo real y segura, con el menor número de operaciones necesarias. El plazo limita el alcance; no usar mocks como entrega definitiva.

## 0. Preparación (Luis + Bri)
- [ ] Inspeccionar scaffold y README, verificar repositorio/primer commit/registro conforme a reglas.
- [ ] Ejecutar baseline `just build` y `just test`, anotar fallos.
- [ ] Incorporar documentos y tipos al repo sin alterar el primer commit. Ajustar paths a scaffold solo coordinadamente.
- [ ] Acordar contrato v2.1 con Bri; compilar tipos compartidos y conectar mocks. Determinar wallet y proveedor de prueba.
- [ ] Probar de inmediato con wallets reales una firma parcial y envío básico en Preprod, con fondos ficticios. No asumir que todos los adaptadores funcionan igual.

## 1. Vertical slice de activación (Luis)
- [ ] Elegir componente efectivo de ContractsLibrary y validar diseño de token protegido y emisión única.
- [ ] Definir datum, encoding y hashes; escribir minting policy/validator y tests.
- [ ] Backend: autenticación challenge, persistencia mínima, documentos, ofertas inmutables; preparar activación, recuperar sesión, verificar witnesses, ensamblar, submit y confirmar.
- [ ] Consultar posición desde cadena y comprobar saldo inicial y unicidad. No permitir que el PDF o términos cambien tras aceptación.

## 2. Pago (Luis)
- [ ] Validador y builder de siguiente cuota, consulta de cronograma/historial y cotización con revisión. Confirmar antes de actualizar UI.
- [ ] Recuperación de sesiones, idempotencia y errores; doble gasto y cambio de UTxO probado.

## 3. Cesión (Luis)
- [ ] Crear solicitud privada congelando cotización/revisión, aceptar y aprobar off-chain; validar permisos contextuales.
- [ ] Builder con tres firmas y liquidación: neto, comisión, nuevo titular, estado conservado. Invalidar stale, reconstruir solo con nuevo estado y firmas.
- [ ] Demostrar siguiente pago por nuevo titular y rechazo de cesión no autorizada.

## Trabajo paralelo de Bri
- [ ] Diseño libre de las ocho capacidades, fixtures coherentes, `MockProtocolSDK`, `MockWalletAdapter` y selector demo aislado.
- [ ] Adaptador CIP-30 real, conexión, signData y signTx parcial. Mostrar términos, costes, rechazo, cambios de cuenta, estados pendientes y recuperación.
- [ ] Integrar SDK real (no modificar interfaces unilateralmente), comprobar los tres actores y enlaces privados. No construir tx ni custodiar claves.

## Pruebas mínimas on-chain
| Caso | Esperado |
|---|---|
| Activación válida y segundo intento mismo compromiso | Éxito primero; segundo rechazado |
| Mint no autorizado, cantidad incorrecta, token fuera de script | Rechazado |
| Anticipo incorrecto o datum manipulado | Rechazado |
| Pago válido | Deuda baja exactamente una cuota |
| Pago sin firma, activo/importe/destinatario erróneo, alteración de términos | Rechazado |
| Pago doble, estado consumido, pago tras saldo cero | Rechazado |
| Cesión válida | Cambio titular y distribución exacta, misma deuda |
| Cesión sin firma de cualquier parte, nuevo titular incorrecto | Rechazado |
| Cesión alterando deuda/cronograma/comisión o liberando token | Rechazado |
| Liquidación incompleta, doble satisfacción de output, sucesor duplicado | Rechazado |
| Dos tx compiten por mismo estado | Solo una puede confirmarse |

## Pruebas de integración
- Flujo con tres wallets: oferta privada, activación por dos firmas, pago, cesión por tres firmas, pago nuevo titular. Confirmar saldo y titular contra red.
- Acceso de tercero a documento/enlace/operación rechazado; cualquier wallet autenticada puede crear su propia oferta.
- Recarga después de firma/envío, red equivocada, falta de fondos/colateral, rechazo wallet, expiración, stale tras pago y envío de resultado desconocido. No repetir un pago automáticamente.
- Probar `just build`, `just test`, E2E devnet y ejecución frontend real en Preprod; guardar comandos/resultados y limitaciones.

## Entrega y demo
- [ ] README con equipo, descripción, scripts/policy IDs reales, configuración y comando único que arranque servicios necesarios; `.env.example` sin claves.
- [ ] Desplegar validadores Preprod y verificar que SDK real funciona allí.
- [ ] Demo: mostrar posición, pago, solicitud, firma de tres partes, distribución y nuevo titular; demostrar un rechazo real. Si el fixture de 10 cuotas se usa solo en mock, decirlo; la demo real puede usar menos cuotas para ahorrar tiempo, sin alterar invariantes.
- [ ] Pitch con problema, por qué Cardano, beneficios/objeciones de desarrolladoras, ingresos potenciales e hipótesis sin inventar validación. Ver `HACKATHON.md`.
- [ ] Entregar SHA final correcto antes de las 15:00 Argentina del 13/12/2026.
