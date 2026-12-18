import { generateText, isStepCount, jsonSchema, tool, type ModelMessage, type ToolSet } from 'ai';
import { TOOLS, executeTool } from '@/lib/tools';
import type { UnifiedMessage } from './types';

const MAX_STEPS = 6;

interface GatewayRequest {
  model: string;
  instructions: string;
  history: UnifiedMessage[];
  prompt: string;
  image?: string;
  maxTokens: number;
  userId: string;
  onToolExecuted: () => void;
}

export async function generateWithGateway(req: GatewayRequest) {
  const tools: ToolSet = Object.fromEntries(
    TOOLS.map((t) => [
      t.name,
      tool({
        description: t.description,
        inputSchema: jsonSchema(t.parameters),
        execute: async (input) => {
          req.onToolExecuted();
          return JSON.parse(await executeTool(t.name, JSON.stringify(input ?? {}), req.userId));
        },
      }),
    ]),
  );

  const messages: ModelMessage[] = [
    ...req.history.flatMap((m): ModelMessage[] =>
      m.role === 'user' || m.role === 'assistant' ? [{ role: m.role, content: m.content }] : [],
    ),
    {
      role: 'user',
      content: req.image
        ? [
            { type: 'text', text: req.prompt },
            { type: 'image', image: req.image },
          ]
        : req.prompt,
    },
  ];

  const result = await generateText({
    model: req.model,
    instructions: req.instructions,
    messages,
    tools,
    maxOutputTokens: req.maxTokens,
    stopWhen: isStepCount(MAX_STEPS),
  });

  return result.text;
}
