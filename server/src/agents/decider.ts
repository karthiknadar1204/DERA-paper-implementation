import type { ChatMessage } from "../dera/types";
import { getOpenAIClient } from "../openai/client";
import { config } from "../config";

export interface DeciderOptions {
  temperature: number;
  maxTokens: number;
}

export async function getDeciderResponse(
  messages: ChatMessage[],
  options: DeciderOptions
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
    throw new Error("Decider returned empty response");
  }
  return content;
}

const SCRATCHPAD_REGEX = /\[SCRATCHPAD:\s*([\s\S]*?)(?:\]\s*$|$)/im;

export function parseScratchpad(content: string): string | undefined {
  const match = content.match(SCRATCHPAD_REGEX);
  const value = match?.[1]?.trim();
  return value && value.length > 0 ? value : undefined;
}
