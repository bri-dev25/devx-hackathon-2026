import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";

import { AppProvider, useApp } from "./app/AppContext";
import { WorkspaceProvider } from "./app/WorkspaceContext";
import { Shell } from "./components/Shell";
import { Loading, Page } from "./components/ui";
import { useI18n } from "./i18n/LanguageProvider";
import { AccountScreen } from "./screens/AccountScreen";
import { ConnectScreen } from "./screens/ConnectScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { LandingScreen } from "./screens/LandingScreen";
import { LuxuryApp } from "./luxury/LuxuryApp";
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
          {/* The operating app. It carries its own chrome, so it sits outside
              the workspace shell rather than inside it.

              `/app` is its address; `/` still serves it until the Andiamo
              landing takes that route, so no link in circulation breaks. */}
          <Route index element={<LuxuryApp />} />
          <Route path="/app" element={<LuxuryApp />} />
          <Route element={<Shell />}>
            {/* The earlier workspace, still reachable: it covers issuing and
                activating an offer, which the operating app does not. */}
            <Route path="/inicio" element={<HomeRoute />} />
            <Route path="/connect" element={<ConnectScreen />} />
            {/* Kept out of the main flow, for a later commercial stage. */}
            <Route path="/landing" element={<LandingScreen />} />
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
 * A gated route reached without a session sends the visitor to sign in and
 * carries the link they followed in `next`, so a private invitation to an
 * offer or a transfer survives the sign-in instead of dropping them on the
 * dashboard with no idea what they were invited to.
 */
function Gate() {
  const { booting, session } = useApp();
  const { t } = useI18n();
  const location = useLocation();
  if (booting) return <Loading label={t("loading.session")} />;
  if (!session) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/connect?next=${next}`} replace />;
  }
  return <Outlet />;
}

/**
 * "/" is the application. A visitor lands on the dashboard: sample data signs
 * itself in, and the real Preprod environment asks for a wallet first.
 */
function HomeRoute() {
  const { booting, session } = useApp();
  const { t } = useI18n();
  if (booting) return <Loading label={t("loading.session")} />;
  if (!session) return <ConnectScreen />;
  return <HomeScreen />;
}

function Missing() {
  const { t } = useI18n();
  return <Page title={t("missing.title")} lede={t("missing.lede")} />;
}
