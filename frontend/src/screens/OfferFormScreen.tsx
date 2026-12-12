import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import type { Asset } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useWorkspace } from "../app/WorkspaceContext";
import { useI18n } from "../i18n/LanguageProvider";
import type { MessageKey } from "../i18n/messages";
import { formatIsoDate } from "../lib/dates";
import { formatAmount, formatFeeBps, parseFeePercent, parseMajorUnits } from "../lib/money";
import { buildEqualInstallments } from "../lib/schedule";
import { Card, ErrorNote, Page } from "../components/ui";
import { DemoWallets } from "../components/workspace";
import { useBusy } from "../components/useBusy";

export function OfferFormScreen() {
  const { sdk, mode } = useApp();
  const { reload } = useWorkspace();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { pending, error, run } = useBusy();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [assetId, setAssetId] = useState("");
  const [propertyReference, setPropertyReference] = useState("");
  /**
   * The developer's own published page for the unit, if they have one.
   *
   * INTERIM — contract v2.1 has no field for it, so it is appended to
   * `propertyReference`, which is free text, and read back out of there. A
   * dedicated optional `propertyUrl` on `OfferTerms` has to be agreed with
   * Luis before this can be done properly.
   */
  const [originalUrl, setOriginalUrl] = useState("");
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
  // Only https, so a listing link can never downgrade the page it opens from.
  const badUrl = originalUrl.trim() !== "" && !isHttpsUrl(originalUrl.trim());
  const countNumber = Number(count);
  const schedule = useMemo(() => {
    if (!totalAmount || !downAmount || !Number.isInteger(countNumber)) {
      return { ok: false as const, reason: "INCOMPLETE" as const };
    }
    const built = buildEqualInstallments({
      totalPrice: totalAmount,
      downPayment: downAmount,
      count: countNumber,
      firstDueDate: firstDue,
    });
    if (!built.ok) return { ok: false as const, reason: built.reason };
    return built;
  }, [countNumber, downAmount, firstDue, totalAmount]);

  return (
    <Page
      title={t("form.title")}
      lede={t("form.lede")}
    >
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            if (!file || !asset || !schedule.ok || !totalAmount || !downAmount || feeBps === null) return;
            const trimmedUrl = originalUrl.trim();
            if (trimmedUrl && !isHttpsUrl(trimmedUrl)) return;
            const document = await sdk.uploadDocument(file);
            const offer = await sdk.createOffer({
              propertyReference: trimmedUrl
                ? `${propertyReference.trim()} · ${trimmedUrl}`
                : propertyReference.trim(),
              buyerAddress,
              assetId: asset.id,
              totalPrice: totalAmount,
              downPayment: downAmount,
              installments: schedule.installments,
              transferFeeBps: feeBps,
              contractDocumentId: document.id,
            });
            await reload();
            navigate(`/offers/${offer.id}`);
          });
        }}
      >
        <Card title={t("form.terms")}>
          <label className="field">
            {t("form.reference")}
            <input value={propertyReference} onChange={(event) => setPropertyReference(event.target.value)} required />
          </label>
          <label className="field">
            {t("form.originalUrl")}
            <input
              type="url"
              inputMode="url"
              value={originalUrl}
              placeholder="https://"
              onChange={(event) => setOriginalUrl(event.target.value)}
            />
            <small>{t("form.originalUrlNote")}</small>
            {badUrl ? <span className="form-error">{t("form.originalUrlBad")}</span> : null}
          </label>
          <label className="field">
            {t("form.buyer")}
            <input
              value={buyerAddress}
              list={mode === "demo" ? "demo-wallets" : undefined}
              placeholder={mode === "demo" ? t("form.demoWalletHint") : "addr_test…"}
              onChange={(event) => setBuyerAddress(event.target.value)}
              required
            />
            <DemoWallets />
          </label>
          <label className="field">
            {t("form.asset")}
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
              {t("form.total", { symbol: asset?.symbol ?? "—" })}
              <input inputMode="decimal" value={total} onChange={(event) => setTotal(event.target.value)} required />
            </label>
            <label className="field">
              {t("form.down")}
              <input inputMode="decimal" value={down} onChange={(event) => setDown(event.target.value)} required />
            </label>
            <label className="field">
              {t("form.count")}
              <input inputMode="numeric" min={1} max={120} value={count} onChange={(event) => setCount(event.target.value)} required />
            </label>
            <label className="field">
              {t("form.firstDue")}
              <input type="date" value={firstDue} onChange={(event) => setFirstDue(event.target.value)} required />
            </label>
            <label className="field">
              {t("form.fee")}
              <input inputMode="decimal" value={fee} onChange={(event) => setFee(event.target.value)} required />
            </label>
          </div>
          <p className="muted">
            {feeBps === null ? t("form.feeInvalid") : t("form.feeSet", { fee: formatFeeBps(feeBps) })} {t("form.feeNote")}
          </p>
          {!schedule.ok ? (
            <p className="form-error">
              {schedule.reason === "INCOMPLETE" ? t("form.incomplete") : t(`schedule.${schedule.reason}` as MessageKey)}
            </p>
          ) : null}
        </Card>

        {schedule.ok && asset ? (
          <Card title={t("form.schedule")}>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t("form.installment")}</th>
                    <th>{t("detail.due")}</th>
                    <th>{t("detail.amount")}</th>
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

        <Card title={t("form.document")}>
          <label className="field">
            {t("form.contract")}
            <input
              type="file"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              required
            />
          </label>
          <p className="muted">{t("form.docHint")}</p>
        </Card>
        <ErrorNote error={error} />
        <button className="button primary" type="submit" disabled={pending || !schedule.ok || feeBps === null || !file || badUrl}>
          {pending ? t("form.creating") : t("form.create")}
        </button>
      </form>
    </Page>
  );
}

/** https only: a listing link must never downgrade the page it opens from. */
function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}
