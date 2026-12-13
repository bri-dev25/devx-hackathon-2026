import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { JsonRepository } from "./jsonRepository.js";

type State = { counter: number; names: string[] };
const initial = (): State => ({ counter: 0, names: [] });

async function repositoryPath(): Promise<string> {
  return join(await mkdtemp(join(tmpdir(), "cedo-store-")), "state.json");
}

describe("JsonRepository", () => {
  it("persists state across repository instances", async () => {
    const path = await repositoryPath();
    const first = new JsonRepository(path, initial);
    await first.update((state) => {
      state.counter = 7;
      state.names.push("Ada");
    });

    const restarted = new JsonRepository(path, initial);
    await expect(restarted.read()).resolves.toEqual({ counter: 7, names: ["Ada"] });
  });

  it("serializes concurrent mutations without losing updates", async () => {
    const repository = new JsonRepository(await repositoryPath(), initial);
    await Promise.all(
      Array.from({ length: 40 }, (_, index) =>
        repository.update((state) => {
          state.counter += 1;
          state.names.push(String(index));
        }),
      ),
    );

    const state = await repository.read();
    expect(state.counter).toBe(40);
    expect(state.names).toHaveLength(40);
  });

  it("does not persist a mutation that throws", async () => {
    const path = await repositoryPath();
    const repository = new JsonRepository(path, initial);
    await repository.update((state) => {
      state.counter = 1;
    });

    await expect(
      repository.update((state) => {
        state.counter = 99;
        throw new Error("abort");
      }),
    ).rejects.toThrow("abort");
    expect(JSON.parse(await readFile(path, "utf8"))).toEqual({
      counter: 1,
      names: [],
    });
  });

  it("refuses corrupt persisted state instead of replacing it", async () => {
    const path = await repositoryPath();
    await writeFile(path, "{broken", "utf8");
    const repository = new JsonRepository(path, initial);

    await expect(repository.read()).rejects.toThrow(/corrupt/i);
    await expect(readFile(path, "utf8")).resolves.toBe("{broken");
  });
});
