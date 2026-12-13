import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { Session } from "devx-hackathon-2026-sdk/types";
import type { ChallengeService } from "../auth/challenges.js";
import type { SessionService } from "../auth/sessions.js";
import type { Reconciler } from "../chain/reconciler.js";
import type { DocumentService } from "../documents/service.js";
import type { OfferService } from "../domain/offers.js";
import type { PositionService } from "../domain/positions.js";
import type { TransferService } from "../domain/transfers.js";
import { ProtocolErrorImpl } from "../errors.js";
import type { ActivationService } from "../transactions/activation.js";
import type { InstallmentService } from "../transactions/installments.js";
import type { TransactionSessionService } from "../transactions/sessionService.js";
import type { TransferSettlementService } from "../transactions/transfers.js";
import type { Asset } from "devx-hackathon-2026-sdk/types";

type Services = {
  auth: SessionService;
  challenges: ChallengeService;
  documents: DocumentService;
  offers: OfferService;
  positions: PositionService;
  transfers: TransferService;
  activation: ActivationService;
  installments: InstallmentService;
  settlement: TransferSettlementService;
  transactions: TransactionSessionService;
  reconciler: Reconciler;
  asset: Asset;
};

const statusCodes = {
  UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, INVALID_INPUT: 400,
  WRONG_NETWORK: 400, WALLET_REJECTED: 400, INSUFFICIENT_FUNDS: 422,
  INSUFFICIENT_COLLATERAL: 422, ACCOUNT_CHANGED: 409, CONFLICT: 409,
  STALE_STATE: 409, TRANSACTION_EXPIRED: 409, TRANSACTION_FAILED: 422,
  UNAVAILABLE: 503, UNKNOWN: 500,
};

const cookieName = "protocol_session";
const maxBytes = 8 * 1024 * 1024;
type JsonRecord = Record<string, unknown>;

export function createProtocolServer(services: Services, config: { origin: string; secure: boolean }) {
  const origin = new URL(config.origin).origin;
  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Vary", "Origin");
    try {
      if (req.headers.origin && req.headers.origin !== origin) {
        throw new ProtocolErrorImpl("FORBIDDEN", "Origin is not allowed", false);
      }
      if (req.headers.origin === origin) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      }
      if (req.method === "OPTIONS") {
        res.writeHead(204).end();
        return;
      }
      const parts = new URL(req.url ?? "/", "http://localhost").pathname
        .split("/").slice(1).map(decodeURIComponent);
      const [api, group, id, action, extra] = parts;
      const method = req.method ?? "GET";
      const token = req.headers.cookie?.match(/(?:^|;\s*)protocol_session=([a-f0-9]{64})(?:;|$)/)?.[1] ?? "";
      const actor = () => services.auth.requireSession(token);
      const json = () => readJson(req);
      const cookie = (value: string, age: number) => res.setHeader("Set-Cookie",
        `${cookieName}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${age}${config.secure ? "; Secure" : ""}`);
      if (api !== "api" || extra) throw missing();
      if (method === "GET" && group === "health" && !id) return reply(res, { ok: true });
      if (method === "POST" && group === "auth" && !action) {
        if (!req.headers.origin) throw new ProtocolErrorImpl("FORBIDDEN", "Origin is required", false);
        if (id === "challenge") {
          const data = await json();
          const networkId = data.networkId;
          if (typeof networkId !== "number") throw invalid();
          return reply(res, await services.challenges.requestChallenge(string(data, "addressHex"), networkId));
        }
        if (id === "verify") {
          const data = await json();
          const issued = await services.challenges.verifyChallenge({
            challengeId: string(data, "challengeId"), signature: string(data, "signature"), key: string(data, "key"),
          });
          cookie(issued.token, Math.max(0, Math.floor((Date.parse(issued.expiresAt) - Date.now()) / 1000)));
          return reply(res, issued.session);
        }
        if (id === "logout") {
          if (token) await services.auth.logout(token);
          cookie("", 0);
          return reply(res, null);
        }
      }
      if (method === "GET" && group === "auth" && id === "session" && !action) {
        let session: Session | null;
        try { session = await actor(); } catch (error) {
          if (!(error instanceof ProtocolErrorImpl) || error.code !== "UNAUTHENTICATED") throw error;
          session = null;
        }
        return reply(res, session);
      }
      if (method === "POST" && !req.headers.origin) {
        throw new ProtocolErrorImpl("FORBIDDEN", "Origin is required", false);
      }
      const session = await actor();
      if (method === "GET") {
        if (group === "assets" && !id) return reply(res, [services.asset]);
        if (group === "documents" && id && !action) {
          const { bytes } = await services.documents.read(session, id);
          res.setHeader("Content-Type", "application/octet-stream");
          res.setHeader("Content-Disposition", "attachment");
          return res.end(bytes);
        }
        if (group === "offers" && !action) return reply(res, id
          ? await services.offers.get(session, id) : await services.offers.list(session));
        if (group === "issued-positions" && !id) return reply(res, await services.positions.list(session, "developer"));
        if (group === "positions") {
          if (id && action === "quote") return reply(res, await services.installments.quote(session, id));
          if (!action) return reply(res, id
            ? await services.positions.get(session, id) : await services.positions.list(session));
        }
        if (group === "transfers" && !action) return reply(res, id
          ? await services.transfers.get(session, id) : await services.transfers.list(session));
        if (group === "transactions" && id && !action) {
          await services.transactions.get(session, id);
          await services.reconciler.reconcile(id);
          return reply(res, await services.transactions.get(session, id));
        }
      }
      if (method !== "POST") throw missing();
      if (group === "documents" && !id) {
        const contentType = req.headers["content-type"] ?? "";
        if (!contentType.startsWith("multipart/form-data;")) throw invalid();
        let file: FormDataEntryValue | null;
        try {
          const bytes = await readBody(req, maxBytes);
          file = (await new Response(new Uint8Array(bytes), { headers: { "content-type": contentType } }).formData()).get("file");
        } catch (error) {
          if (error instanceof ProtocolErrorImpl) throw error;
          throw invalid();
        }
        if (!(file instanceof File)) throw invalid();
        return reply(res, await services.documents.upload(session, {
          name: file.name, bytes: new Uint8Array(await file.arrayBuffer()),
        }));
      }
      if (group === "offers") {
        if (!id) return reply(res, await services.offers.create(session, offerInput(await json())));
        if (action === "cancel") return reply(res, await services.offers.cancel(session, id));
        if (action === "activation") return reply(res, await services.activation.prepare(session, id, walletInput(await json())));
      }
      if (group === "positions" && id && action === "payment") {
        return reply(res, await services.installments.prepare(session, id, revisedWallet(await json())));
      }
      if (group === "transfers") {
        if (!id) return reply(res, await services.transfers.create(session, transferInput(await json())));
        if (id === "quote" && !action) return reply(res, await services.transfers.quote(session, transferInput(await json())));
        if (action === "settlement") return reply(res, await services.settlement.prepare(session, id, revisedWallet(await json())));
        if (action === "accept" || action === "approve" || action === "reject" || action === "cancel") {
          return reply(res, await services.transfers.change(session, id,
            action.toUpperCase() as "ACCEPT" | "APPROVE" | "REJECT" | "CANCEL"));
        }
      }
      if (group === "transactions" && id && action === "witnesses") {
        return reply(res, await services.transactions.submitWitnesses(session, {
          sessionId: id, witnessesCbor: string(await json(), "witnessesCbor"),
        }));
      }
      throw missing();
    } catch (error) {
      const protocolError = error instanceof ProtocolErrorImpl ? error
        : error instanceof URIError ? invalid()
        : new ProtocolErrorImpl("UNKNOWN", "Protocol operation failed", false);
      res.statusCode = statusCodes[protocolError.code];
      reply(res, {
        code: protocolError.code, message: protocolError.message,
        retryable: protocolError.retryable, fieldErrors: protocolError.fieldErrors,
      });
    }
  });
}

