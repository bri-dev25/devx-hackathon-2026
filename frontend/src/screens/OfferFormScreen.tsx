import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import type { Asset } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { formatIsoDate } from "../lib/dates";
import { formatAmount, formatFeeBps, parseFeePercent, parseMajorUnits } from "../lib/money";
import { buildEqualInstallments } from "../lib/schedule";
import { Card, ErrorNote, Page } from "../components/ui";
import { useBusy } from "../components/useBusy";

export function OfferFormScreen() {
  const { sdk, mode } = useApp();
  const navigate = useNavigate();
  const { pending, error, run } = useBusy();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [assetId, setAssetId] = useState("");
  const [propertyReference, setPropertyReference] = useState("");
  const [buyerAddress, setBuyerAddress] = useState("");
  const [total, setTotal] = useState("100000");
  const [down, setDown] = useState("20000");
  const [count, setCount] = useState("40");
  const [firstDue, setFirstDue] = useState("2027-02-01");
  const [fee, setFee] = useState("1");
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    let cancelled = false;
    sdk.getPaymentAssets().then(
      (next) => {
        if (cancelled) return;
        setAssets(next);
        setAssetId((current) => current || next[0]?.id || "");
      },
      () => {
        if (!cancelled) setAssets([]);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [sdk]);

  const asset = assets.find((item) => item.id === assetId) ?? assets[0];
  const decimals = asset?.decimals ?? 6;
  const totalAmount = parseMajorUnits(total, decimals);
  const downAmount = parseMajorUnits(down, decimals);
  const feeBps = parseFeePercent(fee);
  const countNumber = Number(count);
  const schedule = useMemo(() => {
    if (!totalAmount || !downAmount || !Number.isInteger(countNumber)) {
      return { ok: false as const, message: "Completá precio, anticipo y cantidad de cuotas." };
    }
    return buildEqualInstallments({
      totalPrice: totalAmount,
      downPayment: downAmount,
      count: countNumber,
      firstDueDate: firstDue,
    });
  }, [countNumber, downAmount, firstDue, totalAmount]);

  return (
    <Page
      title="Nueva oferta"
      lede="El contrato queda fijo al crearlo. Si cambia un término, cancelá esta oferta y emití otra. tUSD es un activo de prueba, no es USD."
    >
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            if (!file || !asset || !schedule.ok || !totalAmount || !downAmount || feeBps === null) return;
            const document = await sdk.uploadDocument(file);
            const offer = await sdk.createOffer({
              propertyReference,
              buyerAddress,
              assetId: asset.id,
              totalPrice: totalAmount,
              downPayment: downAmount,
              installments: schedule.installments,
              transferFeeBps: feeBps,
              contractDocumentId: document.id,
            });
            navigate(`/offers/${offer.id}`);
          });
        }}
      >
        <Card title="Términos">
          <label className="field">
            Referencia del inmueble
            <input value={propertyReference} onChange={(event) => setPropertyReference(event.target.value)} required />
          </label>
          <label className="field">
            Billetera del comprador
            <input
              value={buyerAddress}
              placeholder={mode === "demo" ? "mock_buyer_a" : "addr_test…"}
              onChange={(event) => setBuyerAddress(event.target.value)}
              required
            />
          </label>
          <label className="field">
            Activo
            <select value={assetId} onChange={(event) => setAssetId(event.target.value)}>
              {assets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.symbol}
                </option>
              ))}
            </select>
          </label>
          <div className="form-grid">
            <label className="field">
              Precio total ({asset?.symbol ?? "activo"})
              <input inputMode="decimal" value={total} onChange={(event) => setTotal(event.target.value)} required />
            </label>
            <label className="field">
              Anticipo
              <input inputMode="decimal" value={down} onChange={(event) => setDown(event.target.value)} required />
            </label>
            <label className="field">
              Cantidad de cuotas
              <input inputMode="numeric" min={1} max={120} value={count} onChange={(event) => setCount(event.target.value)} required />
            </label>
            <label className="field">
              Primera cuota
              <input type="date" value={firstDue} onChange={(event) => setFirstDue(event.target.value)} required />
            </label>
            <label className="field">
              Comisión de cesión (%)
              <input inputMode="decimal" value={fee} onChange={(event) => setFee(event.target.value)} required />
            </label>
          </div>
          <p className="muted">
            {feeBps === null ? "La comisión admite hasta dos decimales." : `Queda pactada en ${formatFeeBps(feeBps)}.`} Se descuenta del cedente y la cotización del sistema manda.
          </p>
          {!schedule.ok ? <p className="form-error">{schedule.message}</p> : null}
        </Card>

        {schedule.ok && asset ? (
          <Card title="Cronograma">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Cuota</th>
                    <th>Vencimiento</th>
                    <th>Importe</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.installments.map((installment, index) => (
                    <tr key={installment.dueDate}>
                      <td>{index + 1}</td>
                      <td>{formatIsoDate(installment.dueDate)}</td>
                      <td>{formatAmount(installment.amount, asset.decimals)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}

        <Card title="Documento">
          <label className="field">
            Contrato
            <input
              type="file"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              required
            />
          </label>
          <p className="muted">El archivo queda inmutable. El enlace privado no autoriza a un tercero a verlo.</p>
        </Card>
        <ErrorNote error={error} />
        <button className="button primary" type="submit" disabled={pending || !schedule.ok || feeBps === null || !file}>
          {pending ? "Creando…" : "Crear oferta"}
        </button>
      </form>
    </Page>
  );
}
