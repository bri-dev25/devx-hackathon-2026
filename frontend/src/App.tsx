import { Navigate, Outlet, Route, Routes } from "react-router-dom";

import { AppProvider, useApp } from "./app/AppContext";
import { WorkspaceProvider } from "./app/WorkspaceContext";
import { Shell } from "./components/Shell";
import { Loading, Page } from "./components/ui";
import { useI18n } from "./i18n/LanguageProvider";
import { AccountScreen } from "./screens/AccountScreen";
import { ConnectScreen } from "./screens/ConnectScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { LandingScreen } from "./screens/LandingScreen";
import { OfferDetailScreen } from "./screens/OfferDetailScreen";
import { OfferFormScreen } from "./screens/OfferFormScreen";
import { OffersScreen } from "./screens/OffersScreen";
import { PaymentsScreen } from "./screens/PaymentsScreen";
import { PositionDetailScreen } from "./screens/PositionDetailScreen";
import { PositionsScreen } from "./screens/PositionsScreen";
import { TransferDetailScreen } from "./screens/TransferDetailScreen";
import { TransferFormScreen } from "./screens/TransferFormScreen";
import { TransfersScreen } from "./screens/TransfersScreen";

export function App() {
  return (
    <AppProvider>
      <WorkspaceProvider>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<HomeRoute />} />
            <Route path="/connect" element={<ConnectScreen />} />
            <Route element={<Gate />}>
              <Route path="/account" element={<AccountScreen />} />
              <Route path="/offers" element={<OffersScreen />} />
              <Route path="/offers/new" element={<OfferFormScreen />} />
              <Route path="/offers/:offerId" element={<OfferDetailScreen />} />
              <Route path="/positions" element={<PositionsScreen />} />
              <Route path="/positions/:positionId" element={<PositionDetailScreen />} />
              <Route path="/positions/:positionId/transfer/new" element={<TransferFormScreen />} />
              <Route path="/payments" element={<PaymentsScreen />} />
              <Route path="/transfers" element={<TransfersScreen />} />
              <Route path="/transfers/:requestId" element={<TransferDetailScreen />} />
            </Route>
            <Route path="*" element={<Missing />} />
          </Route>
        </Routes>
      </WorkspaceProvider>
    </AppProvider>
  );
}

/**
 * A gated route for a visitor who is not signed in sends them to /connect and
 * keeps the link they followed, so a private invitation survives the sign-in.
 */
function Gate() {
  const { booting, session } = useApp();
  const { t } = useI18n();
  if (booting) return <Loading label={t("loading.session")} />;
  if (!session) return <Navigate to="/connect" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** "/" is the commercial landing for a visitor and the dashboard for an account. */
function HomeRoute() {
  const { booting, session } = useApp();
  const { t } = useI18n();
  if (booting) return <Loading label={t("loading.session")} />;
  if (!session) return <LandingScreen />;
  return <HomeScreen />;
}

function Missing() {
  const { t } = useI18n();
  return <Page title={t("missing.title")} lede={t("missing.lede")} />;
}
