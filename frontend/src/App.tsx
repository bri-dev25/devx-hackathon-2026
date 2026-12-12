import { Outlet, Route, Routes } from "react-router-dom";

import { AppProvider, useApp } from "./app/AppContext";
import { Shell } from "./components/Shell";
import { Loading, Page } from "./components/ui";
import { useI18n } from "./i18n/LanguageProvider";
import { ConnectScreen } from "./screens/ConnectScreen";
import { LandingScreen } from "./screens/LandingScreen";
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
          <Route index element={<HomeRoute />} />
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
  if (booting) return <Loading label={t("loading.session")} />;
  if (!session) return <ConnectScreen />;
  return <Outlet />;
}

/**
 * "/" is the commercial landing for a visitor and the portfolio for a holder.
 * Same route either way, so a shared link keeps working once the person signs in.
 *
 * A signed-in holder gets the same list as /positions rather than a separate
 * dashboard: two screens showing the same contracts in two shapes was the main
 * source of duplicated figures.
 */
function HomeRoute() {
  const { booting, session } = useApp();
  const { t } = useI18n();
  if (booting) return <Loading label={t("loading.session")} />;
  if (!session) return <LandingScreen />;
  return <PositionsScreen />;
}

function Missing() {
  const { t } = useI18n();
  return <Page title={t("missing.title")} lede={t("missing.lede")} />;
}
