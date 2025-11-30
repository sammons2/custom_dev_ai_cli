import { describe, it, expect } from 'vitest';
import { PipelineMessageFormatter } from './pipeline-message-formatter.js';
import type { TaskSpec } from './types.js';

describe('PipelineMessageFormatter', () => {
  const formatter = new PipelineMessageFormatter();

  describe('formatIntentRefinerPrompt', () => {
    it('formats user input into intent refiner prompt', () => {
      const result = formatter.formatIntentRefinerPrompt('add a login page');

      expect(result).toContain('add a login page');
      expect(result).toContain('JSON');
      expect(result).toContain('refinedIntent');
    });

    it('includes conversation history when provided', () => {
      const result = formatter.formatIntentRefinerPrompt(
        'add a login page',
        'Previous conversation...'
      );

      expect(result).toContain('add a login page');
      expect(result).toContain('Previous conversation...');
      expect(result).toContain('Conversation History');
    });
  });

  describe('formatExecutorPrompt', () => {
    it('formats task spec into executor prompt', () => {
      const taskSpec: TaskSpec = {
        originalInput: 'add a login page',
        refinedIntent: 'Create a user login page with authentication',
        goals: ['Create login UI', 'Add authentication'],
        constraints: ['Follow existing patterns'],
        expectedOutputs: ['Login component'],
      };

      const result = formatter.formatExecutorPrompt(taskSpec);

      expect(result).toContain('add a login page');
      expect(result).toContain('Create a user login page with authentication');
      expect(result).toContain('Create login UI');
      expect(result).toContain('Add authentication');
      expect(result).toContain('Follow existing patterns');
      expect(result).toContain('Login component');
    });

    it('handles empty constraints', () => {
      const taskSpec: TaskSpec = {
        originalInput: 'test',
        refinedIntent: 'test',
        goals: ['goal'],
        constraints: [],
        expectedOutputs: ['output'],
      };

      const result = formatter.formatExecutorPrompt(taskSpec);
      expect(result).toContain('None specified');
    });

    it('includes conversation history when provided', () => {
      const taskSpec: TaskSpec = {
        originalInput: 'test',
        refinedIntent: 'test',
        goals: ['goal'],
        constraints: [],
        expectedOutputs: ['output'],
      };

      const result = formatter.formatExecutorPrompt(taskSpec, 'Previous conversation...');

      expect(result).toContain('Previous conversation...');
      expect(result).toContain('Conversation History');
    });
  });

  describe('parseTaskSpec', () => {
    it('parses valid JSON response', () => {
      const response = `Here's my analysis:

\`\`\`json
{
  "refinedIntent": "Create a login page",
  "goals": ["Build UI", "Add validation"],
  "constraints": ["Use existing auth"],
  "expectedOutputs": ["Login component"]
}
\`\`\`

This covers the main requirements.`;

      const result = formatter.parseTaskSpec(response, 'add login');

      expect(result.originalInput).toBe('add login');
      expect(result.refinedIntent).toBe('Create a login page');
      expect(result.goals).toEqual(['Build UI', 'Add validation']);
      expect(result.constraints).toEqual(['Use existing auth']);
      expect(result.expectedOutputs).toEqual(['Login component']);
    });

    it('handles missing fields gracefully', () => {
      const response = `\`\`\`json
{
  "refinedIntent": "Do something"
}
\`\`\``;

      const result = formatter.parseTaskSpec(response, 'original');

      expect(result.refinedIntent).toBe('Do something');
      expect(result.goals).toEqual([]);
      expect(result.constraints).toEqual([]);
      expect(result.expectedOutputs).toEqual([]);
    });

    it('falls back gracefully on invalid JSON', () => {
      const response = 'Just some text without JSON';

      const result = formatter.parseTaskSpec(response, 'original input');

      expect(result.originalInput).toBe('original input');
      expect(result.refinedIntent).toBe('Just some text without JSON');
      expect(result.goals).toEqual(['original input']);
    });

    it('handles malformed JSON', () => {
      const response = `\`\`\`json
{ invalid json here
\`\`\``;

      const result = formatter.parseTaskSpec(response, 'test');

      expect(result.originalInput).toBe('test');
      expect(result.goals).toEqual(['test']);
    });
  });
});
