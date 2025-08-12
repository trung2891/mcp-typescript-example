import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { zodToMCPShape } from "./utils.js";
import { StructuredTool } from "langchain/tools";
import { instrumentFunctionHandler } from "./tracing.js";
import { LogStatus } from "./logger.js";
import { logMcpRequest } from "./logger.js";

/**
 * Creates an MCP server from a set of actions
 */
export function createMcpServer(
  tools: StructuredTool[],
  options: {
    name: string;
    version: string;
  }
) {
  // Create MCP server instance
  const server = new McpServer({
    name: options.name,
    version: options.version,
  });

  // Convert each action to an MCP tool
  for (const action of tools) {
    const { result } = zodToMCPShape(action.schema);
    server.tool(
      action.name,
      action.description,
      result,
      instrumentFunctionHandler(action.name, async (params) => {
        const requestId = logMcpRequest(action.name, LogStatus.START, params);
        try {
          // Execute the action handler with the params directly
          const result = await action.invoke(params);

          // log success
          logMcpRequest(
            action.name,
            LogStatus.SUCCESS,
            undefined,
            undefined,
            requestId
          );

          // Format the result as MCP tool response
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(result),
              },
            ],
          };
        } catch (error) {
          console.error("error", error);
          // log error
          logMcpRequest(
            action.name,
            LogStatus.FAILED,
            params,
            error,
            requestId
          );
          // Handle errors in MCP format
          return {
            isError: true,
            content: [
              {
                type: "text",
                text:
                  error instanceof Error
                    ? error.message
                    : "Unknown error occurred",
              },
            ],
          };
        }
      })
    );
  }

  return server;
}
