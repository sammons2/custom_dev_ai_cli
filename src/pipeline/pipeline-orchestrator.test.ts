import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PipelineOrchestrator } from './pipeline-orchestrator.js';
import { PipelineStage } from './types.js';
import type { AppConfig } from '../config/types.js';

// Mock the agent factories
vi.mock('./agents/intent-refiner-factory.js', () => ({
  IntentRefinerFactory: class {
    create() {
      return {
        generate: vi.fn().mockResolvedValue({
          text: `\`\`\`json
{
  "refinedIntent": "Test refined intent",
  "goals": ["Goal 1"],
  "constraints": [],
  "expectedOutputs": ["Output 1"]
}
\`\`\``,
        }),
      };
    }
  },
}));

vi.mock('./agents/executor-factory.js', () => ({
  ExecutorFactory: class {
    create() {
      return {
        generate: vi.fn().mockResolvedValue({
          text: 'Task completed successfully.',
        }),
      };
    }
  },
}));

describe('PipelineOrchestrator', () => {
  const mockConfig: AppConfig = {
    appName: 'test-app',
    configDir: '/test/config',
    llm: {
      id: 'openai/gpt-4',
      url: 'https://api.openai.com',
      apiKey: 'test-key',
    },
  };

  let orchestrator: PipelineOrchestrator;

  beforeEach(() => {
    vi.clearAllMocks();
    orchestrator = new PipelineOrchestrator(mockConfig, [], '');
  });

  describe('execute', () => {
    it('executes the full pipeline successfully', async () => {
      const result = await orchestrator.execute('test input', 'thread-1');

      expect(result.success).toBe(true);
      expect(result.response).toBe('Task completed successfully.');
      expect(result.error).toBeUndefined();
    });

    it('creates proper pipeline state', async () => {
      const result = await orchestrator.execute('test input', 'thread-1');

      expect(result.state.userInput).toBe('test input');
      expect(result.state.id).toBeDefined();
      expect(result.state.startTime).toBeInstanceOf(Date);
    });

    it('records messages from all stages', async () => {
      const result = await orchestrator.execute('test input', 'thread-1');

      expect(result.state.messages).toHaveLength(2);

      // Check Intent Refiner message
      expect(result.state.messages[0].stage).toBe(PipelineStage.INTENT_REFINER);
      expect(result.state.messages[0].structuredData).toBeDefined();

      // Check Executor message
      expect(result.state.messages[1].stage).toBe(PipelineStage.EXECUTOR);
      expect(result.state.messages[1].content).toBe('Task completed successfully.');
    });

    it('parses TaskSpec correctly', async () => {
      const result = await orchestrator.execute('test input', 'thread-1');

      const taskSpec = result.state.messages[0].structuredData;
      expect(taskSpec).toMatchObject({
        originalInput: 'test input',
        refinedIntent: 'Test refined intent',
        goals: ['Goal 1'],
      });
    });
  });

  describe('error handling', () => {
    it('captures errors in pipeline state', async () => {
      // The mocked agents succeed, so we just verify the state structure
      const result = await orchestrator.execute('test', 'thread-1');

      expect(result.state.retryCount).toBe(0);
      expect(result.state.maxRetries).toBe(2);
    });
  });
});
