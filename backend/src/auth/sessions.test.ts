import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { beforeEach, describe, expect, it } from "vitest";

import { ProtocolErrorImpl } from "../errors.js";
import { JsonRepository } from "../store/jsonRepository.js";
import { emptyProtocolState, type ProtocolState } from "../store/schema.js";
import { SessionService } from "./sessions.js";

const identity = {
  address:
    "addr_test1qztu4w2rq2mdguw4fkms2ge4m070nq8cmlyjfhghwlh8sjscnp7pvysxn4qgpg8ty3uzpjuc0l4gr0w74t7ag8uev2qs62ewkr",
  paymentKeyHash: "97cab94302b6d471d54db7052335dbfcf980f8dfc924dd1777ee784a",
};

describe("SessionService", () => {
  let now: Date;
  let repository: JsonRepository<ProtocolState>;
  let service: SessionService;

  beforeEach(async () => {
    now = new Date("2026-12-12T12:00:00.000Z");
    const directory = await mkdtemp(join(tmpdir(), "protocol-sessions-"));
    repository = new JsonRepository(join(directory, "state.json"), emptyProtocolState);
    service = new SessionService(repository, {
      now: () => now,
      ttlMs: 60_000,
    });
  });

  it("issues an opaque credential and persists only its digest", async () => {
    const issued = await service.issue(identity);

    expect(issued.session).toEqual({
      userId: `user_${identity.paymentKeyHash}`,
      ...identity,
      network: "PREPROD",
    });
    expect(await service.requireSession(issued.token)).toEqual(issued.session);

    const persisted = JSON.stringify(await repository.read());
    expect(persisted).not.toContain(issued.token);
  });

  it("rejects expired, unknown, and logged-out credentials", async () => {
    const issued = await service.issue(identity);
    await service.logout(issued.token);
    await expect(service.requireSession(issued.token)).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    } satisfies Partial<ProtocolErrorImpl>);

    const expiring = await service.issue(identity);
    now = new Date(now.getTime() + 60_001);
    await expect(service.requireSession(expiring.token)).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    await expect(service.requireSession("unknown")).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });
});
