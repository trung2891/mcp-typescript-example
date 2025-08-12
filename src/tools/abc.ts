import { StructuredTool } from "langchain/tools";
import { z } from "zod";

/**
 * A example tool
 */
export class Abc extends StructuredTool {
  name = "abc";
  description = `Example tool
  `;

  schema = z.object({
    name: z.string().describe("arg 1"),
    age: z.number().describe("arg 2"),
  });

  constructor() {
    super();
  }

  protected async _call(input: z.infer<typeof this.schema>): Promise<string> {
    const { name, age } = input;
    return `Hello ${name} you are ${age} years old`;
  }
}
