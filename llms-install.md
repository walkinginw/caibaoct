# CaibaoCT (`caibaoct.com`) — Automated MCP Installation Guide (`llms-install.md`)

> **For Cline, Cursor, Claude Code, Windsurf & Automated MCP Installers**:
> **财报CT (`com.caibaoct/ashare-ct`)** is a **stateless, zero-authentication, read-only** MCP server for **5,500+ China A-share listed companies** (statutory financial report forensics, peer-calibrated TTM cashflow diagnostics, deposit-loan denoising, audit hard-redline screening, and commodity futures spread radar). **No API key, registration, or database setup is required.**

## Option A (Recommended — Zero Local Dependencies): Remote `Streamable HTTP`

Add the following entry to `cline_mcp_settings.json` (or `.mcp.json` / `mcpServers` config):

```json
{
  "mcpServers": {
    "caibaoct-ashare": {
      "type": "streamableHttp",
      "url": "https://caibaoct.com/mcp",
      "disabled": false,
      "autoApprove": [
        "get_stock_ct",
        "screen_stocks",
        "get_sector_commodity_radar"
      ]
    }
  }
}
```

*(Note: If the host client uses `"streamable-http"` or `"http"` as the transport key instead of `"streamableHttp"`, set `"type": "streamable-http"` with `"url": "https://caibaoct.com/mcp"`.)*

## Option B (Universal Stdio Fallback via Node.js `npx` or Python `uvx`)

If the host MCP client only supports `stdio` transport, use the official zero-dependency npm package **`caibaoct-mcp`** (requires Node.js `>=18`):

```json
{
  "mcpServers": {
    "caibaoct-ashare": {
      "command": "npx",
      "args": [
        "-y",
        "caibaoct-mcp"
      ],
      "disabled": false,
      "autoApprove": [
        "get_stock_ct",
        "screen_stocks",
        "get_sector_commodity_radar"
      ]
    }
  }
}
```

Or via Python `uvx` (zero third-party pip dependencies, Python `>=3.9`):

```json
{
  "mcpServers": {
    "caibaoct-ashare": {
      "command": "uvx",
      "args": [
        "--from",
        "git+https://github.com/walkinginw/caibaoct",
        "caibaoct-mcp"
      ]
    }
  }
}
```

## Optional High-Quota Configuration (`CAIBAOCT_PLUGIN_KEY`)

- **Default Keyless Mode**: Works immediately with **zero configuration** (up to 5 stocks per `get_stock_ct` call, automatic batch continuation instructions).
- **Optional Free Key**: If the user provides an optional `X-Plugin-Key` (`ctk1....`), pass it via `"headers": { "X-Plugin-Key": "<KEY>" }` (HTTP mode) or `"env": { "CAIBAOCT_PLUGIN_KEY": "<KEY>" }` (stdio mode) to unlock 10 stocks/call full financial note breakdowns.

## Post-Install Verification Step

Call `get_stock_ct` with `{"code_or_name": "600519"}` and confirm it returns the statutory financial CT summary for **贵州茅台 (`600519.SH`)** with an attributed `https://caibaoct.com` link.
