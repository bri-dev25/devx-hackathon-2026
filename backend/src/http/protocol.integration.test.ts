import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { expect, it } from "vitest";
import { payerSnapshotFromWalletContext, validatePayerSnapshotOnChain } from "devx-hackathon-2026-off-chain";
import { clearChainReadCache, createProvider, topupOnDevnet, waitForTx } from "devx-hackathon-2026-off-chain/node";
import { MeshWallet } from "@meshsdk/core";
import { toTxUnspentOutput } from "@meshsdk/core-cst";
import { HttpProtocolSDK } from "../../../sdk/httpProtocolSdk";
import type { TransactionSession } from "devx-hackathon-2026-sdk/types";
import { wireProtocolServer } from "../main.js";
import { currentPositionOutput, matchesPositionOutput } from "../chain/positionRepository.js";
import type { ProtocolState } from "../store/schema.js";
import type { StoredTransactionSession } from "../transactions/sessionService.js";

const indexerUrl = process.env.INDEXER_URL;
const origin = "http://localhost:5173";

it.runIf(Boolean(indexerUrl))("activates, pays and transfers a position over HTTP on Yaci", async () => {
  const providerConfig = { kind: "yaci" as const, url: indexerUrl!, adminUrl: process.env.YACI_ADMIN_URL };
  const provider = createProvider(providerConfig);
  const submit = provider.submitTx.bind(provider);
  let submissionDiagnostic = "";
  provider.submitTx = async (cbor) => {
    submissionDiagnostic = "";
    try {
      return await submit(cbor);
    } catch (error) {
      // Yaci runs on localhost. Keep diagnostic output limited to ledger
      // rejection tags and HTTP status, without dumping request data.
      const message = typeof error === "string" ? error : error instanceof Error ? error.message : "";
      const status = message.match(/"status"\s*:\s*(\d{3})/)?.[1];
      const tags = message.match(/\b[A-Z][A-Za-z]{5,64}\b/g)?.filter((word) => /[A-Z]/.test(word.slice(1)));
      submissionDiagnostic = [status && `HTTP ${status}`, ...new Set(tags)].filter(Boolean).join(", ");
      throw error;
    }
  };
  async function wallet() {
    const brewed = MeshWallet.brew();
    const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
    const result = new MeshWallet({
      key: { type: "mnemonic", words }, networkId: 0, fetcher: provider, submitter: provider,
    });
    await result.init();
    const address = await result.getChangeAddress();
    await topupOnDevnet(provider, address, "10");
    await topupOnDevnet(provider, address, "100");
    return { wallet: result, address };
  }
  const developer = await wallet();
  const buyer = await wallet();
  const successor = await wallet();
  for (const actor of [developer, buyer, successor]) {
    for (let attempt = 0; (await provider.fetchAddressUTxOs(actor.address)).length < 2; attempt++) {
      if (attempt === 60) throw new Error("Yaci faucet outputs were not indexed");
      await setTimeout(1_000);
    }
  }
  const directory = await mkdtemp(join(tmpdir(), "protocol-yaci-"));
  const server = wireProtocolServer({
    provider, dataDir: directory, validitySeconds: 90,
    frontendOrigin: origin, publicBaseUrl: "http://localhost",
    asset: { id: "lovelace", decimals: 6, symbol: "tADA" },
  });
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const socket = server.address();
    if (!socket || typeof socket === "string") throw new Error("Missing test listening address");
    const url = `http://127.0.0.1:${socket.port}`;
    async function connect(actor: typeof developer) {
      let cookie = "";
      const sdk = new HttpProtocolSDK(url, async (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("Origin", origin);
        if (cookie) headers.set("Cookie", cookie);
        const response = await fetch(input, { ...init, headers });
        cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
        return response;
      });
      const addressHex = await actor.wallet.getChangeAddressHex();
      const challenge = await sdk.requestAuthChallenge(addressHex, 0);
      const signature = await actor.wallet.signData(challenge.payloadHex, actor.address);
      expect(await sdk.verifyAuth({ challengeId: challenge.id, ...signature })).toMatchObject({ address: actor.address });
      return {
        sdk, ...actor,
        context: async () => {
          clearChainReadCache(provider);
          const outputs = await provider.fetchAddressUTxOs(actor.address);
          const collateral = outputs.filter((entry) =>
            entry.output.amount.length === 1 && entry.output.amount[0]?.unit === "lovelace" &&
            BigInt(entry.output.amount[0].quantity) >= 5_000_000n,
          ).sort((left, right) => Number(BigInt(left.output.amount[0].quantity) - BigInt(right.output.amount[0].quantity)))[0];
          if (!collateral) throw new Error("Yaci did not index a collateral output for the test wallet");
          const context = {
            networkId: 0, changeAddress: addressHex, usedAddresses: [addressHex], unusedAddresses: [],
            utxos: outputs.map((entry) => toTxUnspentOutput(entry).toCbor()),
            collateral: [toTxUnspentOutput(collateral).toCbor()],
          };
          await validatePayerSnapshotOnChain(payerSnapshotFromWalletContext(context, actor.address), provider);
          return context;
        },
      };
    }
    const issuer = await connect(developer);
    const holder = await connect(buyer);
    const newHolder = await connect(successor);
    async function sign(session: TransactionSession, signers: (typeof issuer)[]) {
      for (const actor of signers) {
        const view = await actor.sdk.getTransactionSession(session.id);
        expect(view.canSign).toBe(true);
        const witnessesCbor = await actor.wallet.signTxWitnesses(
          view.unsignedTxCbor!, view.requiredSignatures
            .filter(({ address }) => address === actor.address).map(({ paymentKeyHash }) => paymentKeyHash),
        );
        try {
          await actor.sdk.submitWitnesses({ sessionId: session.id, witnessesCbor });
        } catch (error) {
          const current = await actor.sdk.getTransactionSession(session.id);
          if (current.status !== "SUBMISSION_UNKNOWN" && current.status !== "CONFIRMED") throw error;
        }
      }
      const actor = signers[0];
      try {
        await waitForTx(provider, session.txBodyHash, session.feePayerAddress, 30_000);
      } catch (error) {
        throw new Error(
          `${session.kind} did not confirm after submission (${submissionDiagnostic || "no ledger diagnostic"}).`,
          { cause: error },
        );
      }
      for (let attempt = 0; attempt < 30; attempt++) {
        if ((await actor.sdk.getTransactionSession(session.id)).status === "CONFIRMED") {
          clearChainReadCache(provider);
          return;
        }
        await setTimeout(1_000);
      }
      const state = JSON.parse(await readFile(join(directory, "state.json"), "utf8")) as ProtocolState;
      const stored = state.transactionSessions[session.id] as StoredTransactionSession;
      const expected = (stored.activation ?? stored.continuation)?.output;
      const tx = await provider.fetchTxInfo(session.txBodyHash);
      const output = expected && await currentPositionOutput(provider, expected);
      const fields = {
        kind: session.kind,
        expectedOutput: Boolean(expected),
        indexedOutput: Boolean(output),
        addressOutputCount: expected && (await provider.fetchAddressUTxOs(expected.address)).length,
        inlineDatum: Boolean(output?.output.plutusData),
        matchingOutput: Boolean(expected && matchesPositionOutput(output, expected, session.txBodyHash)),
        block: Boolean(tx.block),
        validContract: tx.validContract,
        blockTimeType: tx.block ? typeof (await provider.fetchBlockInfo(tx.block)).time : null,
      };
      throw new Error(`Position output was not reconciled (${JSON.stringify(fields)})`);
    }
    const doc = await issuer.sdk.uploadDocument(new File(["agreement"], "agreement.txt"));
    await expect(newHolder.sdk.getDocumentUrl(doc.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const offer = await issuer.sdk.createOffer({
      propertyReference: "Test unit", buyerAddress: holder.address, assetId: "lovelace",
      totalPrice: "10000000", downPayment: "4000000", contractDocumentId: doc.id,
      installments: [{ amount: "3000000", dueDate: "2027-01-01" }, { amount: "3000000", dueDate: "2027-02-01" }],
      transferFeeBps: 500,
    });
    await sign(await holder.sdk.prepareActivation(offer.id, { walletContext: await holder.context() }), [holder, issuer]);
    const initial = await holder.sdk.getPosition(offer.id);
    await sign(await holder.sdk.prepareInstallmentPayment(initial.id, {
      expectedRevision: initial.revision, walletContext: await holder.context(),
    }), [holder]);
    const paid = await holder.sdk.getPosition(initial.id);
    expect(paid).toMatchObject({ paidInstallments: 1, outstandingAmount: "3000000" });
    await expect(holder.sdk.prepareInstallmentPayment(initial.id, {
      expectedRevision: initial.revision, walletContext: await holder.context(),
    })).rejects.toMatchObject({ code: "STALE_STATE" });
    const transfer = await holder.sdk.createTransferRequest({
      positionId: initial.id, expectedRevision: paid.revision, newBuyerAddress: newHolder.address,
      transferPrice: "40000000",
    });
    await newHolder.sdk.acceptTransfer(transfer.id);
    await issuer.sdk.approveTransfer(transfer.id);
    await sign(await newHolder.sdk.prepareTransfer(transfer.id, {
      expectedRevision: paid.revision, walletContext: await newHolder.context(),
    }), [newHolder, holder, issuer]);
    const transferred = await newHolder.sdk.getPosition(initial.id);
    expect(transferred).toMatchObject({ holderAddress: newHolder.address, outstandingAmount: "3000000" });
    await sign(await newHolder.sdk.prepareInstallmentPayment(initial.id, {
      expectedRevision: transferred.revision, walletContext: await newHolder.context(),
    }), [newHolder]);
    expect(await newHolder.sdk.getPosition(initial.id)).toMatchObject({ status: "PAID_OFF", outstandingAmount: "0" });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  }
}, 600_000);
