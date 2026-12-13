# AgentNative MCP config

One endpoint, no API key, free tier first: `https://agentnative.dennery.ai/mcp`
Tools: `ask`, `describe`, `call`. Try: "ask: latest US CPI".
Verified against each client's docs by the server's own install pages on 2026-12-04
(`https://agentnative.dennery.ai/install/<client>.json`).

## Claude Code

```sh
claude mcp add --transport http agentnative https://agentnative.dennery.ai/mcp
# every project:
claude mcp add --transport http --scope user agentnative https://agentnative.dennery.ai/mcp
```

Or `.mcp.json` in the project:

```json
{
  "mcpServers": {
    "agentnative": { "type": "http", "url": "https://agentnative.dennery.ai/mcp" }
  }
}
```

## Claude Desktop

Easiest: Customize, Connectors, Add custom connector, URL `https://agentnative.dennery.ai/mcp`, sign-in method "No sign-in".

Or `claude_desktop_config.json` (needs Node for `npx`):

```json
{
  "mcpServers": {
    "agentnative": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://agentnative.dennery.ai/mcp"]
    }
  }
}
```

## Cursor

`.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "agentnative": { "url": "https://agentnative.dennery.ai/mcp" }
  }
}
```

One-click link:
`cursor://anysphere.cursor-deeplink/mcp/install?name=agentnative&config=eyJ1cmwiOiJodHRwczovL2FnZW50bmF0aXZlLmRlbm5lcnkuYWkvbWNwIn0%3D`

## VS Code

`.vscode/mcp.json` in the workspace (docs: https://code.visualstudio.com/docs/agents/reference/mcp-configuration, fetched 2026-12-13):

```json
{
  "servers": {
    "agentnative": { "type": "http", "url": "https://agentnative.dennery.ai/mcp" }
  }
}
```
