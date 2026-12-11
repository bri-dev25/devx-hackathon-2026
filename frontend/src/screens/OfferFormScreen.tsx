import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import type { Asset } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { ErrorNote, Page } from "../components/ui";
import { useBusy } from "../components/useBusy";
import { useI18n } from "../i18n/I18nProvider";
import { formatIsoDate } from "../lib/dates";
import { formatAmountForLocale, formatFeeBps, parseFeePercent, parseMajorUnits } from "../lib/money";
import { buildEqualInstallments } from "../lib/schedule";

export function OfferFormScreen() {
  const { sdk, mode } = useApp();
  const { t, fill, locale } = useI18n();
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
      return { ok: false as const, code: "invalid_money" as const, message: "" };
    }
    return buildEqualInstallments({
      totalPrice: totalAmount,
      downPayment: downAmount,
      count: countNumber,
      firstDueDate: firstDue,
    });
  }, [countNumber, downAmount, firstDue, totalAmount]);

  return (
    <Page title={t.offerForm.title} lede={t.offerForm.lede}>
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
        <div className="form">
          <label className="field">
            {t.offerForm.reference}
            <input value={propertyReference} onChange={(event) => setPropertyReference(event.target.value)} required />
          </label>
          <label className="field">
            {t.offerForm.buyer}
            <input
              value={buyerAddress}
              placeholder={mode === "demo" ? "mock_buyer_a" : "addr_test…"}
              onChange={(event) => setBuyerAddress(event.target.value)}
              required
            />
          </label>
          <label className="field">
            {t.offerForm.asset}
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
              {fill(t.offerForm.total, { symbol: asset?.symbol ?? "" })}
              <input inputMode="decimal" value={total} onChange={(event) => setTotal(event.target.value)} required />
            </label>
            <label className="field">
              {t.offerForm.down}
              <input inputMode="decimal" value={down} onChange={(event) => setDown(event.target.value)} required />
            </label>
            <label className="field">
              {t.offerForm.count}
              <input inputMode="numeric" min={1} max={120} value={count} onChange={(event) => setCount(event.target.value)} required />
            </label>
            <label className="field">
              {t.offerForm.firstDue}
              <input type="date" value={firstDue} onChange={(event) => setFirstDue(event.target.value)} required />
            </label>
            <label className="field">
              {t.offerForm.fee}
              <input inputMode="decimal" value={fee} onChange={(event) => setFee(event.target.value)} required />
            </label>
          </div>
          <p className="muted">
            {feeBps === null ? t.schedule.invalid_money : fill(t.offerForm.feeSet, { fee: formatFeeBps(feeBps) })} {t.offerForm.feeHint}
          </p>
          {!schedule.ok ? <p className="form-error">{t.schedule[schedule.code]}</p> : null}
        </div>

        {schedule.ok && asset ? (
          <section className="section">
            <h2>{t.offerForm.schedule}</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t.offerForm.installment}</th>
                    <th>{t.offerForm.due}</th>
                    <th>{t.offerForm.amount}</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.installments.map((installment, index) => (
                    <tr key={installment.dueDate}>
                      <td>{index + 1}</td>
                      <td>{formatIsoDate(installment.dueDate, locale)}</td>
                      <td>{formatAmountForLocale(installment.amount, asset.decimals, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <label className="field">
          {t.offerForm.file}
          <input type="file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required />
        </label>
        <p className="muted">{t.offerForm.fileHint}</p>
        <ErrorNote error={error} />
        <button className="button primary block" type="submit" disabled={pending || !schedule.ok || feeBps === null || !file}>
          {pending ? t.offerForm.creating : t.offerForm.submit}
        </button>
      </form>
    </Page>
  );
}
