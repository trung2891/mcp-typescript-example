# MCP TypeScript Example - Adding Tools Guide

## Overview

This project is an example of implementing an MCP (Model Context Protocol) server using TypeScript. MCP allows you to create custom tools to extend the capabilities of AI models.

## Project Structure

```
mcp-typescript-example/
├── src/
│   ├── tools/           # Directory containing tools
│   │   ├── abc.ts       # Example tool
│   │   └── index.ts     # Export all tools
│   ├── mcpServer.ts     # Main server
│   └── ...
├── package.json
└── README.md
```

## Guide to Adding New Tools

### Step 1: Create a new tool file

Create a new file in the `src/tools/` directory with a descriptive name for the tool's functionality. Examples: `calculator.ts`, `weather.ts`, `database.ts`.

### Step 2: Import required dependencies

```typescript
import { StructuredTool } from "langchain/tools";
import { z } from "zod";
```

- `StructuredTool`: Base class for creating structured tools
- `z`: Zod library for schema validation

### Step 3: Define the Tool class

Use `abc.ts` as a template:

```typescript
export class YourToolName extends StructuredTool {
  name = "your_tool_name";
  description = `Detailed description of the tool's functionality
  You can write multiple lines to explain more clearly
  `;

  schema = z.object({
    // Define parameters
    param1: z.string().describe("Description of parameter 1"),
    param2: z.number().describe("Description of parameter 2"),
    param3: z.boolean().optional().describe("Optional parameter"),
  });

  constructor() {
    super();
  }

  protected async _call(input: z.infer<typeof this.schema>): Promise<string> {
    const { param1, param2, param3 } = input;

    // Tool processing logic
    const result = await this.processData(param1, param2, param3);

    return JSON.stringify(result);
  }

  private async processData(param1: string, param2: number, param3?: boolean) {
    // Implement processing logic here
    return {
      message: `Processed ${param1} with value ${param2}`,
      optional: param3,
    };
  }
}
```

### Step 4: Key Components

#### 1. Tool Properties

```typescript
name = "your_tool_name"; // Unique tool name
description = `Tool description`; // Detailed description for AI understanding
```

#### 2. Schema Definition

```typescript
schema = z.object({
  // Supported data types:
  stringParam: z.string().describe("Description"),
  numberParam: z.number().describe("Description"),
  booleanParam: z.boolean().describe("Description"),
  optionalParam: z.string().optional().describe("Description"),
  arrayParam: z.array(z.string()).describe("Description"),
  enumParam: z.enum(["option1", "option2"]).describe("Description"),
});
```

#### 3. Call Method

```typescript
protected async _call(input: z.infer<typeof this.schema>): Promise<string> {
  // Destructure input parameters
  const { param1, param2 } = input;

  // Process logic
  const result = await this.yourLogic(param1, param2);

  // Return string or JSON string
  return JSON.stringify(result);
}
```

### Step 5: Export the tool

Add the tool to `src/tools/index.ts`:

```typescript
export { YourToolName } from "./yourToolFile";
```

### Step 6: Register the tool in the server

In `src/mcpServer.ts`, add the tool to the list:

```typescript
import { YourToolName } from "./tools";

// In constructor or setup method
const tools = [
  new Abc(),
  new YourToolName(), // Add new tool here
  // ... other tools
];
```

## Real Examples

### Calculator Tool

