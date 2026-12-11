import { Navigate, Outlet, Route, Routes, useSearchParams } from "react-router-dom";

import { AppProvider, useApp } from "./app/AppContext";
import { Shell } from "./components/Shell";
import { Loading, Page } from "./components/ui";
import { useI18n } from "./i18n/I18nProvider";
import { ConnectScreen } from "./screens/ConnectScreen";
import { OfferDetailScreen } from "./screens/OfferDetailScreen";
import { OfferFormScreen } from "./screens/OfferFormScreen";
import { OffersScreen } from "./screens/OffersScreen";
import { PositionDetailScreen } from "./screens/PositionDetailScreen";
import { PositionsScreen } from "./screens/PositionsScreen";
import { TransferDetailScreen } from "./screens/TransferDetailScreen";
import { TransferFormScreen } from "./screens/TransferFormScreen";
import { TransfersScreen } from "./screens/TransfersScreen";

export function App() {
  return (
    <AppProvider>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<HomeRedirect />} />
          <Route path="/connect" element={<ConnectScreen />} />
          <Route element={<Gate />}>
            <Route path="/offers" element={<OffersScreen />} />
            <Route path="/offers/new" element={<OfferFormScreen />} />
            <Route path="/offers/:offerId" element={<OfferDetailScreen />} />
            <Route path="/positions" element={<PositionsScreen />} />
            <Route path="/positions/:positionId" element={<PositionDetailScreen />} />
            <Route path="/positions/:positionId/transfer/new" element={<TransferFormScreen />} />
            <Route path="/transfers" element={<TransfersScreen />} />
            <Route path="/transfers/:requestId" element={<TransferDetailScreen />} />
          </Route>
          <Route path="*" element={<Missing />} />
        </Route>
      </Routes>
    </AppProvider>
  );
}

function Gate() {
  const { booting, session } = useApp();
  const { t } = useI18n();
  if (booting) return <Loading label={t.common.preparing} />;
  if (!session) return <ConnectScreen />;
  return <Outlet />;
}

function HomeRedirect() {
  const { booting, session } = useApp();
  const { t } = useI18n();
  const [params] = useSearchParams();
  if (booting) return <Loading label={t.common.preparing} />;
  return <Navigate to={{ pathname: session ? "/offers" : "/connect", search: params.toString() }} replace />;
}

function Missing() {
  const { t } = useI18n();
  return <Page title={t.notFound.title} lede={t.notFound.lede} />;
}
