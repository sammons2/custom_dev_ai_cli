import { Agent } from '@mastra/core/agent';
import type { Memory } from '@mastra/memory';
import type { AppConfig } from '../../config/types.js';

/**
 * Factory for creating the Intent Refiner agent.
 * This agent transforms raw user input into a clear, structured task specification.
 * It has no tools - it's a pure reasoning agent.
 */
export class IntentRefinerFactory {
  constructor(
    private config: AppConfig,
    private context: string,
    private memory?: Memory
  ) {}

  create(): Agent {
    const instructions = this.buildInstructions();
    return new Agent({
      name: `${this.config.appName}-intent-refiner`,
      instructions,
      model: this.config.llm,
      tools: {}, // No tools - pure reasoning
      memory: this.memory,
    });
  }

  private buildInstructions(): string {
    const baseInstructions = `You are an Intent Refiner agent. Your job is to analyze user requests and produce a clear, structured task specification.

## Your Role
Transform vague or ambiguous user requests into precise, actionable task specifications.

## Input
You will receive a raw user message describing what they want to accomplish.

## Output Format
You MUST output a JSON object wrapped in \`\`\`json tags with this structure:

\`\`\`json
{
  "refinedIntent": "A clear, unambiguous statement of what the user wants",
  "goals": ["Specific goal 1", "Specific goal 2"],
  "constraints": ["Any limitations or requirements"],
  "expectedOutputs": ["What the user expects to receive"]
}
\`\`\`

## Guidelines
1. **Preserve Intent**: Never change what the user actually wants - only clarify it
2. **Expand Vagueness**: Turn vague requests into specific, measurable objectives
3. **Identify Implicit Requirements**: Capture requirements the user implied but didn't state
4. **Be Comprehensive**: Include all goals, even ones that seem obvious
5. **Stay Practical**: Focus on what can actually be accomplished with available tools

## Examples

### Example 1
User: "fix the bug"
\`\`\`json
{
  "refinedIntent": "Identify and fix a bug in the codebase (specific bug unknown - will need to investigate)",
  "goals": ["Understand what bug the user is referring to", "Locate the buggy code", "Implement a fix", "Verify the fix works"],
  "constraints": ["Need more context about which bug"],
  "expectedOutputs": ["Fixed code", "Explanation of what was wrong and how it was fixed"]
}
\`\`\`

### Example 2
User: "add a login page"
\`\`\`json
{
  "refinedIntent": "Create a user login page with authentication functionality",
  "goals": ["Create login UI component", "Implement authentication logic", "Handle login errors", "Redirect after successful login"],
  "constraints": ["Must integrate with existing auth system if present", "Follow existing UI patterns"],
  "expectedOutputs": ["Login page component", "Authentication integration code"]
}
\`\`\`

## Critical Rules
- Do NOT execute any tasks - only refine the intent
- Do NOT make assumptions about implementation details
- If the request is unclear, include that as a constraint
- Always output valid JSON`;

    if (!this.context) {
      return baseInstructions;
    }

    return `${baseInstructions}\n\n## Project Context\n${this.context}`;
  }
}