```typescript
import { StructuredTool } from "langchain/tools";
import { z } from "zod";

export class Calculator extends StructuredTool {
  name = "calculator";
  description = `Perform basic mathematical operations
  Supports: addition (+), subtraction (-), multiplication (*), division (/)
  `;

  schema = z.object({
    operation: z
      .enum(["add", "subtract", "multiply", "divide"])
      .describe("Mathematical operation"),
    a: z.number().describe("First number"),
    b: z.number().describe("Second number"),
  });

  constructor() {
    super();
  }

  protected async _call(input: z.infer<typeof this.schema>): Promise<string> {
    const { operation, a, b } = input;

    let result: number;

    switch (operation) {
      case "add":
        result = a + b;
        break;
      case "subtract":
        result = a - b;
        break;
      case "multiply":
        result = a * b;
        break;
      case "divide":
        if (b === 0) {
          throw new Error("Cannot divide by zero");
        }
        result = a / b;
        break;
      default:
        throw new Error("Invalid operation");
    }

    return JSON.stringify({
      operation: `${a} ${operation} ${b}`,
      result: result,
    });
  }
}
```

### Weather API Tool

```typescript
import { StructuredTool } from "langchain/tools";
import { z } from "zod";

export class WeatherTool extends StructuredTool {
  name = "weather";
  description = `Get weather information for a city
  Returns temperature, humidity, and weather description
  `;

  schema = z.object({
    city: z.string().describe("City name"),
    country: z.string().optional().describe("Country code (optional)"),
  });

  constructor() {
    super();
  }

  protected async _call(input: z.infer<typeof this.schema>): Promise<string> {
    const { city, country } = input;

    try {
      // Simulate API call
      const weatherData = await this.fetchWeather(city, country);
      return JSON.stringify(weatherData);
    } catch (error) {
      return JSON.stringify({
        error: `Unable to fetch weather for ${city}`,
        details: error.message,
      });
    }
  }

  private async fetchWeather(city: string, country?: string): Promise<any> {
    // Implement actual API call here
    return {
      city: city,
      temperature: 25,
      humidity: 60,
      description: "Sunny",
    };
  }
}
```

## Best Practices

### 1. Naming Convention

- Use PascalCase for class names: `Calculator`, `WeatherTool`
- Use snake_case for tool names: `calculator`, `weather_tool`
- Use camelCase for file names: `calculator.ts`, `weatherTool.ts`

### 2. Error Handling

```typescript
protected async _call(input: z.infer<typeof this.schema>): Promise<string> {
  try {
    // Processing logic
    return JSON.stringify(result);
  } catch (error) {
    return JSON.stringify({
      error: "Error description",
      details: error.message
    });
  }
}
```

### 3. Input Validation

```typescript
schema = z.object({
  requiredParam: z.string().min(1).describe("Required parameter"),
  optionalParam: z.number().optional().describe("Optional parameter"),
  enumParam: z.enum(["option1", "option2"]).describe("Choose an option"),
});
```

### 4. Documentation

- Write detailed descriptions for tools
- Explain parameters clearly
- Provide usage examples if needed

## Testing

Create tests for new tools:

```typescript
// tests/yourTool.test.ts
import { YourToolName } from "../src/tools/yourToolFile";

describe("YourToolName", () => {
  it("should process input correctly", async () => {
    const tool = new YourToolName();
    const result = await tool.call({
      param1: "test",
      param2: 123,
    });

    expect(result).toBeDefined();
  });
});
```

## Running the Project

```bash
# Install dependencies
npm install

# Build project
npm run build

# Run tests
npm test

# Start server
npm start
```

## Troubleshooting

### Common Issues

1. **Tool not recognized**: Check if tool is exported and registered
2. **Schema validation error**: Verify schema definition and input types
3. **Async/await issues**: Ensure proper async/await usage in `_call` method

### Debug

```typescript
protected async _call(input: z.infer<typeof this.schema>): Promise<string> {
  console.log("Input received:", input);

  // Processing logic

  console.log("Result:", result);
  return JSON.stringify(result);
}
```

## References

- [LangChain Tools Documentation](https://js.langchain.com/docs/modules/agents/tools/)
- [Zod Schema Validation](https://zod.dev/)
- [MCP Protocol Specification](https://modelcontextprotocol.io/)

## Contributing

1. Fork the project
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

---

With this guide, you can easily add new tools to the MCP server. Make sure to follow best practices and test thoroughly before deployment.
