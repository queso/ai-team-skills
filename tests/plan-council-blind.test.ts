import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REPO_ROOT } from "./helpers";

const SCRIPT = join(REPO_ROOT, "plan-council", "scripts", "blind.mjs");

let sandbox: string;
let runDir: string;

/** A marker that does not contain the seat name, so a plan body never trips the identity warning. */
function marker(seat: string): string {
  return `MARK-${[...seat].map((c) => c.charCodeAt(0)).join("")}`;
}

function planPath(seat: string): string {
  return join(sandbox, `${seat}-plan.md`);
}

/** Writes one plan per seat whose text carries a unique marker, and returns the seat=path args. */
function makePlans(seats: string[]): string[] {
  return seats.map((seat) => {
    writeFileSync(planPath(seat), `# Plan\n\n${marker(seat)}\n\nSplit into two issues.\n`);
    return `${seat}=${planPath(seat)}`;
  });
}

function run(args: string[]) {
  return spawnSync("node", [SCRIPT, ...args], { encoding: "utf-8" });
}

function readKey(): { seed: number; letters: Record<string, string> } {
  return JSON.parse(readFileSync(join(runDir, "key.json"), "utf-8"));
}

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), "plan-council-"));
  runDir = join(sandbox, "run");
  mkdirSync(runDir);
});

afterEach(() => {
  rmSync(sandbox, { recursive: true, force: true });
});

