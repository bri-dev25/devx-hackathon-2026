/**
 * Every visible string of the landing, in the two languages the switcher
 * offers. This is the approved copy — do not reword it here.
 *
 * A few values carry inline markup, which is part of the typographic design,
 * so those are rendered as HTML.
 */
export type LandingLang = "es" | "en";

export const BRAND = "Andiamo";

export const LANDING_TEXT = {
es:{
nav1:'La historia',nav2:'Cómo funciona',nav3:'Unidades',nav4:'Preguntas',enter:'Entrar a la app',
pill:'Departamentos en pozo, sin miedo a quedar atrapado',
h1:'Comprá en pozo sin quedar <span class="serif accent">atrapado.</span>',
lead:'Cada cuota que pagás deja un comprobante que no se pierde. Y si un día necesitás vender tu lugar, se hace en un clic, a la vista de todos y sin que nadie pague sin recibir.',
how:'Ver cómo funciona',micro:'No hace falta saber nada de cripto. Entrás, ves tus cuotas en dólares y listo.',
tab1:'Ver una cuota',tab2:'Ver una cesión',unitline:'Unidad 4B · 2 amb · 48 m²',paidq:'Cuota del mes · pagada',receipt:'Comprobante guardado',left:'18 cuotas restantes',deliv:'Entrega jul 2028',
cesTitle:'Cesión de tu unidad',r1:'La desarrolladora dio el ok',r2:'El comprador pagó',r3:'La unidad ya está a su nombre',
same:'Las tres cosas pasan <b>en el mismo segundo.</b> Nadie paga sin recibir.',
chip1:'Cuota 12 de 30 · al día',chip2:'Aprobado por la desarrolladora',
m1:'Cada cuota, con comprobante',m2:'Cesión en un clic',m3:'Nadie paga sin recibir',m4:'Nadie se aprueba a sí mismo',
e1:'// 01 · La historia de siempre',
h2a:'Comprar en pozo es esperar años. <span class="serif accent">Vender tu lugar, un dolor de cabeza.</span>',
today:'Hoy',bTitle:'Tus ahorros quedan trabados 2 o 3 años. Y si la vida cambia, empieza el desgaste.',
b1:'Te paso el comprobante mañana, ¿me transferís hoy?',b2:'¿Y si el desarrollador no firma la cesión?',b3:'Dale, mandame una captura así queda registrado 🙏',
p1:'Recibos en papel y capturas sueltas',p2:'Meses esperando que alguien responda',p3:'Miedo a pagar primero y quedarte sin nada',
aTitle:'Cada cuota queda guardada. Cada venta, cuidada.',
aText:'Cuando querés vender tu unidad antes de la entrega, el proceso es corto y a la vista de todos.',
t1:'La desarrolladora aprueba con un clic',t2:'El nuevo comprador paga',t3:'La unidad cambia de nombre',
tlNote:'Todo en el mismo segundo. O pasa todo, o no pasa nada.',
e2:'// 02 · Cómo funciona',h2b:'Tres pasos. <span class="serif accent">Cero vueltas.</span>',
s1t:'Vos pagás tu cuota',s1d:'Cada pago deja un comprobante guardado. Lo ves cuando quieras, desde donde estés.',
s2t:'La desarrolladora da el ok',s2d:'Si querés vender, ella tiene que aprobar. Nadie puede aprobarse a sí mismo: sin su ok, la operación simplemente no ocurre.',
s3t:'El comprador paga y recibe al instante',s3d:'El pago y el traspaso van juntos. O ocurren las dos cosas, o no ocurre ninguna.',
paidOk:'Pagada · comprobante guardado',pv1:'Tu historial de cuotas queda a mano y no se puede borrar ni cambiar después.',
pv2:'Probá intentar aprobar vos mismo la venta de tu unidad:',trySeller:'Aprobar yo (vendedor)',tryDev:'Aprobar como desarrolladora',
resNo:'🔒 No se puede. Solo la desarrolladora puede aprobar.',resYes:'✓ Aprobado por la desarrolladora. Ya se puede completar la venta.',
sw1:'El comprador paga',sw2:'La unidad pasa a su nombre',pv3:'Las dos cosas se hacen juntas. Nadie se queda esperando.',
e3:'// 03 · Unidades reales',h2c:'Dos edificios de Buenos Aires. <span class="serif accent">Una forma nueva de comprarlos.</span>',
unitsP:'Así se ven tus unidades dentro de la app: precio claro, cuotas claras y la cesión cuando la necesites.',
avail:'Cesión disponible',rooms:'2 amb',rojasD:'Entrega jul 2028',besD:'Entrega 2da mitad 2027',see:'Ver en la app',
e4:'// 04 · Preguntas honestas',h2d:'Lo que te preguntarías antes de confiar.',faqHint:'Si te queda otra duda, entrá a la app y lo ves con tus propios ojos.',
q1:'¿Esto reemplaza la escritura?',a1:'No. Respalda digitalmente tu posición contractual, con documentación legal y el aval de la desarrolladora. Cada movimiento queda a la vista.',
q2:'¿Qué pasa si alguien intenta vender sin permiso de la desarrolladora?',a2:'El sistema lo frena automáticamente. Sin la aprobación de la desarrolladora, la operación no se ejecuta.',
q3:'¿Necesito saber de cripto para usarlo?',a3:'No. Entrás, ves tus cuotas en dólares y firmás con un clic. La tecnología corre por detrás para proteger cada movimiento.',
closeH:'Tu pozo es tu plata. <span class="serif accent">Que sea tuyo de verdad.</span>',
closeP:'Entrá y mirá tus cuotas, tu unidad y cómo se vende sin vueltas ni miedos.',
trust:'Tecnología Cardano · Liquidación atómica verificable · Preparado para dólares digitales',
foot:'Hecho en Buenos Aires',bg:'Cargar fondo local'
},
en:{
nav1:'The story',nav2:'How it works',nav3:'Units',nav4:'Questions',enter:'Enter the app',
pill:'Off-plan apartments, without the fear of getting stuck',
h1:'Buy off-plan without getting <span class="serif accent">trapped.</span>',
lead:'Every installment you pay leaves a receipt that never gets lost. And if one day you need to sell your spot, it takes one click, in plain sight, and nobody pays without receiving.',
how:'See how it works',micro:'No crypto knowledge needed. You sign in, see your installments in dollars, and that is it.',
tab1:'See an installment',tab2:'See a transfer',unitline:'Unit 4B · 2 rooms · 48 m²',paidq:'This month\u2019s installment · paid',receipt:'Receipt saved',left:'18 installments left',deliv:'Delivery Jul 2028',
cesTitle:'Transfer of your unit',r1:'The developer said yes',r2:'The buyer paid',r3:'The unit is now in their name',
same:'All three happen <b>in the same second.</b> Nobody pays without receiving.',
chip1:'Installment 12 of 30 · on track',chip2:'Approved by the developer',
m1:'Every installment, with a receipt',m2:'Transfer in one click',m3:'Nobody pays without receiving',m4:'Nobody approves themselves',
e1:'// 01 · The same old story',
h2a:'Buying off-plan means waiting for years. <span class="serif accent">Selling your spot is a headache.</span>',
today:'Today',bTitle:'Your savings stay locked for 2 or 3 years. And if life changes, the grind begins.',
b1:'I\u2019ll send you the receipt tomorrow, can you transfer today?',b2:'And what if the developer doesn\u2019t sign the transfer?',b3:'Sure, send me a screenshot so it\u2019s on record 🙏',
p1:'Paper receipts and loose screenshots',p2:'Months waiting for someone to reply',p3:'Fear of paying first and ending up with nothing',
aTitle:'Every installment saved. Every sale protected.',
aText:'When you want to sell your unit before delivery, the process is short and in plain sight.',
t1:'The developer approves with one click',t2:'The new buyer pays',t3:'The unit changes hands',
tlNote:'All in the same second. Either everything happens, or nothing does.',
e2:'// 02 · How it works',h2b:'Three steps. <span class="serif accent">No runaround.</span>',
s1t:'You pay your installment',s1d:'Every payment leaves a saved receipt. See it whenever you want, from anywhere.',
s2t:'The developer says yes',s2d:'If you want to sell, they have to approve. Nobody can approve themselves: without their yes, the operation simply doesn\u2019t happen.',
s3t:'The buyer pays and receives instantly',s3d:'Payment and transfer go together. Either both happen, or neither does.',
paidOk:'Paid · receipt saved',pv1:'Your installment history stays at hand and can\u2019t be erased or changed later.',
pv2:'Try approving the sale of your own unit yourself:',trySeller:'Approve as me (seller)',tryDev:'Approve as the developer',
resNo:'🔒 Not possible. Only the developer can approve.',resYes:'✓ Approved by the developer. The sale can now be completed.',
sw1:'The buyer pays',sw2:'The unit moves to their name',pv3:'Both things happen together. Nobody is left waiting.',
e3:'// 03 · Real units',h2c:'Two Buenos Aires buildings. <span class="serif accent">A new way to buy them.</span>',
unitsP:'This is how your units look inside the app: clear price, clear installments, and the transfer when you need it.',
avail:'Transfer available',rooms:'2 rooms',rojasD:'Delivery Jul 2028',besD:'Delivery 2nd half 2027',see:'See in the app',
e4:'// 04 · Honest questions',h2d:'What you\u2019d ask before trusting.',faqHint:'Still wondering? Enter the app and see it with your own eyes.',
q1:'Does this replace the deed?',a1:'No. It digitally backs your contractual position, with legal documentation and the developer\u2019s endorsement. Every move stays in plain sight.',
q2:'What happens if someone tries to sell without the developer\u2019s permission?',a2:'The system stops it automatically. Without the developer\u2019s approval, the operation does not run.',
q3:'Do I need to know crypto to use it?',a3:'No. You sign in, see your installments in dollars, and sign with one click. The technology runs behind the scenes to protect every move.',
closeH:'Your off-plan money is your money. <span class="serif accent">Make it truly yours.</span>',
closeP:'Come in and see your installments, your unit, and how selling works without the runaround or the fear.',
trust:'Cardano technology · Verifiable atomic settlement · Ready for digital dollars',
foot:'Made in Buenos Aires',bg:'Load local background'
}
} as const;

export type LandingKey = keyof (typeof LANDING_TEXT)["es"];
