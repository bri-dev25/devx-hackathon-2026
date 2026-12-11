import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import { App } from "./App";
import { I18nProvider } from "./i18n/I18nProvider";
import "./styles.css";

export function Root() {
  return (
    <StrictMode>
      <I18nProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </I18nProvider>
    </StrictMode>
  );
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<Root />);
