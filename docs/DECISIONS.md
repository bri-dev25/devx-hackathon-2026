# Registro de decisiones vigentes — 11 diciembre 2026

Este documento sustituye propuestas antiguas de la conversación. «Acordado» refleja decisiones expresas o aclaraciones del usuario; «propuesto MVP» es una implementación de trabajo razonable pero aún revisable. No confundir con código ejecutado.

| ID | Estado | Decisión |
|---|---|---|
| D01 | Acordado | Tokenizar posición contractual (derechos y obligaciones), no propiedad directa ni fraccionamiento del inmueble. |
| D02 | Acordado | Sin marketplace, gestión inmobiliaria ni inventario; participantes se encuentran fuera de la app. |
| D03 | Acordado | Oferta y solicitud de cesión off-chain; activación, pago y liquidación/transferencia on-chain. |
| D04 | Acordado | Roles relativos a contrato: cualquier wallet puede emitir; comprador/titular determinados por estado; no allowlist global. |
| D05 | Acordado | Bri controla diseño y frontend, wallet y firma local; Luis contratos, backend, SDK negocio, construcción y envío de tx. |
| D06 | Acordado | Backend valida revisiones; frontend reenvía revisión opaca. Estado obsoleto invalida operación; no reutilizar firmas. |
| D07 | Propuesto MVP | Oferta inmutable; si cambia se cancela cuando sea seguro y se crea otra. UTxO vigente como revisión de posición. |
| D08 | Propuesto MVP | Token identificador protegido por script; escoger composición concreta con ContractsLibrary tras inspección. |
| D09 | Propuesto MVP | Pagos manuales de la siguiente cuota completa; cuotas fijas, sin CAC ni multas automáticas, tUSD de prueba con 6 decimales. |
| D10 | Propuesto MVP | Comisión contractual bps descontada del cedente, redondeo hacia abajo; demo sin cobro de plataforma. Modelo de ingresos futuro por éxito, no validado. |
| D11 | Propuesto MVP | Activación con firmas de emisor y comprador, pago con titular, cesión con tres firmas; financiador paga red y aporta colateral. |
| D12 | Propuesto MVP | Sesiones de backend recuperables; `pendingTransactionSessionId` en posición para pago pendiente. No bloqueo global para seguridad; reconciliación antes de reintento. |
| D13 | Propuesto MVP | React + TypeScript + Vite, SDK TypeScript; Bri implementa ambos mocks y adaptador real, Luis es dueño de interfaces y SDK real. Reconfirmar asignación de mocks si necesario. |
| D14 | Acordado | No pretender verificar legitimidad del inmueble o efectos legales mediante hash/firma wallet. Vinculación jurídica mediante instrumento externo válido. |
| D15 | Propuesto MVP | Tipos TS compartidos y MD v2.1; cambios coordinados, no versiones divergentes. |

## Pendientes que debe resolver Luis en Codex
- Confirmar primer commit, repo público, registro y uso efectivo de ContractsLibrary. Ver requisitos oficiales.
- Composición concreta de validadores/minting policy (CIP-113 o alternativa), encoding canónico, unicidad de activación/anchor y pruebas adversariales. El anchor fijo de emisor es una propuesta, no un requisito ya probado; evitar cambios en FE salvo necesidad comprobada.
- Wallets reales, semántica CIP-30 de partial witnesses, gestión de una o varias claves, selección de inputs y colateral, provider Preprod y activo de prueba.
- Stack y persistencia backend, mecanismo de autenticación/sesión, política de confirmación y recuperación de fallos de envío. No hace falta infraestructura de producción.
- Congelar contrato v2.1 entre ambos antes de modificar interfaces. Verificar con Bri si ya tiene código basado en v2.0.
- Validez jurídica, adopción y precios de negocio: no validados; no presentar como hecho.

## Alternativas descartadas o pospuestas
Marketplace, catálogo, gestión de proyectos, roles globales, allowlist de desarrolladoras, SDK monolítico que gestiona wallet, débito automático, bloqueos globales de posición como garantía de seguridad, IA arbitral, automatización KYC, infraestructura de producción. La finalidad PAID_OFF no equivale a escrituración. No rescatar estas alternativas salvo que Luis cambie el alcance explícitamente.
