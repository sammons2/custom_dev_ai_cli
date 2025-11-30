import type { TaskSpec } from './types.js';

/**
 * Formats prompts for pipeline stages and parses structured responses.
 */
export class PipelineMessageFormatter {
  /**
   * Format conversation history section for prompts
   */
  private formatHistorySection(history: string): string {
    if (!history) {
      return '';
    }
    return `## Conversation History
The following is the previous conversation between the user and assistant. Use this context to understand the ongoing work and any prior decisions.

${history}

---

`;
  }

  /**
   * Format the prompt for the Intent Refiner agent
   */
  formatIntentRefinerPrompt(userInput: string, history?: string): string {
    const historySection = this.formatHistorySection(history || '');

    return `${historySection}Please analyze and refine the following user request:

${userInput}

Remember to output a JSON object with refinedIntent, goals, constraints, and expectedOutputs.`;
  }

  /**
   * Format the prompt for the Executor agent
   */
  formatExecutorPrompt(taskSpec: TaskSpec, history?: string): string {
    const historySection = this.formatHistorySection(history || '');

    return `${historySection}Please complete the following task:

## Original Request
${taskSpec.originalInput}

## Refined Intent
${taskSpec.refinedIntent}

## Goals
${taskSpec.goals.map((g, i) => `${i + 1}. ${g}`).join('\n')}

## Constraints
${taskSpec.constraints.length > 0 ? taskSpec.constraints.map((c) => `- ${c}`).join('\n') : 'None specified'}

## Expected Outputs
${taskSpec.expectedOutputs.map((o) => `- ${o}`).join('\n')}

---

Please execute the task using the above information. Complete all goals and provide a clear summary of what was accomplished.`;
  }

  /**
   * Parse a TaskSpec from agent response text
   */
  parseTaskSpec(responseText: string, originalInput: string): TaskSpec {
    const jsonMatch = responseText.match(/```json\s*([\s\S]*?)\s*```/);

    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        return {
          originalInput,
          refinedIntent: parsed.refinedIntent || originalInput,
          goals: Array.isArray(parsed.goals) ? parsed.goals : [],
          constraints: Array.isArray(parsed.constraints) ? parsed.constraints : [],
          expectedOutputs: Array.isArray(parsed.expectedOutputs) ? parsed.expectedOutputs : [],
        };
      } catch {
        // Fall through to default
      }
    }

    // Fallback: use the response as-is
    return {
      originalInput,
      refinedIntent: responseText.trim() || originalInput,
      goals: [originalInput],
      constraints: [],
      expectedOutputs: ['Task completion'],
    };
  }
}
