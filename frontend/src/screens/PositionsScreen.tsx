import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import type { PositionSummary } from "../../../sdk/types";

import { useApp } from "../app/AppContext";
import { formatIsoDate } from "../lib/dates";
import { positionStatus } from "../lib/status";
import { Badge, Card, Empty, ErrorNote, Loading, Money, Page, Progress } from "../components/ui";

export function PositionsScreen() {
  const { sdk, session } = useApp();
  const [positions, setPositions] = useState<PositionSummary[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    sdk.getPositions().then(
      (next) => {
        if (!cancelled) setPositions(next);
      },
      (caught) => {
        if (!cancelled) setError(caught);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [sdk, session?.userId]);

  return (
    <Page title="Mis posiciones" lede="Solo las posiciones de las que hoy sos titular. El capital abonado no incluye el precio de una cesión.">
      <ErrorNote error={error} />
      {positions === null && !error ? <Loading /> : null}
      {positions && positions.length === 0 ? (
        <Empty title="No tenés posiciones" body="Cuando se confirme una activación a tu nombre, la posición aparece acá." />
      ) : null}
      <div className="stack">
        {positions?.map((position) => {
          const status = positionStatus(position.status);
          return (
            <Card key={position.id}>
              <div className="split">
                <h2>{position.propertyReference}</h2>
                <Badge label={status.label} tone={status.tone} />
              </div>
              <Progress paid={position.paidAmount} total={position.totalPrice} />
              <div className="metrics">
                <div>
                  <span>Capital abonado</span>
                  <strong>
                    <Money amount={position.paidAmount} asset={position.asset} />
                  </strong>
                </div>
                <div>
                  <span>Saldo</span>
                  <strong>
                    <Money amount={position.outstandingAmount} asset={position.asset} />
                  </strong>
                </div>
                <div>
                  <span>Cuotas</span>
                  <strong>
                    {position.paidInstallments} de {position.totalInstallments}
                  </strong>
                </div>
                <div>
                  <span>Próximo vencimiento</span>
                  <strong>{position.nextInstallment ? formatIsoDate(position.nextInstallment.dueDate) : "—"}</strong>
                </div>
              </div>
              <Link className="button" to={`/positions/${position.id}`}>
                Ver detalle
              </Link>
            </Card>
          );
        })}
      </div>
    </Page>
  );
}
