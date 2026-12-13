// A one-page signer for a transaction this repository built.
//
// It serves a page on localhost, the issuer signs in their own wallet, the
// witness comes back here, and this process attaches it and submits. The
// private key never leaves the wallet and no seed phrase is ever requested.
//
//   node scripts/sign-and-submit.mjs [path-to-built-tx.json]
//
// Then open http://localhost:4455 in the browser where Lace is installed,
// with the account named in the file active.

import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { KoiosProvider, addWitnesses } from "@meshsdk/core";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "..");
const txPath = process.argv[2]
  ? resolve(process.cwd(), process.argv[2])
  : resolve(root, "frontend", "public", "preprod-activation.json");

const built = JSON.parse(readFileSync(txPath, "utf8"));
const provider = new KoiosProvider("preprod");
const PORT = 4455;

/**
 * What the wallet handed back, as plain hex.
 *
 * CIP-30 says a witness set in hex, and that is what Lace returns. Other
 * wallets wrap it, prefix it, or pad it, and a wrapped value reaches the
 * assembler as "not CBOR" with nothing to go on — so it is unwrapped here.
 */
function asWitnessHex(value) {
  let raw = value;
  if (raw && typeof raw === "object") {
    raw = raw.cborHex ?? raw.cbor ?? raw.witness ?? raw.witnessSet ?? raw.hex ?? JSON.stringify(raw);
  }
  let hex = String(raw ?? "").trim().replace(/^0x/i, "").replace(/s+/g, "");
  if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length === 0) {
    // Possibly base64, which some wallets return for signData payloads.
    try {
      const guess = Buffer.from(String(raw), "base64").toString("hex");
      if (guess.length > 0) hex = guess;
    } catch {
      /* leave it; the error below says what arrived */
    }
  }
  if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length % 2 !== 0) {
    throw new Error(
      "La billetera devolvió algo que no es CBOR en hexadecimal: " +
        JSON.stringify(String(raw).slice(0, 120)),
    );
  }
  return hex;
}

