export const config = {
  openai: {
    model: process.env.OPENAI_MODEL ?? "gpt-4",
    maxTokens: parseInt(process.env.MAX_TOKENS ?? "512", 10),
    temperatureDialog: 1,
    temperatureFinal: 0,
  },
  summarization: {
    maxTurns: parseInt(process.env.MAX_SUMMARY_TURNS ?? "15", 10),
  },
  carePlan: {
    maxTurns: parseInt(process.env.MAX_CARE_PLAN_TURNS ?? "15", 10),
  },
  qa: {
    maxTurns: parseInt(process.env.MAX_QA_TURNS ?? "3", 10),
    selfConsistencyCount: parseInt(process.env.QA_SELF_CONSISTENCY_COUNT ?? "5", 10),
  },
} as const;
