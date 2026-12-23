import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Crash-safe checkpointing: state is written to a temp file and atomically
 * renamed over the previous checkpoint after every completed step, so a
 * killed process resumes from the last finished step and never repeats it.
 */
export class Checkpoint {
  constructor(file) {
    this.file = file;
    this.data = null;
  }

  async load(initial) {
    try {
      this.data = JSON.parse(await readFile(this.file, "utf8"));
      return { resumed: true, data: this.data };
    } catch {
      this.data = initial;
      await this.save();
      return { resumed: false, data: this.data };
    }
  }

  async save() {
    await mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp-${process.pid}`;
    await writeFile(tmp, JSON.stringify(this.data, null, 2) + "\n");
    await rename(tmp, this.file);
  }

  async step(id, fn) {
    if (this.data.completedSteps.includes(id)) {
      return { skipped: true, result: this.data.results[id] ?? null };
    }
    const result = await fn();
    this.data.completedSteps.push(id);
    this.data.results[id] = result;
    this.data.updatedAt = new Date().toISOString();
    await this.save();
    return { skipped: false, result };
  }
}
