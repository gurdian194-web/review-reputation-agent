export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  complete(messages: ChatMessage[]): Promise<string>;
}

function readModelText(result: unknown): string {
  if (typeof result === "string") return result;
  if (!result || typeof result !== "object") return "";
  const record = result as {
    response?: unknown;
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  if (typeof record.response === "string") return record.response;
  const content = record.choices?.[0]?.message?.content;
  return typeof content === "string" ? content : "";
}

export class WorkersAiProvider implements LlmProvider {
  readonly name = "workers-ai";

  constructor(
    private readonly ai: Ai,
    readonly model: string,
  ) {}

  async complete(messages: ChatMessage[]): Promise<string> {
    const result = await this.ai.run(this.model as keyof AiModels, {
      messages,
      max_tokens: 500,
      temperature: 0.3,
    });
    return readModelText(result).trim();
  }
}

export class ScriptedLlmProvider implements LlmProvider {
  readonly name = "scripted";
  readonly model = "scripted";

  async complete(): Promise<string> {
    return "";
  }
}

export function createLlmProvider(ai: Ai | undefined, model: string): LlmProvider {
  if (ai) return new WorkersAiProvider(ai, model);
  return new ScriptedLlmProvider();
}
