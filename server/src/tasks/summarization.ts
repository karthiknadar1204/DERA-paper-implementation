import type { WorkflowInput, RunResult, TaskConfig } from "../dera/types";
import { runDERA } from "../dera/workflow";
import { getDeciderResponse } from "../agents/decider";
import { config } from "../config";
import {
  summarizationInitial,
  summarizationCorruption,
  researcherSummarization,
  deciderSummarizationDialog,
  summarizationFinal,
} from "../prompts";

export interface SummarizationInput {
  transcript: string;
  corruptionLevel?: "low" | "medium" | "high";
}

export interface SummarizationResult {
  summary: string;
  dialogLog: RunResult["dialogLog"];
  scratchpad: string;
}

function buildTaskConfig(): TaskConfig {
  return {
    taskId: "summarization",
    maxTurns: config.summarization.maxTurns,
    useScratchpad: true,
    researcherDoneToken: "[STOP]",
    initialPromptBuilder(input) {
      const work = input as Extract<WorkflowInput, { task: "summarization" }>;
      return summarizationInitial(work.transcript);
    },
    researcherPromptBuilder({ draft, input, scratchpad, dialogLog }) {
      const work = input as Extract<WorkflowInput, { task: "summarization" }>;
      return researcherSummarization({
        draft,
        transcript: work.transcript,
        scratchpad,
      });
    },
    deciderPromptBuilder({ researcherMessage, draft, scratchpad }) {
      return deciderSummarizationDialog({
        researcherMessage,
        draft,
        scratchpad,
      });
    },
    finalPromptBuilder({ draft, scratchpad }) {
      return summarizationFinal({ draft, scratchpad });
    },
  };
}

async function maybeCorrupt(
  draft: string,
  level: "low" | "medium" | "high"
): Promise<string> {
  const { system, user } = summarizationCorruption(draft, level);
  return getDeciderResponse(
    [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    {
      temperature: config.openai.temperatureDialog,
      maxTokens: config.openai.maxTokens,
    }
  );
}

export async function runSummarization(
  input: SummarizationInput
): Promise<SummarizationResult> {
  const taskConfig = buildTaskConfig();
  const workflowInput: WorkflowInput = {
    task: "summarization",
    transcript: input.transcript,
    corruptionLevel: input.corruptionLevel,
  };

  if (!input.corruptionLevel) {
    const result = await runDERA(taskConfig, workflowInput);
    return {
      summary: result.finalOutput,
      dialogLog: result.dialogLog,
      scratchpad: result.scratchpad ?? "",
    };
  }

  const initial = taskConfig.initialPromptBuilder(workflowInput);
  let draft = await getDeciderResponse(
    [
      { role: "system", content: initial.system },
      { role: "user", content: initial.user },
    ],
    {
      temperature: config.openai.temperatureDialog,
      maxTokens: config.openai.maxTokens,
    }
  );
  draft = await maybeCorrupt(draft, input.corruptionLevel);
  const result = await runDERA(taskConfig, workflowInput, {
    initialDraft: draft,
  });
  return {
    summary: result.finalOutput,
    dialogLog: result.dialogLog,
    scratchpad: result.scratchpad ?? "",
  };
}
