import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import type { Position, TransferQuote } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useWorkspace } from "../app/WorkspaceContext";
import { useI18n } from "../i18n/LanguageProvider";
import { useBusy } from "../components/useBusy";
import { Card, CopyLink, Empty, ErrorNote, Loading, Money, Page, Row, Rows } from "../components/ui";
import { DemoWallets } from "../components/workspace";
import { parseMajorUnits } from "../lib/money";

export function TransferFormScreen() {
  const { positionId = "" } = useParams();
  const navigate = useNavigate();
  const { sdk, mode } = useApp();
  const { reload } = useWorkspace();
  const { t } = useI18n();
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
      <Page title={t("transfer.title")}>
        <ErrorNote error={loadError} />
      </Page>
    );
  }
  if (!position) return <Loading />;

  // Reached by URL by someone who is not the holder, or while another
  // operation is in flight. The SDK would refuse the request, so the form is
  // not offered at all rather than failing after the figures are filled in.
  if (!position.allowedActions.includes("CREATE_TRANSFER")) {
    return (
      <Page title={t("transfer.askTitle")}>
        <Empty title={t("transfer.notAllowedTitle")} body={t("transfer.notAllowedBody")} />
        <Link className="button" to={`/positions/${position.id}`}>
          {t("cta.position")}
        </Link>
      </Page>
    );
  }

  const amount = parseMajorUnits(price, position.asset.decimals);

  return (
    <Page
      title={t("transfer.askTitle")}
      lede={t("transfer.askLede", { reference: position.propertyReference })}
    >
      <Card title={t("transfer.position")}>
        <Rows>
          <Row label={t("transfer.debtMoves")}>
            <Money amount={position.outstandingAmount} asset={position.asset} />
          </Row>
          <Row label={t("transfer.paidCount")}>
            {t("transfer.paidOf", { paid: position.paidInstallments, total: position.totalInstallments })}
          </Row>
        </Rows>
      </Card>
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
        <Card title={t("transfer.private")}>
          <label className="field">
            {t("transfer.buyerWallet")}
            <input
              value={buyer}
              list={mode === "demo" ? "demo-wallets" : undefined}
              placeholder={mode === "demo" ? t("form.demoWalletHint") : "addr_test…"}
              disabled={Boolean(createdId)}
              onChange={(event) => {
                setBuyer(event.target.value);
                setQuote(null);
              }}
              required
            />
            <DemoWallets />
          </label>
          <label className="field">
            {t("transfer.askPrice", { symbol: position.asset.symbol })}
            <input
              inputMode="decimal"
              value={price}
              disabled={Boolean(createdId)}
              onChange={(event) => {
                setPrice(event.target.value);
                setQuote(null);
              }}
              required
            />
          </label>
          {!amount ? <p className="form-error">{t("transfer.badPrice")}</p> : null}
          {createdId ? null : (
            <button className="button" type="submit" disabled={pending || !amount}>
              {pending ? t("transfer.quoting") : t("transfer.quote")}
            </button>
          )}
        </Card>
      </form>
      {quote ? (
        <Card title={t("transfer.settlement")}>
          <Rows>
            <Row label={t("transfer.price")}>
              <Money amount={quote.transferPrice} asset={quote.asset} />
            </Row>
            <Row label={t("transfer.devFee")}>
              <Money amount={quote.developerFee} asset={quote.asset} />
            </Row>
            <Row label={t("transfer.sellerNet")}>
              <Money amount={quote.sellerProceeds} asset={quote.asset} />
            </Row>
            <Row label={t("transfer.buyerPayment")}>
              <Money amount={quote.buyerPayment} asset={quote.asset} />
            </Row>
            <Row label={t("transfer.debtContinues")}>
              <Money amount={quote.outstandingAmount} asset={quote.asset} />
            </Row>
            <Row label={t("transfer.remaining")}>{quote.remainingInstallments.length}</Row>
          </Rows>
          <p className="muted">{t("transfer.feeLater")}</p>
          {/* Gone once the request exists: clicking again would open a second
              one against the same position. */}
          <button
            type="button"
            className="button primary"
            data-testid="create-transfer"
            hidden={Boolean(createdId)}
            disabled={pending || !amount || Boolean(createdId)}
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
                await reload();
                setCreatedId(created.id);
              })
            }
          >
            {t("transfer.create")}
          </button>
        </Card>
      ) : null}
      {createdUrl && createdId ? (
        <Card title={t("transfer.link")}>
          <CopyLink url={createdUrl} body={t("share.transferBody")} next={t("share.transferNext")} />
          <Link className="button primary" to={`/transfers/${createdId}`}>
            {t("transfer.openRequest")}
          </Link>
        </Card>
      ) : null}
      <ErrorNote error={error} />
    </Page>
  );
}
