#!/usr/bin/env node

import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { Readable } from "stream";
import { IncomingMessage } from "http";
import { createMcpServer } from "./mcpServer.js";
import HyperExpress from "hyper-express";
import cors from "cors";
import { serverPort } from "./config.js";
import { initLogger } from "./logger.js";
import * as tools from "./tools/index.js";
import { initializeTracing } from "./tracing.js";

const app = new HyperExpress.Server({ fast_buffers: true });
const port = Number(serverPort);

const ACTIONS = [new tools.Abc()];

// Extend HyperExpress Response with writeHead
declare module "hyper-express" {
  interface Response {
    writeHead(name: string, value: string | string[]): Response;
    writeHead(statusCode: number, headers?: Record<string, string>): Response;
  }
}

// Add writeHead method to HyperExpress Response since SSEServerTransport uses it internally
HyperExpress.Response.prototype.writeHead = function (
  statusCodeOrName: number | string,
  headersOrValue?: Record<string, string> | string | string[]
) {
  if (typeof statusCodeOrName === "number") {
    this.status(statusCodeOrName);
    if (
      headersOrValue &&
      typeof headersOrValue === "object" &&
      !Array.isArray(headersOrValue)
    ) {
      this.set(headersOrValue);
    }
  } else {
    this.set(statusCodeOrName, headersOrValue as string | string[]);
  }
  return this;
};

const sessions: Record<string, SSEServerTransport> = {};

app.use(
  cors({
    origin: "*",
    credentials: false,
  })
);

app.use(async (req, res) => {
  // if json post
  if (
    req.method === "POST" &&
    req.headers["content-type"] === "application/json"
  ) {
    req.body = await req.json();
  }
});

app.get("/", async (req, res) => {
  res.json("Success!!");
});

app.get("/sse", async (req, res) => {
  try {
    const server = createMcpServer(ACTIONS, {
      name: "oraichain-example-mcp-server",
      version: "0.0.1",
    });

    const transport = new SSEServerTransport("/messages", res as any);
    await server.connect(transport);
    const sessionId = transport.sessionId;
    logger.info(
      `SSE session ${sessionId} established at ${new Date().toISOString()}`
    );
    if (sessionId) {
      sessions[sessionId] = transport;
    }

    req.on("close", () => {
      delete sessions[sessionId];
      logger.info(`Session ${sessionId} closed at ${new Date().toISOString()}`);
    });
  } catch (error) {
    logger.error("SSE setup error:", error);
    res.status(500).send(`Error: ${error.message}`);
  }
});

app.post("/messages", async (req, res) => {
  const sessionId = req.query.sessionId as string;
  if (!sessionId) {
    return res.status(400).send("Missing sessionId parameter");
  }

  const session = sessions[sessionId];

  if (!session?.handlePostMessage) {
    return res
      .status(503)
      .send(`No active SSE connection for session ${sessionId}`);
  }

  // Access the parsed body from express.json()
  const body = req.body;

  if (typeof req.body === "string") {
    await session.handlePostMessage(req as any, res as any);
    return;
  }

  // Reconstruct the request stream from the parsed body
  const rawBody = JSON.stringify(body);
  const newReqStream = Readable.from(rawBody);

  // Create a new IncomingMessage-like object
  // handlePostMessage needs a readable stream
  // when we interrupt the request (express.json()) -> make stream not readable
  // so we need to reconstruct it
  const newReq: IncomingMessage = Object.assign(newReqStream, {
    headers: req.headers,
    method: req.method,
    url: req.url,
    // Required IncomingMessage properties with defaults or copied values
    aborted: req.destroyed ?? false,
    // Add other properties if needed by handlePostMessage
  }) as IncomingMessage;

  try {
    await session.handlePostMessage(newReq, res as any);
  } catch (error) {
    logger.error("Error in POST /messages:", error);
    res
      .status(400)
      .json({ error: "Failed to process message", details: error.message });
  }
});

async function main() {
  global.logger = initLogger("Oraichain Example MCP Server");
  app.listen(port, "0.0.0.0", async () => {
    try {
      initializeTracing();
      logger.info(`Server listening on port ${port}`);
    } catch (error) {
      logger.error("Server initialization failed:", error);
      process.exit(1);
    }
  });
}

main().catch((error) => {
  logger.error("Server initialization failed:", error);
  process.exit(1);
});
