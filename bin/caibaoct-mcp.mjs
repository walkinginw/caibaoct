#!/usr/bin/env node
/**
 * 财报CT (`caibaoct.com`) — Zero-Dependency Stdio -> Remote Streamable HTTP MCP Bridge
 * Allows any Stdio-based MCP client (`npx -y caibaoct-mcp`) to connect seamlessly to
 * the official stateless Cloudflare Edge MCP endpoint (`https://caibaoct.com/mcp`).
 *
 * Optional environment variable:
 *   CAIBAOCT_PLUGIN_KEY (or X_PLUGIN_KEY) — unlocks 10 stocks/call full breakdown.
 */
import readline from "node:readline";

const VERSION = "9.0.0";
const ENDPOINT = process.env.CAIBAOCT_MCP_URL || "https://caibaoct.com/mcp";
const PLUGIN_KEY = (process.env.CAIBAOCT_PLUGIN_KEY || process.env.X_PLUGIN_KEY || "").trim();

const cliArgs = process.argv.slice(2);
if (cliArgs.includes("--version") || cliArgs.includes("-v") || cliArgs.includes("-V")) {
  process.stdout.write(`${VERSION}\n`);
  process.exit(0);
}
if (cliArgs.includes("--help") || cliArgs.includes("-h")) {
  process.stdout.write(
    [
      `caibaoct-mcp v${VERSION} — 财报CT (https://caibaoct.com) Stdio-to-Streamable-HTTP MCP Bridge`,
      "Official MCP Registry ID: com.caibaoct/ashare-ct",
      "",
      "Usage:",
      "  npx -y caibaoct-mcp              Start MCP JSON-RPC stdio bridge to https://caibaoct.com/mcp",
      "  npx -y caibaoct-mcp --version    Print version and exit immediately",
      "  npx -y caibaoct-mcp --help       Print this help message and exit immediately",
      "",
      "Environment Variables (Optional):",
      "  CAIBAOCT_PLUGIN_KEY              Optional free X-Plugin-Key unlocking 10 stocks/call full breakdown",
      "  CAIBAOCT_MCP_URL                 Override remote MCP endpoint (default: https://caibaoct.com/mcp)",
      "",
    ].join("\n"),
  );
  process.exit(0);
}

let sessionId = "";

async function forwardJsonRpc(rawLine) {
  const trimmed = rawLine.trim();
  if (!trimmed) return;

  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      }) + "\n",
    );
    return;
  }

  const isNotification =
    !Array.isArray(parsed) &&
    typeof parsed === "object" &&
    parsed !== null &&
    !("id" in parsed);

  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    "User-Agent": `caibaoct-mcp-stdio-bridge/${VERSION} (+https://caibaoct.com)`,
  };
  if (PLUGIN_KEY) {
    headers["X-Plugin-Key"] = PLUGIN_KEY;
  }
  if (sessionId) {
    headers["Mcp-Session-Id"] = sessionId;
  }

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(parsed),
    });

    const sid = res.headers.get("Mcp-Session-Id");
    if (sid) {
      sessionId = sid;
    }

    if (res.status === 202 || res.status === 204 || isNotification) {
      return;
    }

    const text = await res.text();
    if (!text.trim()) return;

    const ct = (res.headers.get("Content-Type") || "").toLowerCase();
    if (ct.includes("text/event-stream")) {
      for (const line of text.split(/\r?\n/)) {
        if (line.startsWith("data:")) {
          const payload = line.slice(5).trim();
          if (payload) {
            process.stdout.write(payload + "\n");
          }
        }
      }
      return;
    }

    const oneLine = JSON.stringify(JSON.parse(text));
    process.stdout.write(oneLine + "\n");
  } catch (err) {
    if (!isNotification) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: parsed?.id ?? null,
          error: {
            code: -32603,
            message: `Failed to reach ${ENDPOINT}: ${err instanceof Error ? err.message : String(err)}`,
          },
        }) + "\n",
      );
    }
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  terminal: false,
});

let queue = Promise.resolve();
rl.on("line", (line) => {
  queue = queue.then(() => forwardJsonRpc(line));
});