describe("blind.mjs", () => {
  for (const seats of [
    ["fable", "astra"],
    ["fable", "astra", "neon"],
  ]) {
    describe(`${seats.length} seats`, () => {
      it("writes one lettered plan per seat, one packet per seat, and a key", () => {
        const result = run([runDir, ...makePlans(seats), "--seed", "7"]);
        expect(result.status).toBe(0);

        const letters = seats.map((_, i) => String.fromCharCode(65 + i));
        for (const letter of letters) expect(existsSync(join(runDir, `${letter}.md`))).toBe(true);
        expect(existsSync(join(runDir, `${String.fromCharCode(65 + seats.length)}.md`))).toBe(false);
        for (const seat of seats) expect(existsSync(join(runDir, `packet-${seat}.md`))).toBe(true);
        expect(Object.keys(readKey().letters).sort()).toEqual(letters);
        expect(Object.values(readKey().letters).sort()).toEqual([...seats].sort());
      });

      it("key maps each letter to the seat whose plan the file holds, byte for byte", () => {
        run([runDir, ...makePlans(seats), "--seed", "3"]);
        for (const [letter, seat] of Object.entries(readKey().letters)) {
          expect(readFileSync(join(runDir, `${letter}.md`), "utf-8")).toBe(readFileSync(planPath(seat), "utf-8"));
        }
      });

      it("each packet holds every other seat's plan under its letter and never the seat's own", () => {
        run([runDir, ...makePlans(seats), "--seed", "11"]);
        const { letters } = readKey();
        for (const seat of seats) {
          const packet = readFileSync(join(runDir, `packet-${seat}.md`), "utf-8");
          for (const [letter, owner] of Object.entries(letters)) {
            if (owner === seat) {
              expect(packet).not.toContain(`${marker(owner)}`);
              expect(packet).not.toContain(`# Plan ${letter}\n`);
            } else {
              expect(packet).toContain(`# Plan ${letter}\n\n# Plan\n\n${marker(owner)}`);
            }
          }
        }
      });

      it("packets and plan files never contain a seat name outside the plan text", () => {
        run([runDir, ...makePlans(seats), "--seed", "5"]);
        for (const seat of seats) {
          const packet = readFileSync(join(runDir, `packet-${seat}.md`), "utf-8");
          const withoutMarkers = packet.replaceAll(/MARK-\d+/g, "");
          for (const name of seats) expect(withoutMarkers).not.toContain(name);
        }
      });
    });
  }

  it("is deterministic for a given seed and shuffles across seeds", () => {
    const args = makePlans(["fable", "astra", "neon"]);
    const orders = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const dir = join(sandbox, `run-${seed}`);
      mkdirSync(dir);
      run([dir, ...args, "--seed", String(seed)]);
      const again = join(sandbox, `again-${seed}`);
      mkdirSync(again);
      run([again, ...args, `--seed=${seed}`]);
      const first = readFileSync(join(dir, "key.json"), "utf-8");
      expect(readFileSync(join(again, "key.json"), "utf-8")).toBe(first);
      orders.add(JSON.stringify(JSON.parse(first).letters));
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it("does not print the letter to seat mapping", () => {
    const result = run([runDir, ...makePlans(["fable", "astra"]), "--seed", "2"]);
    expect(result.stdout).not.toContain("seed");
    expect(result.stdout).not.toMatch(/[AB]\s*[=:>]/);
  });

  it("fails with a clear message and a non-zero exit when a plan file is missing, writing nothing", () => {
    const args = makePlans(["fable", "astra"]);
    rmSync(planPath("astra"));
    const result = run([runDir, ...args, "--seed", "1"]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('plan file for seat "astra" not found');
    expect(existsSync(join(runDir, "key.json"))).toBe(false);
    expect(existsSync(join(runDir, "A.md"))).toBe(false);
  });

  it("fails when a plan file is empty", () => {
    const args = makePlans(["fable", "astra"]);
    writeFileSync(planPath("astra"), "  \n");
    const result = run([runDir, ...args]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("is empty");
  });

  it("fails when the run directory does not exist", () => {
    const result = run([join(sandbox, "nope"), ...makePlans(["fable", "astra"])]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("run directory not found");
  });

  it("fails with a usage error for fewer than two seats", () => {
    const result = run([runDir, ...makePlans(["fable"])]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("at least two");
  });

  it("fails on a malformed pair, a duplicate seat and an unsafe seat name", () => {
    const [a, b] = makePlans(["fable", "astra"]);
    expect(run([runDir, a, "astra"]).status).toBe(2);
    expect(run([runDir, a, a]).stderr).toContain("given twice");
    expect(run([runDir, a, `../b=${planPath("astra")}`]).stderr).toContain("may only use");
    expect(run([runDir, a, b, "--seed", "x"]).status).toBe(2);
  });

  it("refuses to overwrite an earlier round in the same run directory", () => {
    const args = makePlans(["fable", "astra"]);
    expect(run([runDir, ...args]).status).toBe(0);
    const second = run([runDir, ...args]);
    expect(second.status).toBe(1);
    expect(second.stderr).toContain("already exists");
  });

  it("leaves plan text unchanged and warns by letter when a plan names a model near the top", () => {
    writeFileSync(planPath("fable"), "Written by Claude\n\n# Plan\n\nbody\n");
    writeFileSync(planPath("astra"), "# Plan\n\nbody\n");
    const result = run([runDir, `fable=${planPath("fable")}`, `astra=${planPath("astra")}`, "--seed", "4"]);
    expect(result.status).toBe(0);
    const { letters } = readKey();
    const letter = Object.keys(letters).find((l) => letters[l] === "fable");
    expect(result.stderr).toContain(`plan ${letter} names a model or provider on line 1`);
    expect(result.stderr).not.toContain("fable");
    expect(readFileSync(join(runDir, `${letter}.md`), "utf-8")).toBe("Written by Claude\n\n# Plan\n\nbody\n");
  });

  it("warns by letter when a plan names its own folder or the .plan-council directory near the top", () => {
    for (const line of ["Plan file: /tmp/run/cand-3/plan.md", "Saved to .plan-council/plan.md"]) {
      const dir = join(sandbox, `run-${line.length}`);
      mkdirSync(dir);
      writeFileSync(planPath("fable"), `${line}\n\n# Plan\n\nbody\n`);
      writeFileSync(planPath("astra"), "# Plan\n\nbody\n");
      const result = run([dir, `fable=${planPath("fable")}`, `astra=${planPath("astra")}`, "--seed", "4"]);
      expect(result.status).toBe(0);
      const letters = JSON.parse(readFileSync(join(dir, "key.json"), "utf-8")).letters;
      const letter = Object.keys(letters).find((l) => letters[l] === "fable");
      expect(result.stderr).toContain(`plan ${letter} names its own folder or path on line 1`);
      expect(result.stderr).not.toContain("fable");
      expect(readFileSync(join(dir, `${letter}.md`), "utf-8")).toBe(`${line}\n\n# Plan\n\nbody\n`);
    }
  });

  it("does not warn on a plan that names no model", () => {
    const result = run([runDir, ...makePlans(["fable", "astra"]), "--seed", "4"]);
    expect(result.stderr).toBe("");
  });
});
