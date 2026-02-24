import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";

export interface AgentMessage {
  role: "researcher" | "decider";
  content: string;
}

export interface AgentCallResult {
  content: string;
  scratchpadAddition?: string;
  done?: boolean;
}

export type WorkflowInput =
  | { task: "summarization"; transcript: string; corruptionLevel?: "low" | "medium" | "high" }
  | { task: "care-plan"; transcript: string }
  | { task: "qa"; question: string; options?: string[] };

export type InitialPromptBuilder = (input: WorkflowInput) => { system: string; user: string };

export type ResearcherPromptBuilder = (params: {
  draft: string;
  input: WorkflowInput;
  scratchpad?: string;
  dialogLog: AgentMessage[];
}) => { system: string; user: string };

export type DeciderPromptBuilder = (params: {
  researcherMessage: string;
  draft: string;
  scratchpad: string;
  dialogLog: AgentMessage[];
  input: WorkflowInput;
}) => { system: string; user: string };

export type FinalPromptBuilder = (params: {
  draft: string;
  scratchpad: string;
  dialogLog: AgentMessage[];
  input: WorkflowInput;
}) => { system: string; user: string };

export interface TaskConfig {
  taskId: string;
  maxTurns: number;
  useScratchpad: boolean;
  researcherDoneToken: string;
  initialPromptBuilder: InitialPromptBuilder;
  researcherPromptBuilder: ResearcherPromptBuilder;
  deciderPromptBuilder: DeciderPromptBuilder;
  finalPromptBuilder: FinalPromptBuilder;
  selfConsistencyCount?: number;
  finalSamplingCount?: number;
  parseAnswerFromResponse?: (content: string) => string;
}

export interface RunResult {
  finalOutput: string;
  dialogLog: AgentMessage[];
  scratchpad?: string;
  voteDistribution?: Record<string, number>;
}

export type ChatMessage = ChatCompletionMessageParam;
