import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { JsonRepository } from "../store/jsonRepository.js";
import { emptyProtocolState, type ProtocolState } from "../store/schema.js";
import {
  ChallengeService,
  type Cip30Verifier,
  type Cip30Verification,
} from "./challenges.js";
import { SessionService } from "./sessions.js";

const addressHex =
  "0097cab94302b6d471d54db7052335dbfcf980f8dfc924dd1777ee784a18987c1612069d4080a0eb247820cb987fea81bddeaafdd41f996281";
const address =
  "addr_test1qztu4w2rq2mdguw4fkms2ge4m070nq8cmlyjfhghwlh8sjscnp7pvysxn4qgpg8ty3uzpjuc0l4gr0w74t7ag8uev2qs62ewkr";

describe("ChallengeService", () => {
  let now: Date;
  let repository: JsonRepository<ProtocolState>;
  let verify: ReturnType<typeof vi.fn<(input: Cip30Verification) => boolean>>;
  let service: ChallengeService;

  beforeEach(async () => {
    now = new Date("2026-12-12T12:00:00.000Z");
    const directory = await mkdtemp(join(tmpdir(), "protocol-challenges-"));
    repository = new JsonRepository(join(directory, "state.json"), emptyProtocolState);
    verify = vi.fn(() => true);
    const verifier: Cip30Verifier = { verify };
    const sessions = new SessionService(repository, { now: () => now });
    service = new ChallengeService(repository, sessions, verifier, {
      origin: "https://cedomipozo.example",
      now: () => now,
      ttlMs: 60_000,
    });
  });

  it("creates unique, domain-bound one-time payloads for a Preprod address", async () => {
    const first = await service.requestChallenge(addressHex, 0);
    const second = await service.requestChallenge(addressHex.toUpperCase(), 0);

    expect(first.id).not.toBe(second.id);
    expect(first.addressHex).toBe(addressHex);
    const payload = Buffer.from(first.payloadHex, "hex").toString("utf8");
    expect(payload).toContain("cedo-mi-pozo-auth-v1");
    expect(payload).toContain("origin:https://cedomipozo.example");
    expect(payload).toContain("network:preprod");
    expect(payload).toContain(`address:${addressHex}`);
    expect(payload).toContain(`challenge:${first.id}`);
  });

  it("rejects mainnet, malformed, reward, and script addresses", async () => {
    await expect(service.requestChallenge(addressHex, 1)).rejects.toMatchObject({
      code: "WRONG_NETWORK",
    });
    await expect(service.requestChallenge("xyz", 0)).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    await expect(
      service.requestChallenge(`e0${addressHex.slice(2, 58)}`, 0),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(
      service.requestChallenge(`10${addressHex.slice(2)}`, 0),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });

  it("verifies the stored payload and address, then rejects replay", async () => {
    const challenge = await service.requestChallenge(addressHex, 0);
    const result = await service.verifyChallenge({
      challengeId: challenge.id,
      signature: "aa",
      key: "bb",
    });

    expect(result.session.address).toBe(address);
    expect(result.session.paymentKeyHash).toBe(
      "97cab94302b6d471d54db7052335dbfcf980f8dfc924dd1777ee784a",
    );
    expect(verify).toHaveBeenCalledWith({
      signature: "aa",
      key: "bb",
      message: Buffer.from(challenge.payloadHex, "hex").toString("utf8"),
      address,
    });
    await expect(
      service.verifyChallenge({
        challengeId: challenge.id,
        signature: "aa",
        key: "bb",
      }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("rejects expired challenges and invalid signatures", async () => {
    const expired = await service.requestChallenge(addressHex, 0);
    now = new Date(now.getTime() + 60_001);
    await expect(
      service.verifyChallenge({ challengeId: expired.id, signature: "aa", key: "bb" }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });

    now = new Date("2026-12-12T12:00:00.000Z");
    const invalid = await service.requestChallenge(addressHex, 0);
    verify.mockReturnValue(false);
    await expect(
      service.verifyChallenge({ challengeId: invalid.id, signature: "aa", key: "bb" }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("allows only one concurrent verification of a challenge", async () => {
    const challenge = await service.requestChallenge(addressHex, 0);
    const input = { challengeId: challenge.id, signature: "aa", key: "bb" };
    const results = await Promise.allSettled([
      service.verifyChallenge(input),
      service.verifyChallenge(input),
    ]);

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(results.filter(({ status }) => status === "rejected")).toHaveLength(1);
  });
});
