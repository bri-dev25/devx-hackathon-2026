import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import type { Position, TransferQuote } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { useBusy } from "../components/useBusy";
import { Card, CopyLink, ErrorNote, Loading, Money, Page, Row, Rows } from "../components/ui";
import { parseMajorUnits } from "../lib/money";

export function TransferFormScreen() {
  const { positionId = "" } = useParams();
  const navigate = useNavigate();
  const { sdk, mode } = useApp();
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
      <Page title="Cesión">
        <ErrorNote error={loadError} />
      </Page>
    );
  }
  if (!position) return <Loading />;
  const amount = parseMajorUnits(price, position.asset.decimals);

  return (
    <Page
      title="Pedir cesión"
      lede={`${position.propertyReference}. El precio de la cesión no reduce la deuda con la desarrolladora.`}
    >
      <Card title="Posición">
        <Rows>
          <Row label="Deuda que se transfiere">
            <Money amount={position.outstandingAmount} asset={position.asset} />
          </Row>
          <Row label="Cuotas pagas">
            {position.paidInstallments} de {position.totalInstallments}
          </Row>
          <Row label="Revisión">{position.revision}</Row>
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
        <Card title="Acuerdo privado">
          <label className="field">
            Billetera del nuevo comprador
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
            Precio de cesión ({position.asset.symbol})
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
          {!amount ? <p className="form-error">El precio no es válido para este activo.</p> : null}
          <button className="button" type="submit" disabled={pending || !amount}>
            {pending ? "Cotizando…" : "Cotizar"}
          </button>
        </Card>
      </form>
      {quote ? (
        <Card title="Liquidación">
          <Rows>
            <Row label="Precio">
              <Money amount={quote.transferPrice} asset={quote.asset} />
            </Row>
            <Row label="Comisión de la desarrolladora">
              <Money amount={quote.developerFee} asset={quote.asset} />
            </Row>
            <Row label="Neto del cedente">
              <Money amount={quote.sellerProceeds} asset={quote.asset} />
            </Row>
            <Row label="Pago del nuevo comprador">
              <Money amount={quote.buyerPayment} asset={quote.asset} />
            </Row>
            <Row label="Deuda que continúa">
              <Money amount={quote.outstandingAmount} asset={quote.asset} />
            </Row>
            <Row label="Cuotas restantes">{quote.remainingInstallments.length}</Row>
          </Rows>
          <p className="muted">La comisión de red se muestra aparte, cuando se prepara la operación.</p>
          <button
            type="button"
            className="button primary"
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
            Crear solicitud
          </button>
        </Card>
      ) : null}
      {createdUrl && createdId ? (
        <Card title="Enlace privado">
          <CopyLink url={createdUrl} />
          <Link className="button" to={`/transfers/${createdId}`}>
            Abrir la solicitud
          </Link>
          <button type="button" className="button ghost" onClick={() => navigate(`/transfers/${createdId}`)}>
            Continuar
          </button>
        </Card>
      ) : null}
      <ErrorNote error={error} />
    </Page>
  );
}
