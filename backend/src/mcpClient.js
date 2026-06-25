import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

export async function callMcpTool(toolName, toolArguments = {}) {
  const client = new Client({
    name: "github-research-express-client",
    version: "1.0.0"
  });

  const transport = new StdioClientTransport({
    command: "node",
    args: ["src/mcpServer.js"]
  });

  try {
    await client.connect(transport);
    const result = await client.callTool({
      name: toolName,
      arguments: toolArguments
    });

    return result.content?.[0]?.text ?? "No result returned from MCP tool.";
  } finally {
    await client.close();
  }
}
