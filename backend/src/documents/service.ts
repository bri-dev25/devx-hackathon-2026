import { createHash, randomUUID } from "node:crypto";
import { link, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

import type {
  DocumentRef,
  Session,
} from "devx-hackathon-2026-sdk/types";

import { ProtocolErrorImpl } from "../errors.js";
import type { JsonRepository } from "../store/jsonRepository.js";
import type { ProtocolState } from "../store/schema.js";

export type DocumentUpload = {
  name: string;
  bytes: Uint8Array;
};

type StoredDocument = DocumentRef & {
  ownerAddress: string;
  authorizedAddresses: string[];
  createdAt: string;
};

export function grantDocumentParticipant(state: ProtocolState, documentId: string, address: string): void {
  const document = state.documents[documentId] as StoredDocument | undefined;
  if (!document) throw notFound();
  if (!document.authorizedAddresses.includes(address)) document.authorizedAddresses.push(address);
}

export class DocumentService {
  constructor(
    private readonly repository: JsonRepository<ProtocolState>,
    private readonly directory: string,
  ) {}

  async upload(session: Session, upload: DocumentUpload): Promise<DocumentRef> {
    const name = validateFilename(upload.name);
    if (upload.bytes.byteLength === 0) {
      throw invalid("Document bytes must not be empty", "file");
    }
    const bytes = Buffer.from(upload.bytes);
    const sha256 = digest(bytes);
    await this.storeContent(sha256, bytes);

    const document: StoredDocument = {
      id: `doc_${randomUUID()}`,
      name,
      sha256,
      ownerAddress: session.address,
      authorizedAddresses: [session.address],
      createdAt: new Date().toISOString(),
    };
    await this.repository.update((state) => {
      state.documents[document.id] = document;
    });
    return toRef(document);
  }

  async get(session: Session, documentId: string): Promise<DocumentRef> {
    const document = await this.requireAuthorized(session, documentId);
    return toRef(document);
  }

  async read(
    session: Session,
    documentId: string,
  ): Promise<{ document: DocumentRef; bytes: Buffer }> {
    const document = await this.requireAuthorized(session, documentId);
    const bytes = await readFile(join(this.directory, document.sha256));
    if (digest(bytes) !== document.sha256) {
      throw new ProtocolErrorImpl(
        "UNAVAILABLE",
        "Stored document failed its integrity check",
        false,
      );
    }
    return { document: toRef(document), bytes };
  }

  async grantAccess(
    owner: Session,
    documentId: string,
    participantAddress: string,
  ): Promise<void> {
    await this.repository.update((state) => {
      this.grantAccessInState(state, owner, documentId, participantAddress);
    });
  }

  grantAccessInState(
    state: ProtocolState,
    owner: Session,
    documentId: string,
    participantAddress: string,
  ): void {
    const document = state.documents[documentId] as StoredDocument | undefined;
    if (!document) throw notFound();
    if (document.ownerAddress !== owner.address) throw forbidden();
    if (!document.authorizedAddresses.includes(participantAddress)) {
      document.authorizedAddresses.push(participantAddress);
    }
  }

  private async requireAuthorized(
    session: Session,
    documentId: string,
  ): Promise<StoredDocument> {
    const state = await this.repository.read();
    const document = state.documents[documentId] as StoredDocument | undefined;
    if (!document) throw notFound();
    if (!document.authorizedAddresses.includes(session.address)) throw forbidden();
    return document;
  }

  private async storeContent(sha256: string, bytes: Buffer): Promise<void> {
    await mkdir(this.directory, { recursive: true });
    const target = join(this.directory, sha256);
    const temporary = join(this.directory, `.${sha256}.${randomUUID()}.tmp`);
    await writeFile(temporary, bytes, { flag: "wx", mode: 0o600 });
    try {
      await link(temporary, target);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    } finally {
      await unlink(temporary).catch(() => undefined);
    }
  }
}

function validateFilename(value: string): string {
  const name = value.trim();
  if (
    name.length === 0 ||
    name.length > 255 ||
    name === "." ||
    name === ".." ||
    name.includes("\0") ||
    name.includes("/") ||
    name.includes("\\") ||
    basename(name) !== name
  ) {
    throw invalid("Document name must be a plain filename", "name");
  }
  return name;
}

function digest(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function toRef(document: StoredDocument): DocumentRef {
  return {
    id: document.id,
    name: document.name,
    sha256: document.sha256,
  };
}

function invalid(message: string, field: string): ProtocolErrorImpl {
  return new ProtocolErrorImpl("INVALID_INPUT", message, false, {
    [field]: message,
  });
}

function notFound(): ProtocolErrorImpl {
  return new ProtocolErrorImpl("NOT_FOUND", "Document not found", false);
}

function forbidden(): ProtocolErrorImpl {
  return new ProtocolErrorImpl("FORBIDDEN", "Document access denied", false);
}
