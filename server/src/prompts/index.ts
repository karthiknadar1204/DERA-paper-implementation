
const SUMMARY_SECTIONS =
  "Demographics, Pertinent Positives, Pertinent Negatives, Pertinent Unknowns, Medical History, Other.";

export function summarizationInitial(transcript: string): { system: string; user: string } {
  return {
    system: `You are Person A (Decider). Your role is to produce a structured medical summary of the doctor-patient conversation.
Output exactly 6 sections in paragraph format: ${SUMMARY_SECTIONS}
Be factual and complete. Base everything on the transcript only.`,
    user: `Transcript:\n${transcript}\n\nProduce the initial summary.`,
  };
}

export function summarizationCorruption(
  summary: string,
  level: "low" | "medium" | "high"
): { system: string; user: string } {
  const count = level === "low" ? 3 : level === "medium" ? 5 : 7;
  return {
    system: `You are a synthetic error injector. Introduce exactly ${count} factual errors (hallucinations or wrong details) into the following summary. Keep the same structure and length. Output only the corrupted summary.`,
    user: summary,
  };
}

export function deciderSummarizationDialog(params: {
  researcherMessage: string;
  draft: string;
  scratchpad: string;
}): { system: string; user: string } {
  return {
    system: `You are Person A (Decider). You are in a dialog with Person B (Researcher) who reviews your summary.
Respond to their suggestions. If you agree, add the change to [SCRATCHPAD: ...]. Be confident but open to compelling arguments.
Current scratchpad (accepted edits):\n${params.scratchpad || "(none yet)"}`,
    user: `Current draft summary:\n${params.draft}\n\nResearcher says:\n${params.researcherMessage}\n\nYour response. Use [RESPONSE: ...] for your reply and [SCRATCHPAD: ...] for any new accepted edit.`,
  };
}

export function researcherSummarization(params: {
  draft: string;
  transcript: string;
  scratchpad?: string;
}): { system: string; user: string } {
  return {
    system: `You are Person B (Researcher). Review the summary section-by-section against the transcript.
Point out: ungrounded text (hallucinations), omissions, or errors. Suggest corrections grounded in the dialog.
Cover only: Pertinent Positives, Negatives, Unknowns, Medical History. When satisfied, output [STOP].`,
    user: `Transcript:\n${params.transcript}\n\nCurrent summary:\n${params.draft}\n\nReview and suggest improvements. End with [STOP] when done.`,
  };
}

export function summarizationFinal(params: {
  draft: string;
  scratchpad: string;
}): { system: string; user: string } {
  return {
    system: `You are Person A (Decider). Revise the summary by applying all scratchpad edits. Output the final summary only, with the same 6 sections: ${SUMMARY_SECTIONS}.`,
    user: `Original draft:\n${params.draft}\n\nScratchpad edits to apply:\n${params.scratchpad}\n\nFinal revised summary:`,
  };
}

const CARE_PLAN_SECTIONS =
  "Medications, Referrals, Tests, Lifestyle, Supportive Care.";

export function carePlanInitial(transcript: string): { system: string; user: string } {
  return {
    system: `You are Person A (Decider). Generate a physician-facing care plan with 5 sections: ${CARE_PLAN_SECTIONS}.
Base suggestions on the conversation. Be relevant and accurate.`,
    user: `Transcript:\n${transcript}\n\nProduce the initial care plan.`,
  };
}

export function deciderCarePlanDialog(params: {
  researcherMessage: string;
  draft: string;
  scratchpad: string;
}): { system: string; user: string } {
  return {
    system: `You are Person A (Decider). Person B (Researcher) suggests improvements to the care plan.
Respond and add accepted suggestions to [SCRATCHPAD: ...]. Current scratchpad:\n${params.scratchpad || "(none)"}`,
    user: `Draft care plan:\n${params.draft}\n\nResearcher:\n${params.researcherMessage}\n\nYour response with [RESPONSE: ...] and [SCRATCHPAD: ...] if needed.`,
  };
}

export function researcherCarePlan(params: {
  draft: string;
  transcript: string;
  scratchpad?: string;
}): { system: string; user: string } {
  return {
    system: `You are Person B (Researcher). Review the care plan section-by-section. Suggest additions (e.g. drug interactions, safe practices) or corrections. When satisfied, output [DONE].`,
    user: `Transcript:\n${params.transcript}\n\nCare plan:\n${params.draft}\n\nReview and suggest. End with [DONE] when done.`,
  };
}

export function carePlanFinal(params: { draft: string; scratchpad: string }): {
  system: string;
  user: string;
} {
  return {
    system: `You are Person A (Decider). Revise the care plan using the scratchpad. Output the final plan with 5 sections: ${CARE_PLAN_SECTIONS}.`,
    user: `Draft:\n${params.draft}\n\nScratchpad:\n${params.scratchpad}\n\nFinal care plan:`,
  };
}

export function qaInitialAnswer(question: string, options?: string[]): {
  system: string;
  user: string;
} {
  const opts = options?.length
    ? `Options:\n${options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join("\n")}`
    : "";
  return {
    system: `You are a medical expert. Answer the question concisely. ${options?.length ? "Output the letter (A-D) of the best answer, or the exact answer phrase." : "Output a short phrase as the answer."}`,
    user: `${question}\n${opts}`.trim(),
  };
}

export function qaDeciderInitial(
  question: string,
  voteDistribution: Record<string, number>,
  options?: string[]
): { system: string; user: string } {
  const distText = Object.entries(voteDistribution)
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");
  return {
    system: `You are Person A (Decider). You have initial vote distribution from self-consistency: ${distText}.
State your current answer and reasoning. Be open to the Researcher's feedback.`,
    user: `Question: ${question}\n${options?.length ? "Options: " + options.join(" / ") : ""}\n\nVote distribution: ${distText}\n\nProvide your initial answer and reasoning.`,
  };
}

export function researcherQA(question: string, draft: string): {
  system: string;
  user: string;
} {
  return {
    system: `You are Person B (Researcher). Point out key parts of the question (e.g. "Consider lab results"). Quote text. Keep to 3-4 sentences. End with STOP.`,
    user: `Question: ${question}\n\nDecider's current answer/reasoning:\n${draft}\n\nYour feedback. End with STOP.`,
  };
}

export function deciderQADialog(params: {
  researcherMessage: string;
  draft: string;
  question: string;
}): { system: string; user: string } {
  return {
    system: `You are Person A (Decider). Rethink based on the Researcher's feedback. Output: Answer: <PHRASE or LETTER> then Response: <MESSAGE>.`,
    user: `Question: ${params.question}\n\nResearcher: ${params.researcherMessage}\n\nYour current draft: ${params.draft}\n\nAnswer: ...\nResponse: ...`,
  };
}

export function qaFinal(question: string, dialogLog: { role: string; content: string }[]): {
  system: string;
  user: string;
} {
  const dialogText = dialogLog
    .map((m) => `[${m.role}]: ${m.content}`)
    .join("\n\n");
  return {
    system: `You are Person A (Decider). Given the question and the full dialog, output only the final answer (short phrase or letter A-D).`,
    user: `Question: ${question}\n\nDialog:\n${dialogText}\n\nFinal answer:`,
  };
}
