import { mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { beforeEach, describe, expect, it } from "vitest";

import type { Session } from "devx-hackathon-2026-sdk/types";

import { JsonRepository } from "../store/jsonRepository.js";
import { emptyProtocolState, type ProtocolState } from "../store/schema.js";
import { DocumentService } from "./service.js";

const owner: Session = {
  userId: "user_owner",
  address: "addr_test1owner",
  paymentKeyHash: "11".repeat(28),
  network: "PREPROD",
};
const participant: Session = {
  userId: "user_participant",
  address: "addr_test1participant",
  paymentKeyHash: "22".repeat(28),
  network: "PREPROD",
};

describe("DocumentService", () => {
  let service: DocumentService;
  let documentDirectory: string;

  beforeEach(async () => {
    const directory = await mkdtemp(join(tmpdir(), "protocol-documents-"));
    documentDirectory = join(directory, "documents");
    const repository = new JsonRepository<ProtocolState>(
      join(directory, "state.json"),
      emptyProtocolState,
    );
    service = new DocumentService(repository, documentDirectory);
  });

  it("hashes exact bytes and deduplicates physical content without merging ACLs", async () => {
    const bytes = Buffer.from([0, 255, 1, 2, 13, 10]);
    const first = await service.upload(owner, { name: "contract.pdf", bytes });
    const second = await service.upload(participant, {
      name: "copy.pdf",
      bytes,
    });

    expect(first.sha256).toBe(
      "5ab49696136317c6bce4fba9867da23767734f16840d021ceebfe7c4323aa36c",
    );
    expect(second.id).not.toBe(first.id);
    expect(second.sha256).toBe(first.sha256);
    expect(await readdir(documentDirectory)).toEqual([first.sha256]);
    expect(await readFile(join(documentDirectory, first.sha256))).toEqual(bytes);
    await expect(service.read(owner, second.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects traversal-like filenames", async () => {
    for (const name of ["../secret.pdf", "folder/file.pdf", "folder\\file.pdf", "..", "."] ) {
      await expect(
        service.upload(owner, { name, bytes: Buffer.from("x") }),
      ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    }
  });

  it("requires explicit participant authorization", async () => {
    const document = await service.upload(owner, {
      name: "contract.pdf",
      bytes: Buffer.from("private"),
    });
    await expect(service.read(participant, document.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    await service.grantAccess(owner, document.id, participant.address);
    const result = await service.read(participant, document.id);
    expect(result.document).toEqual(document);
    expect(result.bytes.toString("utf8")).toBe("private");
    await expect(
      service.grantAccess(participant, document.id, "addr_test1other"),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
