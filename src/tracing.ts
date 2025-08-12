import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { ATTR_SERVICE_NAME } from "@opentelemetry/semantic-conventions";
import { config } from "dotenv";
import { trace, SpanStatusCode } from "@opentelemetry/api";
config();
export function initializeTracing() {
  const traceExporter = new OTLPTraceExporter();
  const instrumentations = [
    getNodeAutoInstrumentations({
      "@opentelemetry/instrumentation-fs": {
        enabled: true,
      },
      "@opentelemetry/instrumentation-http": {
        enabled: true,
      },
      "@opentelemetry/instrumentation-express": {
        enabled: true,
      },
    }),
  ];

  // Create the SDK with our configuration
  const sdk = new NodeSDK({
    traceExporter,
    instrumentations,
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]:
        process.env.OTEL_SERVICE_NAME || "example-mcp-server",
    }),
  });

  sdk.start();

  process.on("SIGTERM", () => {
    sdk
      .shutdown()
      .then(() => console.log("Tracing terminated"))
      .catch((error) => console.log("Error terminating tracing", error))
      .finally(() => process.exit(0));
  });

  return sdk;
}

export function instrumentFunctionHandler(
  toolName: string,
  handler: (...args: any[]) => Promise<any>
): (...args: any[]) => Promise<any> {
  const tracer = trace.getTracer("tool-functions");

  return async (...args: any[]) => {
    return tracer.startActiveSpan(`${toolName}.handler`, async (span) => {
      try {
        span.setAttribute("tool.name", toolName);
        if (args.length > 0 && typeof args[0] === "object") {
          Object.keys(args[0]).forEach((key) => {
            if (typeof args[0][key] === "string" && args[0][key].length > 100) {
              span.setAttribute(
                `tool.param.${key}`,
                `[string of length ${args[0][key].length}]`
              );
            } else if (typeof args[0][key] !== "object") {
              span.setAttribute(`tool.param.${key}`, String(args[0][key]));
            }
          });
        }

        const result = await handler(...args);
        span.setStatus({ code: SpanStatusCode.OK });
        return result;
      } catch (error: any) {
        console.error(`Error in ${toolName}: ${error}`);
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: error?.message || "Unknown error",
        });
        span.recordException(error);
        throw error;
      } finally {
        span.end();
      }
    });
  };
}
