/**
 * Pipeline stage identifiers
 */
export enum PipelineStage {
  INTENT_REFINER = 'intent_refiner',
  EXECUTOR = 'executor',
}

/**
 * TaskSpec - output of the Intent Refiner agent
 * Represents a refined, structured version of the user's request
 */
export interface TaskSpec {
  /** Original user input */
  originalInput: string;
  /** Clear, unambiguous statement of what the user wants */
  refinedIntent: string;
  /** List of specific, measurable objectives */
  goals: string[];
  /** Any limitations or requirements mentioned or implied */
  constraints: string[];
  /** What deliverables the user expects */
  expectedOutputs: string[];
}

/**
 * PipelineMessage - a message passed between pipeline stages
 */
export interface PipelineMessage {
  /** Which stage produced this message */
  stage: PipelineStage;
  /** When the message was created */
  timestamp: Date;
  /** Raw text content */
  content: string;
  /** Parsed structured data (TaskSpec) */
  structuredData?: TaskSpec;
  /** Error message if this was a failed attempt */
  error?: string;
}

/**
 * PipelineState - tracks the current state of pipeline execution
 */
export interface PipelineState {
  /** Unique identifier for this pipeline run */
  id: string;
  /** Original user input */
  userInput: string;
  /** Current stage being executed */
  currentStage: PipelineStage;
  /** All messages produced during execution */
  messages: PipelineMessage[];
  /** Number of retry attempts made */
  retryCount: number;
  /** Maximum retry attempts allowed */
  maxRetries: number;
  /** When pipeline execution started */
  startTime: Date;
}

/**
 * PipelineResult - final output of pipeline execution
 */
export interface PipelineResult {
  /** Whether the pipeline completed successfully */
  success: boolean;
  /** Final response to show the user (from Executor) */
  response: string;
  /** Full pipeline state for debugging/logging */
  state: PipelineState;
  /** Error message if pipeline failed */
  error?: string;
}
