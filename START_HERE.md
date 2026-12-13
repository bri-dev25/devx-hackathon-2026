# Handoff ChatGPT → Codex

Para retomar la implementación del Protocol SDK, empezá por el
[registro de progreso](docs/PROTOCOL_SDK_HANDOFF.md). Ahí están los commits,
las pruebas ejecutadas y el siguiente paso reproducible.

Paquete consolidado al 11/12/2026. La documentación y los tipos están incorporados al repositorio. El `AGENTS.md` original del scaffold se conserva y se amplía con las instrucciones del producto. Este paquete no contiene una aplicación ni un repo inicializado; no sustituir el scaffold de cardano-init ni cambiar su primer commit. Si ya existen carpetas con esos nombres, integrar cambios manualmente o con Codex. Los tipos v2.1 deben revisarse con Bri antes de congelarse.

## Instrucción para iniciar en Codex

Lee AGENTS.md y todos los documentos de docs/, además de sdk/types.ts y sdk/protocol.ts. Recogen el contexto vigente del proyecto definido en ChatGPT, no las propuestas que descartamos. Inspecciona el repositorio real y el scaffold de cardano-init, las herramientas y versiones. Contrasta las decisiones y pendientes con el código; no inventes una nueva arquitectura ni modifiques unilateralmente el contrato frontend. Soy ingeniero de software, pero nuevo en Cardano: explícame brevemente el porqué de las decisiones técnicas relevantes. Prioriza un flujo vertical real de activación, pago y cesión, con pruebas de seguridad y entrega Preprod. Empieza por reportar estructura, estado del build/test y bloqueos; propón cómo reutilizar ContractsLibrary de forma efectiva. No asumas que hemos implementado o validado algo que solo aparece en la documentación.

## Instrucción para Bri
Usar docs/BRI_PROMPT.md, docs/frontend-integration-contract.md y los dos archivos TS compartidos. Revisar juntos el salto de v2.0 a v2.1.

## Qué se comprobó al generar el paquete
El contrato TypeScript pasa `tsc --noEmit --strict --target ES2022 --module ESNext --lib ES2022,DOM sdk/types.ts sdk/protocol.ts`. Se verificaron las reglas oficiales y documentación CIP-30. Al generar el paquete todavía no se había inspeccionado el repositorio real; al incorporarlo se comprobó su estructura, pero no se ejecutaron contratos ni transacciones, y no se comprobó el uso de ContractsLibrary ni la compatibilidad real de wallets. Las decisiones propuestas y pendientes se identifican en DECISIONS.md.
