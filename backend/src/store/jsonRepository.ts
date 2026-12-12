import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

export class JsonRepository<State> {
  private tail: Promise<void> = Promise.resolve();

  constructor(
    private readonly path: string,
    private readonly initialState: () => State,
  ) {}

  async read(): Promise<State> {
    await this.tail;
    return structuredClone(await this.readCurrent());
  }

  update<Result>(
    mutation: (state: State) => Result | Promise<Result>,
  ): Promise<Result> {
    const operation = this.tail.then(async () => {
      const state = structuredClone(await this.readCurrent());
      const result = await mutation(state);
      await this.writeAtomic(state);
      return result;
    });
    this.tail = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  }

  private async readCurrent(): Promise<State> {
    try {
      return JSON.parse(await readFile(this.path, "utf8")) as State;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return this.initialState();
      }
      if (error instanceof SyntaxError) {
        throw new Error(`Persisted protocol state is corrupt: ${error.message}`, {
          cause: error,
        });
      }
      throw error;
    }
  }

  private async writeAtomic(state: State): Promise<void> {
    const directory = dirname(this.path);
    await mkdir(directory, { recursive: true });
    const temporary = `${this.path}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, {
        encoding: "utf8",
        flag: "wx",
        mode: 0o600,
      });
      await rename(temporary, this.path);
    } catch (error) {
      await unlink(temporary).catch(() => undefined);
      throw error;
    }
  }
}