const page = `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Firmar en Preprod · Andiamo</title>
<style>
 :root{--ink:#0F172A;--stone:#78716C;--cob:#1D4ED8;--teal:#0F766E;--rose:#B42318}
 *{box-sizing:border-box;margin:0}
 body{font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);
   background:linear-gradient(160deg,#F5F9FF,#EBF4FF);min-height:100vh;display:grid;place-items:center;padding:24px}
 .card{width:min(560px,100%);background:#fff;border-radius:20px;padding:28px;
   box-shadow:0 30px 60px -28px rgba(15,23,42,.35)}
 h1{font-size:20px;letter-spacing:-.02em}
 .sub{color:var(--stone);font-size:13.5px;margin:6px 0 18px}
 table{width:100%;border-collapse:collapse;margin-bottom:18px}
 td{padding:9px 0;border-bottom:1px solid rgba(15,23,42,.07);font-size:13.5px;vertical-align:top}
 td:first-child{color:var(--stone);padding-right:14px;white-space:nowrap}
 td:last-child{text-align:right;font-weight:500;word-break:break-all}
 .mono{font-family:ui-monospace,Consolas,monospace;font-size:11.5px}
 button{width:100%;border:0;border-radius:14px;padding:15px;font:600 15px inherit;color:#fff;
   background:var(--cob);cursor:pointer}
 button:disabled{opacity:.55;cursor:wait}
 .note{font-size:12.5px;color:var(--stone);margin-top:14px;line-height:1.5}
 .ok{margin-top:18px;padding:14px;border-radius:14px;background:rgba(15,118,110,.1);color:var(--teal);font-size:13.5px;word-break:break-all}
 .bad{margin-top:18px;padding:14px;border-radius:14px;background:rgba(180,35,24,.09);color:var(--rose);font-size:13.5px}
 a{color:var(--cob);font-weight:600}
</style></head><body>
<div class="card">
  <h1 id="op"></h1>
  <p class="sub">Revisalo acá y volvé a revisarlo en la ventana de Lace. Lo que firmás es exactamente esto.</p>
  <table id="rows"></table>
  <button id="go">Firmar con Lace y enviar</button>
  <p class="note">La firma ocurre dentro de tu billetera. Esta página nunca ve tu clave ni tu frase de recuperación.</p>
  <div id="out"></div>
</div>
<script>
const data = __DATA__;
document.getElementById('op').textContent = data.operation;
const rows = [
  ['Red', 'Cardano Preprod'],
  ['Firma', data.signer],
  ['Cuenta', data.signerAddress.slice(0,20) + '…' + data.signerAddress.slice(-8)],
  ['Unidad', data.positionId],
  ['Valor contractual', data.summary.contractValue],
  ['Cuota', data.summary.instalment],
  ['Saldo pendiente', data.summary.outstanding],
  ['Queda bloqueado', data.summary.locks],
  ['Script', data.scriptAddress],
  ['Policy', data.policyId],
];
document.getElementById('rows').innerHTML = rows.map(
  ([k,v]) => '<tr><td>'+k+'</td><td class="'+(k==='Script'||k==='Policy'||k==='Cuenta'?'mono':'')+'">'+v+'</td></tr>'
).join('');

document.getElementById('go').onclick = async function () {
  const out = document.getElementById('out');
  this.disabled = true; this.textContent = 'Esperando tu firma en Lace…';
  out.innerHTML = '';
  try {
    const key = Object.keys(window.cardano || {}).find(k => /lace/i.test(k));
    if (!key) throw new Error('No encuentro Lace en este navegador.');
    const api = await window.cardano[key].enable();
    const net = await api.getNetworkId();
    if (net !== 0) throw new Error('Lace está en mainnet. Cambiala a Preprod.');
    const used = await api.getUsedAddresses();
    const witness = await api.signTx(data.txHex, false);
    this.textContent = 'Enviando a la red…';
    const res = await fetch('/submit', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ witness, addresses: used }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Falló el envío.');
    out.className = '';
    out.innerHTML = '<div class="ok"><b>Enviada.</b><br>' + body.txHash +
      '<br><a href="https://preprod.cardanoscan.io/transaction/' + body.txHash +
      '" target="_blank" rel="noopener">Ver en Cardanoscan Preprod ↗</a></div>';
    this.textContent = 'Listo';
  } catch (e) {
    out.innerHTML = '<div class="bad">' + (e.info || e.message || String(e)) + '</div>';
    this.disabled = false; this.textContent = 'Firmar con Lace y enviar';
  }
};
</script></body></html>`;

createServer(async (req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url.startsWith("/?"))) {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(page.replace("__DATA__", JSON.stringify(built)));
    return;
  }
  if (req.method === "POST" && req.url === "/submit") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", async () => {
      try {
        const parsed = JSON.parse(body);
        const witness = asWitnessHex(parsed.witness);
        console.log(
          "  witness:", typeof parsed.witness,
          "| largo:", witness.length,
          "| par:", witness.length % 2 === 0,
          "| hex:", /^[0-9a-fA-F]*$/.test(witness),
          "| inicio:", witness.slice(0, 40),
        );
        const signed = await addWitnesses(built.txHex, witness);
        const txHash = await provider.submitTx(signed);
        console.log("\n  ✓ enviada:", txHash);
        console.log("    https://preprod.cardanoscan.io/transaction/" + txHash + "\n");
        writeFileSync(
          txPath.replace(/\.json$/, ".submitted.json"),
          JSON.stringify({ ...built, txHex: undefined, txHash, submittedAt: new Date().toISOString() }, null, 2),
        );
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ txHash }));
      } catch (error) {
        const message = error?.message ?? String(error);
        console.error("  ✗", message);
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: message }));
      }
    });
    return;
  }
  res.writeHead(404).end();
}).listen(PORT, () => {
  console.log("\n  " + built.operation);
  console.log("  firma: " + built.signer);
  console.log("\n  Abrí  http://localhost:" + PORT + "  en el Chrome donde tenés Lace,");
  console.log("  con la cuenta de la " + built.signer.toLowerCase() + " activa y la red en Preprod.\n");
});
