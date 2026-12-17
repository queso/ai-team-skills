#!/usr/bin/env node

// Blinds candidate plans for plan-council.
//
// Usage: node blind.mjs <run-dir> <seat>=<plan-path> <seat>=<plan-path> [...] [--seed <integer>]
//
// Writes into <run-dir>:
//   A.md, B.md, ...        the plans, copied verbatim, in shuffled order
//   packet-<seat>.md       every plan except that seat's own, each under its letter heading
//   key.json               letter to seat mapping (the lead opens it only after scoring)
//
// Plan text is never edited. If a plan names a model or provider in its first lines, or names its own
// folder (cand-<n>) or .plan-council/, a warning goes to stderr with the letter and line number only,
// so the warning does not reveal the author.

import { randomInt } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SEAT_NAME = /^[A-Za-z0-9._-]+$/;
const IDENTITY_TERMS =
  /\b(claude|fable|opus|sonnet|haiku|anthropic|gpt|astra|openai|codex|gemini|neon|google|antigravity)\b/i;
const OWN_PATH_TERMS = /\bcand-\d+\b|\.plan-council\//i;
const IDENTITY_SCAN_LINES = 10;

function fail(message, code = 1) {
  process.stderr.write(`blind.mjs: ${message}\n`);
  process.exit(code);
}

function usage(message) {
  fail(`${message}\nusage: node blind.mjs <run-dir> <seat>=<plan-path> <seat>=<plan-path> [...] [--seed <integer>]`, 2);
}

/** Small seeded generator (mulberry32) so tests can fix the shuffle. */
function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function parseArgs(argv) {
  const positional = [];
  let seed;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    let raw;
    if (arg === "--seed") {
      raw = argv[++i];
    } else if (arg.startsWith("--seed=")) {
      raw = arg.slice("--seed=".length);
    } else if (arg.startsWith("--")) {
      usage(`unknown option ${arg}`);
    } else {
      positional.push(arg);
      continue;
    }
    if (raw === undefined || !/^-?\d+$/.test(raw)) usage("--seed needs an integer");
    seed = Number(raw);
  }
  const [runDir, ...pairs] = positional;
  if (!runDir) usage("missing run directory");
  if (pairs.length < 2) usage("need at least two seat=path pairs");
  const seats = pairs.map((pair) => {
    const eq = pair.indexOf("=");
    if (eq <= 0 || eq === pair.length - 1) usage(`bad pair "${pair}", expected seat=path`);
    return { seat: pair.slice(0, eq), path: pair.slice(eq + 1) };
  });
  return { runDir, seats, seed };
}

function main() {
  const { runDir, seats, seed } = parseArgs(process.argv.slice(2));

  if (!existsSync(runDir) || !statSync(runDir).isDirectory()) fail(`run directory not found: ${runDir}`);
  if (seats.length > 26) fail("more than 26 seats");

  const seen = new Set();
  for (const { seat } of seats) {
    if (!SEAT_NAME.test(seat)) fail(`seat name "${seat}" may only use letters, digits, dot, underscore and hyphen`);
    if (seen.has(seat)) fail(`seat "${seat}" given twice`);
    seen.add(seat);
  }

  // Validate every input before writing anything.
  const plans = new Map();
  for (const { seat, path } of seats) {
    if (!existsSync(path) || !statSync(path).isFile()) fail(`plan file for seat "${seat}" not found: ${path}`);
    const text = readFileSync(path, "utf-8");
    if (text.trim() === "") fail(`plan file for seat "${seat}" is empty: ${path}`);
    plans.set(seat, text);
  }
  if (existsSync(join(runDir, "key.json"))) {
    fail(`${join(runDir, "key.json")} already exists; use a new run directory for another round`);
  }

  const usedSeed = seed ?? randomInt(0, 2 ** 31);
  const order = shuffle(
    seats.map((s) => s.seat),
    makeRandom(usedSeed),
  );
  const letters = order.map((_, i) => String.fromCharCode(65 + i));
  const letterOf = new Map(order.map((seat, i) => [seat, letters[i]]));

  const written = [];
  const write = (name, content) => {
    writeFileSync(join(runDir, name), content);
    written.push(name);
  };

  for (const [i, seat] of order.entries()) {
    write(`${letters[i]}.md`, plans.get(seat));
  }

  for (const { seat } of seats) {
    const parts = order
      .map((other, i) => ({ other, letter: letters[i] }))
      .filter(({ other }) => other !== seat)
      .map(({ other, letter }) => `# Plan ${letter}\n\n${plans.get(other).trimEnd()}\n`);
    write(`packet-${seat}.md`, `${parts.join("\n---\n\n")}`);
  }

  const key = { seed: usedSeed, letters: Object.fromEntries(order.map((seat, i) => [letters[i], seat])) };
  write("key.json", `${JSON.stringify(key, null, 2)}\n`);

  for (const [seat, text] of plans) {
    const lines = text.split("\n").slice(0, IDENTITY_SCAN_LINES);
    const seatPattern = new RegExp(`\\b${seat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    const hit = lines.findIndex((line) => IDENTITY_TERMS.test(line) || seatPattern.test(line));
    if (hit !== -1) {
      process.stderr.write(
        `warning: plan ${letterOf.get(seat)} names a model or provider on line ${hit + 1}; plan text was left unchanged\n`,
      );
    }
    // The whole plan is scanned for its own path: the first run named its folder on line 14.
    const pathHit = text.split("\n").findIndex((line) => OWN_PATH_TERMS.test(line));
    if (pathHit !== -1) {
      process.stderr.write(
        `warning: plan ${letterOf.get(seat)} names its own folder or path on line ${pathHit + 1}; plan text was left unchanged\n`,
      );
    }
  }

  process.stdout.write(`wrote ${written.join(", ")}\nDo not open key.json until the plans are scored.\n`);
}

main();
