import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "./helpers";

const read = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8");
const skill = read("address-pr-feedback/SKILL.md");
const github = read("address-pr-feedback/references/gh-api-examples.md");
const readme = read("README.md").split("### address-pr-feedback")[1].split("### code-review")[0];
const changes = read("CHANGELOG.md")
  .split("\n")
  .filter((line) => line.includes("address-pr-feedback"));

// These tests read the shipped Markdown. They check table order, table cells and
// wording. They do not show how an agent behaves when it follows the skill.
function rows(header: string) {
  const table = skill.slice(skill.indexOf(`| ${header} |`)).split("\n\n")[0];
  return table
    .split("\n")
    .slice(2)
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
}

function routes(...available: string[]) {
  return rows("Capability").map(([, tools, fallback]) => {
    const required = [...tools.matchAll(/`(\w+)`/g)].map((match) => match[1]);
    const supported = required.length > 0 && required.every((tool) => available.includes(tool));
    return supported ? required.join(",") : fallback.replaceAll("`", "");
  });
}

function decide(...facts: string[]) {
  return rows("Condition").find(([condition]) => condition === "Otherwise" || facts.includes(condition))?.[2];
}

// The rows whose "How to recognize it" cell matches a pattern.
function recognizedBy(pattern: RegExp) {
  return rows("Condition")
    .filter(([, recognize]) => pattern.test(recognize))
    .map(([condition, , action]) => `${condition}: ${action}`);
}

// The single line of the skill that starts with the given text.
function line(start: string) {
  const matches = skill.split("\n").filter((text) => text.startsWith(start));
  expect(matches).toHaveLength(1);
  return matches[0];
}

describe("address-pr-feedback", () => {
  it("does not mention the old timer or timestamp rechecks as instructions", () => {
    for (const doc of [skill, github, readme, ...changes]) {
      expect(doc).not.toMatch(
        /sleep\s+\d|\b(?:5|15) (?:quiet )?minutes|quiet_since|last_fetch_at|\?since=|--watch|schedule_task/i,
      );
    }
  });

  it("capability table names a T3 tool or a gh fallback for each operation", () => {
    const watch = ["list_thread_pull_requests", "watch_pull_request", "unwatch_pull_request"];
    const reviewers = "gh pr view --json reviewRequests";
    const fallback = ["gh pr view and paginated gh api", "gh pr view", reviewers, "gh api"];
    expect(routes("link_pull_request", ...watch)).toEqual([...fallback, watch.join(",")]);
    expect(routes()).toEqual([...fallback, "Single pass"]);
    const [read, list, respond] = ["pull_request_read", "pull_request_list", "pull_request_respond"];
    expect(routes(read, list, respond, ...watch)).toEqual([read, list, reviewers, respond, watch.join(",")]);
    expect(github).toContain("T3 still links");
    expect(github).toContain("headRefOid");
    expect(github).toContain("reviews --paginate");
  });

  it("decision table row order puts stops first, then feedback, then blockers, then waits", () => {
    for (const stop of ["Exit", "Single pass complete"]) {
      expect(decide(stop, "Feedback", "Checks pending")).toBe("Finish");
      expect(decide(stop, "Review pending")).toBe("Finish");
    }
    expect(decide("Feedback", "Blocked")).toBe("Process");
    expect(decide("Feedback", "Checks pending", "Review pending")).toBe("Process");
    expect(decide("Blocked", "Checks pending")).toBe("Finish");
    expect(decide("Blocked", "Review pending")).toBe("Finish");
    expect(decide("Checks pending")).toBe("Wait");
    expect(decide("Review pending")).toBe("Wait");
    expect(decide()).toBe("Finish");
  });

  it("decision table counts every check when none is required", () => {
    expect(recognizedBy(/none is required, any check/)).toEqual(["Checks pending: Wait"]);
    expect(skill).not.toContain("no required-pass event");
  });

  it("decision table lists each review state in one row, and failed checks only as repairs", () => {
    expect(recognizedBy(/REVIEW_REQUIRED/)).toEqual(["Review pending: Wait"]);
    expect(recognizedBy(/CHANGES_REQUESTED/)).toEqual(["Review pending: Wait"]);
    expect(recognizedBy(/requested reviewer/)).toEqual(["Review pending: Wait"]);
    expect(recognizedBy(/failed check/)).toEqual(["Feedback: Process"]);
    expect(recognizedBy(/needing a human/)).toEqual([]);
    expect(line("**Failed checks.**")).toContain("only rule");
  });

  it("resolved-thread filter is decided from the thread and not from this run", () => {
    const filter = line("- **Already resolved**");
    expect(filter).toContain("someone other than the PR author or operator commented after the operator's last reply");
    for (const doc of [skill, github]) {
      expect(doc).not.toMatch(/resolved (?:earlier in the|by this) run|threads? (?:this skill|this run) resolved/);
    }
    const rebuild = line("**Fresh run on a PR the operator already answered.**");
    expect(rebuild).toContain("`decisions`");
    expect(rebuild).toContain("raise count");
  });

  it("first wait asks for a read between registering the watch and ending the turn", () => {
    expect(line("- **First wait**")).toMatch(/`watch_pull_request\(.*one more Step 2 read.*end the turn/);
    expect(skill).not.toContain("without another tool call");
  });

  it("changelog and README state that the recheck loop is gone and reruns are manual", () => {
    const removed = changes.find((entry) => entry.includes("Removed the 5-minute recheck loop"));
    for (const doc of [removed, readme]) {
      expect(doc).toContain("5-minute recheck loop");
      expect(doc).toMatch(/[Oo]utside T3 Code,? the skill does one pass/);
      expect(doc).toMatch(/by hand/);
    }
  });

  it("contains the phrases for watch ownership, the ledger, the pass cap and merge authority", () => {
    for (const phrase of [
      "includeResolved: true",
      "seen_ids",
      "Never replay from an empty ledger",
      "ten completed passes",
      "leave it open for Step 7",
      "wasWatching",
      "watching: false",
      "unwatch_pull_request({url})",
      "Leave pre-existing watches",
      "the only case for calling `watch_pull_request` on a wake",
      "A wake never authorizes",
    ]) {
      expect(skill).toContain(phrase);
    }
  });
});
