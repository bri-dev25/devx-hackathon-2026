# Producto: posiciones contractuales inmobiliarias transferibles

## Problema y propuesta
En compras de departamentos en pozo en CABA, un comprador que no puede continuar pagando puede tener dificultades para recuperar lo abonado o encontrar un sustituto. Las cesiones de posiciones contractuales ya existen. Queremos reducir la fricción de su formalización y liquidación, no crear un mercado de inmuebles. Una posición comprende derechos económicos y obligaciones pendientes. Su token no es un título de propiedad ni un bono; es un identificador de la posición protegida por el protocolo.

La desarrolladora conserva el control de la autorización de la cesión. El titular encuentra al cesionario fuera de la app y ambos acuerdan un precio. Cardano permite preservar el saldo contractual y ejecutar conjuntamente el cambio de titular y la liquidación de activos on-chain. No garantiza que haya compradores, que se paguen cuotas futuras, que se termine la obra o que la cesión sea legalmente eficaz.

## Actores contextuales
- Emisor/desarrolladora: cualquier wallet que crea una oferta y autoriza su activación; queda fija para esa posición.
- Comprador inicial: wallet designada que acepta y financia la activación.
- Titular: quien controla actualmente la posición. Puede pagar y solicitar la cesión.
- Cedente: titular que transmite la posición.
- Cesionario: quien acepta adquirirla; pasa a titular al confirmar. Una wallet puede desempeñar distintos roles en distintos contratos. No hay allowlist global de desarrolladoras ni verificación de identidad empresarial.

## Alcance MVP
1. La desarrolladora crea una oferta privada e inmutable con referencia inmobiliaria, documento, activo, precio, anticipo, cuotas fijas y comisión de cesión. Comparte el enlace con el comprador designado. Crear oferta no mueve dinero ni emite token.
2. El comprador revisa la oferta y ambos firman la misma transacción de activación. Se paga el anticipo y se crea una posición única protegida por script.
3. Titular consulta sus posiciones, estado, contrato y cronograma. Paga la siguiente cuota completa firmando desde su wallet; el saldo y el pago se actualizan atómicamente. Se permite pagar adelantado o tarde sin penalización automática.
4. Titular crea una solicitud privada para una wallet y precio acordados; el nuevo comprador acepta; desarrolladora revisa y aprueba fuera de la cadena. La autorización final se materializa en su firma de la transacción.
5. Las tres partes firman el mismo cuerpo. Se liquida el precio de cesión, se paga la comisión pactada a la desarrolladora y cambia el titular sin alterar las obligaciones. El nuevo titular continúa pagando.
6. Saldo cero se muestra como PAID_OFF. Escritura, entrega física y cierre jurídico no forman parte del demo.

## Ocho capacidades de pantalla
| # | Pantalla | Acción esencial |
|---|---|---|
| 1 | Conexión wallet | Conectar, autenticar y cambiar cuenta |
| 2 | Crear oferta contractual | Introducir términos, cargar documento, compartir enlace, recuperar ofertas |
| 3 | Revisión y aceptación | Consultar términos y documento; preparar/firmar activación |
| 4 | Mis posiciones | Consultar posiciones del titular |
| 5 | Detalle de posición | Consultar historial, deuda, pagar próxima cuota, iniciar cesión |
| 6 | Solicitud de cesión | Identificar cesionario, introducir precio, compartir enlace |
| 7 | Solicitudes de cesión | Consultar solicitudes relevantes y aprobar/rechazar si corresponde |
| 8 | Detalle y ejecución | Aceptar, aprobar, preparar, firmar y consultar liquidación |

Son capacidades, no un diseño obligatorio. Bri decide pantallas, modales, layout y navegación. No se añade dashboard empresarial ni catálogo. El contrato exacto vive en `frontend-integration-contract.md`.

## Economía de ejemplo
Activo ficticio tUSD de testnet, 6 decimales; no es dinero real. Precio 100.000, anticipo 20.000, 40 cuotas de 2.000. Después de 10 cuotas: 40.000 pagados, 60.000 pendientes. Cesión por 35.000: a 1% de comisión, 350 a desarrolladora, 34.650 a cedente. Cesionario paga 35.000 más fees de red, asume 60.000; su siguiente cuota deja 58.000 pendientes. El precio de cesión no se imputa a la deuda. Comisión se descuenta del cedente; no hay comisión de plataforma implementada en MVP.

## Negocio (hipótesis, no validación)
Clientes: desarrolladoras dependientes de cobros para sostener la obra; titulares que quieren salir y nuevos compradores que encuentran posiciones por sus propios medios. Incentivo de la desarrolladora: continuidad de cobros, reducción de trámites y posible comisión por cesión. Objeciones: competencia con inventario propio, interés en rescindir, solvencia, controles y regulación. No obligar a renunciar al veto. Hipótesis de monetización: comisión de plataforma por cesión exitosa, sin coste fijo inicial para la desarrolladora; separar esta hipótesis de la comisión contractual que sí demuestra el MVP. Validar con entrevistas: frecuencia de cesiones, preferencias ante mora, costes, plazos, disposición a pagar. No inventar métricas ni clientes.

## Límites legales y comerciales
El Código Civil y Comercial argentino contempla cesión de posición contractual con consentimiento de otras partes (arts. 1636–1640). El instrumento jurídico, identificación de partes, consentimiento y efectos liberatorios deben revisarse con asesoría profesional. Un hash solo permite verificar integridad de bytes; una firma de wallet no es automáticamente firma digital reconocida en Argentina. El documento legal debe vincular la posición o identificador con las obligaciones y el mecanismo de cesión. No prometer que el token acredita propiedad registral o unicidad de venta de un inmueble. Ver texto oficial: https://www.argentina.gob.ar/normativa/nacional/ley-26994-235975/actualizacion (referencia jurídica para revisión, no dictamen).

## Fuera del MVP
Marketplace, búsqueda o negociación de compradores, proyectos/inventarios, KYC/solvencia automatizados, banca/fiat, débito automático, CAC/indexación, mora con penalidades complejas, resolución de disputas, IA arbitral, escrituración, mainnet y custodia de fondos/claves. No afirmar que la transferencia digital produce por sí sola una cesión jurídica.
