import type { ChatMessage } from "../dera/types";
import { getOpenAIClient } from "../openai/client";
import { config } from "../config";

export interface ResearcherOptions {
  temperature: number;
  maxTokens: number;
}

export async function getResearcherResponse(
  messages: ChatMessage[],
  options: ResearcherOptions
): Promise<string> {
  const client = getOpenAIClient();
  const completion = await client.chat.completions.create({
    model: config.openai.model,
    messages,
    temperature: options.temperature,
    max_tokens: options.maxTokens,
  });
  const content = completion.choices[0]?.message?.content;
  if (content == null) {
    throw new Error("Researcher returned empty response");
  }
  return content;
}


export function parseResearcherDone(content: string, doneToken: string): boolean {
  const normalized = doneToken.trim().toUpperCase();
  return content.toUpperCase().includes(normalized);
}
