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

// Exercise the shipped Markdown tables directly. Fixtures supply observations
// that an agent would extract from live tools. No forge or T3 calls.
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
    return required.every((tool) => available.includes(tool)) ? required.join(",") : fallback.replaceAll("`", "");
  });
}

function decide(...facts: string[]) {
  return rows("Condition").find(([condition]) => condition === "Otherwise" || facts.includes(condition))?.[2];
}

describe("address-pr-feedback", () => {
  it("removes timer and timestamp-based rechecks from all published guidance", () => {
    for (const doc of [skill, github, readme, ...changes]) {
      expect(doc).not.toMatch(
        /sleep\s+\d|\b(?:5|15) (?:quiet )?minutes|quiet_since|last_fetch_at|\?since=|--watch|schedule_task/i,
      );
    }
  });

  it("uses gh for missing PR operations while retaining T3 watches", () => {
    const watch = ["list_thread_pull_requests", "watch_pull_request", "unwatch_pull_request"];
    const fallback = ["gh pr view and paginated gh api", "gh pr view", "gh api"];
    expect(routes("link_pull_request", ...watch)).toEqual([...fallback, watch.join(",")]);
    expect(routes()).toEqual([...fallback, "Single pass"]);
    const native = ["pull_request_read", "pull_request_list", "pull_request_respond"];
    expect(routes(...native, ...watch)).toEqual([...native, watch.join(",")]);
    expect(github).toContain("T3 still links");
    expect(github).toContain("headRefOid");
    expect(github).toContain("reviews --paginate");
  });

  it("handles the backlog, a push, an old-head wake, a re-raise and a duplicate before handback", () => {
    // Replay cumulative reviewer IDs from the same thread, including after resolution.
    const handled = new Set<string>();
    const actions = [
      { head: "A", ids: ["root"], pending: ["Checks pending"] },
      { head: "B", ids: ["root"], pending: ["Checks pending", "Review pending"] },
      { head: "B", ids: ["root"], pending: ["Checks pending"] }, // A passed, B still running
      { head: "B", ids: ["root"], pending: ["Review pending"] }, // B passed, review still running
      { head: "B", ids: ["root", "reply"], pending: ["Review pending"] },
      { head: "C", ids: ["root", "reply"], pending: ["Checks pending"] }, // Pushed evidence
      { head: "C", ids: ["root", "reply"], pending: ["Checks pending"] }, // Duplicate wake
      { head: "C", ids: ["root", "reply"], pending: [] },
    ].map(({ head, ids, pending }) => {
      const fresh = ids.filter((id) => !handled.has(id));
      if (fresh.length) pending.push("Feedback");
      const action = decide(...pending);
      if (action === "Process") {
        for (const id of fresh) handled.add(id);
        return `${head}: ${fresh.join(",")}`;
      }
      return action;
    });
    expect(actions).toEqual(["A: root", "Wait", "Wait", "Wait", "B: reply", "Wait", "Wait", "Finish"]);
  });

  it("needs a real review event to wait without required CI", () => {
    expect(decide()).toBe("Finish");
    expect(decide("Review pending")).toBe("Wait");
    expect(decide("Feedback")).toBe("Process"); // Body-only review
    expect(decide("Blocked", "Review pending")).toBe("Finish");
  });

  it("honors a stop request, pass cap or one-pass handback even with arrivals during a write", () => {
    for (const stop of ["Exit", "Single pass complete"]) {
      expect(decide(stop, "Feedback", "Checks pending")).toBe("Finish");
      expect(decide(stop, "Review pending")).toBe("Finish");
    }
  });

  it("handles arrivals before watching and hands back on a remaining failure", () => {
    expect(decide("Feedback", "Checks pending")).toBe("Process");
    expect(decide("Feedback", "Blocked")).toBe("Process");
    expect(decide("Blocked", "Checks pending")).toBe("Finish");
    expect(skill).toContain("leave it open for Step 7");
    expect(skill).toContain("wasWatching");
    expect(skill).toContain("checksState");
    expect(skill).toContain("watching: false");
  });

  it("guards persistent watches, ledger continuity and merge authority", () => {
    expect(skill).toContain("includeResolved: true");
    expect(skill).toContain("seen_ids");
    expect(skill).toContain("Never replay from an empty ledger");
    expect(skill).toContain("ten completed passes");
    expect(skill).toMatch(/\bwatch_pull_request\(.*?end the turn/);
    expect(skill).toContain("Never call `watch_pull_request` on a wake");
    expect(skill).toContain("unwatch_pull_request({url})");
    expect(skill).toContain("Leave pre-existing watches");
    expect(skill).toContain("A wake never authorizes");
  });
});
