/**
 * Release gates that can be checked from the repository alone
 * (docs/reviews/RELEASE-GATES.md): configuration isolation, and the order of
 * the kill-switch checks in the Worker and the agent. Static checks of the
 * source; the behaviour itself is covered by ops-mode, guard, budget-gate
 * and usage tests, and by the local kill-switch run in RELEASE-GATES.md.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseJsonc } from "./support/jsonc";

const read = (path: string) => readFileSync(path, "utf8");
const live = parseJsonc(read("wrangler.jsonc")) as {
  workers_dev?: boolean;
  preview_urls?: boolean;
  vars?: Record<string, string>;
  assets: { run_worker_first: string[] };
};

describe("configuration isolation", () => {
  it("has no workers.dev or preview URL", () => {
    expect(live.workers_dev).toBe(false);
    expect(live.preview_urls).toBe(false);
  });

  it("names no account, zone, route or custom domain", () => {
    for (const key of ["account_id", "zone_id", "route", "routes"]) {
      expect(live).not.toHaveProperty(key);
    }
    expect(read("wrangler.jsonc")).not.toMatch(/[0-9a-f]{32}/);
    expect(read("wrangler.mock.jsonc")).not.toMatch(/[0-9a-f]{32}/);
  });

  it("ships in NORMAL mode with the evaluated model", () => {
    expect(live.vars).toEqual({
      OPSPILOT_MODEL: "llama-3.3",
      OPSPILOT_MODE: "NORMAL"
    });
  });

  it("keeps secrets out of the configuration", () => {
    expect(JSON.stringify(live)).not.toMatch(/SESSION_SECRET|token|api_key/i);
  });

  it("sends only /api/* and /agents/* to the Worker", () => {
    expect(live.assets.run_worker_first).toEqual(["/agents/*", "/api/*"]);
  });
});

describe("kill switch order (static check)", () => {
  it("the Worker refuses API and agent requests in maintenance before reading the cookie", () => {
    const server = read("src/server.ts");
    const fetchBody = server.slice(server.indexOf("async fetch("));
    const killSwitch = fetchBody.indexOf("allowsDynamic(opsMode(");
    expect(killSwitch).toBeGreaterThan(0);
    expect(killSwitch).toBeLessThan(fetchBody.indexOf("readCookie("));
    expect(killSwitch).toBeLessThan(fetchBody.indexOf("routeAgentRequest("));
  });

  it("refuses a full session before counting against the global incident cap", () => {
    const server = read("src/server.ts");
    expect(server.indexOf("directory.hasRoom()")).toBeGreaterThan(0);
    expect(server.indexOf("directory.hasRoom()")).toBeLessThan(
      server.indexOf(".admitIncident(")
    );
  });

  it("the agent checks the mode first on every connection and chat message", () => {
    const agent = read("src/incident-agent.ts");
    const onConnect = agent.slice(agent.indexOf("async onConnect("));
    expect(onConnect.indexOf("allowsDynamic(this.mode)")).toBeLessThan(
      onConnect.indexOf("this.incident.active()")
    );
    const onChat = agent.slice(agent.indexOf("async onChatMessage("));
    expect(onChat.indexOf("allowsDynamic(mode)")).toBeLessThan(
      onChat.indexOf("admitMessage(")
    );
    expect(onChat.indexOf("allowsAI(mode)")).toBeLessThan(
      onChat.indexOf("admitMessage(")
    );
  });
});

describe("unlisted production app (prompt entry 23)", () => {
  it("asks search engines not to index pages or API responses", () => {
    expect(read("index.html")).toContain(
      '<meta name="robots" content="noindex, nofollow" />'
    );
    expect(read("public/_headers")).toMatch(
      /^\/\*\n {2}X-Robots-Tag: noindex, nofollow$/m
    );
    expect(read("src/server.ts")).toContain(
      '"X-Robots-Tag": "noindex, nofollow"'
    );
  });

  it("has no sitemap", () => {
    expect(() => statSync("public/sitemap.xml")).toThrow();
  });

  it("never names the production hostname in the repository", () => {
    // Built from parts so this test does not contain the name itself.
    const hostname = new RegExp(
      ["opspilot", "samboju", "(com|workers\\.dev)"].join("\\."),
      "i"
    );
    const skip = new Set([".git", "node_modules", "dist", ".wrangler"]);
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        if (skip.has(name) || name === ".dev.vars") continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (!/\.(png|ico|svg)$/.test(name) && hostname.test(read(path)))
          offenders.push(path);
      }
    };
    walk(".");
    expect(offenders).toEqual([]);
  });
});
