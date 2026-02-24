import type { WorkflowInput, RunResult, TaskConfig } from "../dera/types";
import { runDERA } from "../dera/workflow";
import { getDeciderResponse } from "../agents/decider";
import { config } from "../config";
import {
  qaInitialAnswer,
  qaDeciderInitial,
  researcherQA,
  deciderQADialog,
  qaFinal,
} from "../prompts";

export interface QAInput {
  question: string;
  options?: string[];
}

export interface QAResult {
  answer: string;
  dialogLog: RunResult["dialogLog"];
  voteDistribution?: Record<string, number>;
}

function parseAnswer(content: string): string {
  const trimmed = content.trim();
  const answerMatch = trimmed.match(/(?:Answer:\s*)(.+?)(?:\n|$)/im);
  const captured = answerMatch?.[1]?.trim();
  if (captured) return captured;
  const lines = trimmed.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const last = lines[lines.length - 1];
  if (last !== undefined) {
    if (/^[A-D]$/i.test(last)) return last.toUpperCase();
    return last;
  }
  return trimmed;
}

function buildTaskConfig(): TaskConfig {
  return {
    taskId: "qa",
    maxTurns: config.qa.maxTurns,
    useScratchpad: false,
    researcherDoneToken: "STOP",
    initialPromptBuilder(input) {
      const work = input as Extract<WorkflowInput, { task: "qa" }>;
      return qaDeciderInitial(
        work.question,
        {},
        work.options
      );
    },
    researcherPromptBuilder({ draft, input }) {
      const work = input as Extract<WorkflowInput, { task: "qa" }>;
      return researcherQA(work.question, draft);
    },
    deciderPromptBuilder({ researcherMessage, draft, input }) {
      const work = input as Extract<WorkflowInput, { task: "qa" }>;
      return deciderQADialog({
        researcherMessage,
        draft,
        question: work.question,
      });
    },
    finalPromptBuilder({ dialogLog, input }) {
      const work = input as Extract<WorkflowInput, { task: "qa" }>;
      return qaFinal(work.question, dialogLog);
    },
    finalSamplingCount: config.qa.selfConsistencyCount,
    parseAnswerFromResponse: parseAnswer,
  };
}

export async function runQA(input: QAInput): Promise<QAResult> {
  const workflowInput: WorkflowInput = {
    task: "qa",
    question: input.question,
    options: input.options,
  };

  const count = config.qa.selfConsistencyCount;
  const initialPrompt = qaInitialAnswer(input.question, input.options);
  const messages = [
    { role: "system" as const, content: initialPrompt.system },
    { role: "user" as const, content: initialPrompt.user },
  ];
  const answers: string[] = [];
  for (let i = 0; i < count; i++) {
    const content = await getDeciderResponse(messages, {
      temperature: config.openai.temperatureFinal,
      maxTokens: config.openai.maxTokens,
    });
    answers.push(parseAnswer(content));
  }
  const voteDistribution: Record<string, number> = {};
  for (const a of answers) {
    voteDistribution[a] = (voteDistribution[a] ?? 0) + 1;
  }

  const deciderInitial = qaDeciderInitial(
    input.question,
    voteDistribution,
    input.options
  );
  const draft = await getDeciderResponse(
    [
      { role: "system", content: deciderInitial.system },
      { role: "user", content: deciderInitial.user },
    ],
    {
      temperature: config.openai.temperatureDialog,
      maxTokens: config.openai.maxTokens,
    }
  );

  const taskConfig = buildTaskConfig();
  const result = await runDERA(taskConfig, workflowInput, {
    initialDraft: draft,
  });

  return {
    answer: result.finalOutput,
    dialogLog: result.dialogLog,
    voteDistribution: result.voteDistribution,
  };
}
