import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import type { Position, TransferQuote } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useBusy } from "../components/useBusy";
import { CopyLink, ErrorNote, Loading, Money, Page, Row, Rows } from "../components/ui";
import { useI18n } from "../i18n/I18nProvider";
import { parseMajorUnits } from "../lib/money";

export function TransferFormScreen() {
  const { positionId = "" } = useParams();
  const navigate = useNavigate();
  const { sdk, mode } = useApp();
  const { t, fill } = useI18n();
  const { pending, error, run } = useBusy();
  const [position, setPosition] = useState<Position | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [buyer, setBuyer] = useState("");
  const [price, setPrice] = useState("35000");
  const [quote, setQuote] = useState<TransferQuote | null>(null);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    sdk.getPosition(positionId).then(
      (next) => {
        if (!cancelled) setPosition(next);
      },
      (caught) => {
        if (!cancelled) setLoadError(caught);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [positionId, sdk]);

  if (loadError) {
    return (
      <Page title={t.transferForm.title}>
        <ErrorNote error={loadError} />
      </Page>
    );
  }
  if (!position) return <Loading />;
  const amount = parseMajorUnits(price, position.asset.decimals);

  return (
    <Page title={t.transferForm.title} lede={fill(t.transferForm.lede, { unit: position.propertyReference })}>
      <Rows>
        <Row label={t.transferForm.debt}>
          <Money amount={position.outstandingAmount} asset={position.asset} />
        </Row>
        <Row label={t.transferForm.paidCount}>
          {position.paidInstallments} / {position.totalInstallments}
        </Row>
        <Row label={t.transferForm.revision}>{position.revision}</Row>
      </Rows>
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            if (!amount) return;
            const input = {
              positionId: position.id,
              expectedRevision: position.revision,
              newBuyerAddress: buyer.trim(),
              transferPrice: amount,
            };
            const next = await sdk.quoteTransfer(input);
            setQuote(next);
          });
        }}
      >
        <label className="field">
          {t.transferForm.buyer}
          <input
            value={buyer}
            placeholder={mode === "demo" ? "mock_buyer_b" : "addr_test…"}
            onChange={(event) => {
              setBuyer(event.target.value);
              setQuote(null);
            }}
            required
          />
        </label>
        <label className="field">
          {fill(t.transferForm.price, { symbol: position.asset.symbol })}
          <input
            inputMode="decimal"
            value={price}
            onChange={(event) => {
              setPrice(event.target.value);
              setQuote(null);
            }}
            required
          />
        </label>
        {!amount ? <p className="form-error">{t.transferForm.invalidPrice}</p> : null}
        <button className="button block" type="submit" disabled={pending || !amount}>
          {pending && !quote ? t.transferForm.quoting : t.transferForm.quote}
        </button>
      </form>
      {quote ? (
        <section className="section">
          <h2>{t.transfer.pay}</h2>
          <Rows>
            <Row label={t.transfer.price}>
              <Money amount={quote.transferPrice} asset={quote.asset} />
            </Row>
            <Row label={t.transferForm.fee}>
              <Money amount={quote.developerFee} asset={quote.asset} />
            </Row>
            <Row label={t.transferForm.net}>
              <Money amount={quote.sellerProceeds} asset={quote.asset} />
            </Row>
            <Row label={t.transferForm.buyerPays}>
              <Money amount={quote.buyerPayment} asset={quote.asset} />
            </Row>
            <Row label={t.transferForm.debtContinues}>
              <Money amount={quote.outstandingAmount} asset={quote.asset} />
            </Row>
            <Row label={t.transferForm.remaining}>{quote.remainingInstallments.length}</Row>
          </Rows>
          <p className="muted">{t.transferForm.feeNote}</p>
          <button
            type="button"
            className="button primary block"
            data-testid="create-transfer"
            disabled={pending || !amount}
            onClick={() =>
              void run(async () => {
                if (!amount) return;
                const created = await sdk.createTransferRequest({
                  positionId: position.id,
                  expectedRevision: quote.revision,
                  newBuyerAddress: buyer.trim(),
                  transferPrice: amount,
                });
                setCreatedUrl(created.shareUrl);
                setCreatedId(created.id);
              })
            }
          >
            {pending ? t.transferForm.creating : t.transferForm.create}
          </button>
        </section>
      ) : null}
      {createdUrl && createdId ? (
        <section className="section">
          <h2>{t.transferForm.link}</h2>
          <CopyLink url={createdUrl} />
          <Link className="button" to={`/transfers/${createdId}`}>
            {t.transferForm.open}
          </Link>
          <button type="button" className="button ghost" onClick={() => navigate(`/transfers/${createdId}`)}>
            {t.transferForm.open}
          </button>
        </section>
      ) : null}
      <ErrorNote error={error} />
    </Page>
  );
}