function reply(res: ServerResponse, result: unknown) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(result));
}

async function readBody(req: IncomingMessage, limit: number) {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > limit) { req.resume(); throw invalid(); }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readJson(req: IncomingMessage): Promise<JsonRecord> {
  if (req.headers["content-type"]?.split(";")[0] !== "application/json") throw invalid();
  try { return object(JSON.parse((await readBody(req, 1024 * 1024)).toString("utf8"))); }
  catch { throw invalid(); }
}

function object(value: unknown): JsonRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid();
  return value as JsonRecord;
}

function string(data: JsonRecord, key: string): string {
  const value = data[key];
  if (typeof value !== "string") throw invalid();
  return value;
}

function array(data: JsonRecord, key: string): unknown[] {
  const value = data[key];
  if (!Array.isArray(value) || value.length > 512) throw invalid();
  return value;
}

function walletInput(data: JsonRecord) {
  const wallet = object(data.walletContext);
  const networkId = wallet.networkId;
  if (typeof networkId !== "number") throw invalid();
  const list = (key: string) => array(wallet, key).map((value) => {
    if (typeof value !== "string") throw invalid();
    return value;
  });
  return { walletContext: {
    networkId, changeAddress: string(wallet, "changeAddress"),
    usedAddresses: list("usedAddresses"), unusedAddresses: list("unusedAddresses"),
    utxos: list("utxos"), collateral: list("collateral"),
  } };
}

function revisedWallet(data: JsonRecord) {
  return { ...walletInput(data), expectedRevision: string(data, "expectedRevision") };
}

function transferInput(data: JsonRecord) {
  return {
    positionId: string(data, "positionId"), expectedRevision: string(data, "expectedRevision"),
    newBuyerAddress: string(data, "newBuyerAddress"), transferPrice: string(data, "transferPrice"),
  };
}

function offerInput(data: JsonRecord) {
  const transferFeeBps = data.transferFeeBps;
  if (typeof transferFeeBps !== "number") throw invalid();
  return {
    propertyReference: string(data, "propertyReference"), buyerAddress: string(data, "buyerAddress"),
    assetId: string(data, "assetId"), totalPrice: string(data, "totalPrice"),
    downPayment: string(data, "downPayment"), contractDocumentId: string(data, "contractDocumentId"),
    transferFeeBps, installments: array(data, "installments").map((term) => {
      const item = object(term);
      return { amount: string(item, "amount"), dueDate: string(item, "dueDate") };
    }),
  };
}

function invalid() { return new ProtocolErrorImpl("INVALID_INPUT", "Invalid request", false); }
function missing() { return new ProtocolErrorImpl("NOT_FOUND", "Route not found", false); }
