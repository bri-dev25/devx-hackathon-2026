# Requisitos externos — Cardano DevX Hackathon 2026

Verificados el 11/12/2026 en fuentes oficiales:
- https://alwaystrue.io/terms-hackathon (reglas actualizadas el 8/12/2026; prevalecen).
- https://alwaystrue.io/hackathon/kickoff#1 (19 slides, accesibles en la misma presentación).
- https://alwaystrue.io/hackathon (formularios).

## Fechas (UTC y Argentina UTC−3)
| Hito | UTC | Argentina |
|---|---|---|
| Inicio | 10 dic 12:00 | 10 dic 09:00 |
| Cierre formulario kickoff | 10 dic 23:59 | 10 dic 20:59 |
| Entrega código | 13 dic 18:00 | 13 dic 15:00 |
| Pitch PDF, equipos no convocados a presentación | 15 dic 18:00 | 15 dic 15:00 |

El plazo de kickoff ya pasó al redactar esta documentación; confirmar que se presentó, no presumirlo. Reglas y slides describen fase comercial posterior; si se opta por terminar al cierre de código, incluir pitch en commit final. Consultar organizadores ante dudas. Solo se juzga el SHA declarado; el pitch PDF tiene la excepción de actualización posterior prevista en las reglas.

## Checklist obligatorio
- Proyecto nuevo iniciado durante período; repo público GitHub creado después del inicio y público desde creación; participantes registrados individualmente.
- Formulario kickoff con equipo, integrantes y emails, URL repo; formulario final con URL repo, SHA y frontend alojado opcional.
- Primer commit generado con cardano-init y uso efectivo de ContractsLibrary.
- `just build` y `just test` correctos, incluidos E2E devnet y pruebas propias de validadores.
- Validadores desplegados en Preprod; direcciones scripts y policy IDs en README.
- README con miembros y descripción; frontend contra Preprod iniciado con un único comando documentado; `.env.example` y clave de proveedor Preprod externa configurable.
- Pitch que muestre potencial de rentabilidad; seguir indicaciones de presentación o PDF.

## Enfoque del pitch
Se evalúa ejecución técnica, innovación, completitud, seguridad y uso de herramientas. La presentación destaca oportunidades RWA/tokenización y rentabilidad: usuario que paga, modelo de ingresos y oportunidad de mercado. Enfatizar cesión de derechos y obligaciones, liquidación atómica, control del emisor y verificabilidad; no confundir transferibilidad con liquidez garantizada. No afirmar auditoría, clientes ni validación comercial inexistentes.

Este documento es un recordatorio, no acredita cumplimiento del repo ni reemplaza las reglas oficiales completas. Verificar también elegibilidad y condiciones de premios en el texto oficial.
