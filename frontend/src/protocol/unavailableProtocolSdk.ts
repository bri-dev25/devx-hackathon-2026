import type { ProtocolSDK } from "../../../sdk/protocol";

import { ProtocolError } from "../lib/errors";

const MESSAGE =
  "El SDK de negocio real todavía no está conectado. Luis lo entrega aparte. La billetera sí puede conectarse en Preprod; para recorrer el flujo usá el modo demo.";

/**
 * Placeholder for Luis's ProtocolSDK. Screens keep calling the interface.
 * Replace `createLiveProtocolSDK` in `app/services.ts` when the real SDK lands.
 */
export class UnavailableProtocolSDK implements ProtocolSDK {
  requestAuthChallenge(): Promise<never> {
    return unavailable();
  }
  verifyAuth(): Promise<never> {
    return unavailable();
  }
  getSession(): Promise<null> {
    return Promise.resolve(null);
  }
  logout(): Promise<void> {
    return Promise.resolve();
  }
  getPaymentAssets(): Promise<never> {
    return unavailable();
  }
  uploadDocument(): Promise<never> {
    return unavailable();
  }
  getDocumentUrl(): Promise<never> {
    return unavailable();
  }
  createOffer(): Promise<never> {
    return unavailable();
  }
  getOffers(): Promise<never> {
    return unavailable();
  }
  getOffer(): Promise<never> {
    return unavailable();
  }
  cancelOffer(): Promise<never> {
    return unavailable();
  }
  prepareActivation(): Promise<never> {
    return unavailable();
  }
  getPositions(): Promise<never> {
    return unavailable();
  }
  getIssuedPositions(): Promise<never> {
    return unavailable();
  }
  getPosition(): Promise<never> {
    return unavailable();
  }
  quoteInstallment(): Promise<never> {
    return unavailable();
  }
  prepareInstallmentPayment(): Promise<never> {
    return unavailable();
  }
  quoteTransfer(): Promise<never> {
    return unavailable();
  }
  createTransferRequest(): Promise<never> {
    return unavailable();
  }
  getTransferRequests(): Promise<never> {
    return unavailable();
  }
  getTransferRequest(): Promise<never> {
    return unavailable();
  }
  acceptTransfer(): Promise<never> {
    return unavailable();
  }
  approveTransfer(): Promise<never> {
    return unavailable();
  }
  rejectTransfer(): Promise<never> {
    return unavailable();
  }
  cancelTransfer(): Promise<never> {
    return unavailable();
  }
  prepareTransfer(): Promise<never> {
    return unavailable();
  }
  getTransactionSession(): Promise<never> {
    return unavailable();
  }
  submitWitnesses(): Promise<never> {
    return unavailable();
  }
}

function unavailable(): Promise<never> {
  return Promise.reject(new ProtocolError({ code: "UNAVAILABLE", message: MESSAGE, retryable: false }));
}
