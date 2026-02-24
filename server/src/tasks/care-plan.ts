import type { WorkflowInput, RunResult, TaskConfig } from "../dera/types";
import { runDERA } from "../dera/workflow";
import { config } from "../config";
import {
  carePlanInitial,
  researcherCarePlan,
  deciderCarePlanDialog,
  carePlanFinal,
} from "../prompts";

export interface CarePlanInput {
  transcript: string;
}

export interface CarePlanResult {
  carePlan: string;
  dialogLog: RunResult["dialogLog"];
  scratchpad: string;
}

function buildTaskConfig(): TaskConfig {
  return {
    taskId: "care-plan",
    maxTurns: config.carePlan.maxTurns,
    useScratchpad: true,
    researcherDoneToken: "[DONE]",
    initialPromptBuilder(input) {
      const work = input as Extract<WorkflowInput, { task: "care-plan" }>;
      return carePlanInitial(work.transcript);
    },
    researcherPromptBuilder({ draft, input, scratchpad, dialogLog }) {
      const work = input as Extract<WorkflowInput, { task: "care-plan" }>;
      return researcherCarePlan({
        draft,
        transcript: work.transcript,
        scratchpad,
      });
    },
    deciderPromptBuilder({ researcherMessage, draft, scratchpad }) {
      return deciderCarePlanDialog({
        researcherMessage,
        draft,
        scratchpad,
      });
    },
    finalPromptBuilder({ draft, scratchpad }) {
      return carePlanFinal({ draft, scratchpad });
    },
  };
}

export async function runCarePlan(input: CarePlanInput): Promise<CarePlanResult> {
  const taskConfig = buildTaskConfig();
  const workflowInput: WorkflowInput = {
    task: "care-plan",
    transcript: input.transcript,
  };
  const result = await runDERA(taskConfig, workflowInput);
  return {
    carePlan: result.finalOutput,
    dialogLog: result.dialogLog,
    scratchpad: result.scratchpad ?? "",
  };
}
