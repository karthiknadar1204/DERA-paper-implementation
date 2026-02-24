import type {
  TaskConfig,
  RunResult,
  AgentMessage,
  WorkflowInput,
  ChatMessage,
} from "./types";
import { getDeciderResponse, parseScratchpad } from "../agents/decider";
import { getResearcherResponse, parseResearcherDone } from "../agents/researcher";
import { config } from "../config";

export interface RunDERAOptions {
  initialDraft?: string;
}

export async function runDERA(
  taskConfig: TaskConfig,
  input: WorkflowInput,
  options?: RunDERAOptions
): Promise<RunResult> {
  const { openai: openaiConfig } = config;
  const dialogLog: AgentMessage[] = [];
  let scratchpad = "";
  const logPrefix = `[DERA ${taskConfig.taskId}]`;

  let draft: string;
  if (options?.initialDraft !== undefined) {
    draft = options.initialDraft;
    console.log(`${logPrefix} Using provided initial draft (${draft.length} chars)`);
  } else {
    const initial = taskConfig.initialPromptBuilder(input);
    draft = await getDeciderResponse(
      [
        { role: "system", content: initial.system },
        { role: "user", content: initial.user },
      ],
      {
        temperature: openaiConfig.temperatureDialog,
        maxTokens: openaiConfig.maxTokens,
      }
    );
    console.log(`${logPrefix} Initial draft:\n${draft}\n`);
  }

  let turn = 0;
  let done = false;
  while (turn < taskConfig.maxTurns && !done) {
    turn++;
    console.log(`${logPrefix} --- Turn ${turn} ---`);
    const researcherPrompt = taskConfig.researcherPromptBuilder({
      draft,
      input,
      scratchpad: taskConfig.useScratchpad ? scratchpad : undefined,
      dialogLog,
    });
    const researcherContent = await getResearcherResponse(
      [
        { role: "system", content: researcherPrompt.system },
        { role: "user", content: researcherPrompt.user },
      ],
      {
        temperature: openaiConfig.temperatureDialog,
        maxTokens: openaiConfig.maxTokens,
      }
    );
    dialogLog.push({ role: "researcher", content: researcherContent });
    console.log(`${logPrefix} Researcher:\n${researcherContent}\n`);
    done = parseResearcherDone(researcherContent, taskConfig.researcherDoneToken);
    if (done) {
      console.log(`${logPrefix} Researcher signaled done (${taskConfig.researcherDoneToken}). Ending dialog.\n`);
      break;
    }

    const deciderPrompt = taskConfig.deciderPromptBuilder({
      researcherMessage: researcherContent,
      draft,
      scratchpad,
      dialogLog,
      input,
    });
    const deciderMessages: ChatMessage[] = [
      { role: "system", content: deciderPrompt.system },
      { role: "user", content: deciderPrompt.user },
    ];
    const deciderContent = await getDeciderResponse(deciderMessages, {
      temperature: openaiConfig.temperatureDialog,
      maxTokens: openaiConfig.maxTokens,
    });
    dialogLog.push({ role: "decider", content: deciderContent });
    console.log(`${logPrefix} Decider:\n${deciderContent}\n`);

    if (taskConfig.useScratchpad) {
      const addition = parseScratchpad(deciderContent);
      if (addition) scratchpad += (scratchpad ? "\n" : "") + addition;
    }
  }

  if (!done && turn >= taskConfig.maxTurns) {
    console.log(`${logPrefix} Max turns (${taskConfig.maxTurns}) reached. Ending dialog.\n`);
  }

  const finalSamplingCount = taskConfig.finalSamplingCount ?? 1;
  const parseAnswer = taskConfig.parseAnswerFromResponse;

  if (finalSamplingCount > 1 && parseAnswer) {
    const finalPrompt = taskConfig.finalPromptBuilder({
      draft,
      scratchpad,
      dialogLog,
      input,
    });
    const votes: string[] = [];
    for (let i = 0; i < finalSamplingCount; i++) {
      const content = await getDeciderResponse(
        [
          { role: "system", content: finalPrompt.system },
          { role: "user", content: finalPrompt.user },
        ],
        {
          temperature: openaiConfig.temperatureFinal,
          maxTokens: openaiConfig.maxTokens,
        }
      );
      votes.push(parseAnswer(content));
    }
    const voteDistribution: Record<string, number> = {};
    for (const v of votes) {
      voteDistribution[v] = (voteDistribution[v] ?? 0) + 1;
    }
    const majority = Object.entries(voteDistribution).sort((a, b) => b[1] - a[1])[0];
    const finalOutput = majority ? majority[0] : votes[0] ?? "";
    console.log(`${logPrefix} Final output (voted): ${finalOutput}`);
    console.log(`${logPrefix} Vote distribution:`, voteDistribution);

    return {
      finalOutput,
      dialogLog,
      voteDistribution,
    };
  }

  const finalPrompt = taskConfig.finalPromptBuilder({
    draft,
    scratchpad,
    dialogLog,
    input,
  });
  const finalOutput = await getDeciderResponse(
    [
      { role: "system", content: finalPrompt.system },
      { role: "user", content: finalPrompt.user },
    ],
    {
      temperature: openaiConfig.temperatureFinal,
      maxTokens: openaiConfig.maxTokens,
    }
  );
  console.log(`${logPrefix} Final output:\n${finalOutput}\n`);

  return {
    finalOutput,
    dialogLog,
    ...(taskConfig.useScratchpad && { scratchpad }),
  };
}
