#!/usr/bin/env node

import "dotenv/config";

import { StructuredTool } from "langchain/tools";
import { createMcpServer } from "./mcpServer.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import * as tools from "./tools/index.js";
import { initializeTracing } from "./tracing.js";

export async function startMcpServer(
  tools: StructuredTool[],
  options: {
    name: string;
    version: string;
  }
) {
  try {
    const server = createMcpServer(tools, options);
    const transport = new StdioServerTransport();
    await server.connect(transport);
    // console.log("MCP server started");
    return server;
  } catch (error) {
    console.error("Error starting MCP server", error);
    throw error;
  }
}

async function main() {
  // Initialize OpenTelemetry tracing
  initializeTracing();

  const ACTIONS = [new tools.Abc()];

  startMcpServer(ACTIONS, {
    name: "oraichain-example-mcp-stdio",
    version: "0.0.1",
  });
}

main();
