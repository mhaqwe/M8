import OpenAI from 'openai';
import { requireEnv } from '@/lib/env';
import type { Adapter } from '../types';

export const openaiAdapter: Adapter = async (req) => {
  const client = new OpenAI({ apiKey: requireEnv('OPENAI_API_KEY') });

  const messages = req.messages.map((m): OpenAI.Chat.Completions.ChatCompletionMessageParam => {
    if (m.role === 'tool') return { role: 'tool', tool_call_id: m.toolCallId!, content: m.content };
    if (m.role === 'system') return { role: 'system', content: m.content };
    if (m.role === 'assistant') {
      return {
        role: 'assistant',
        content: m.content || null,
        ...(m.toolCalls && {
          tool_calls: m.toolCalls.map((t) => ({
            id: t.id,
            type: 'function' as const,
            function: { name: t.name, arguments: t.argumentsJson },
          })),
        }),
      };
    }
    if (!m.image) return { role: 'user', content: m.content };
    return {
      role: 'user',
      content: [
        { type: 'text', text: m.content },
        { type: 'image_url', image_url: { url: m.image } },
      ],
    };
  });

  const completion = await client.chat.completions.create({
    model: req.model,
    messages,
    max_completion_tokens: req.maxTokens,
    tools: req.tools.map((t) => ({ type: 'function' as const, function: t })),
  });

  const choice = completion.choices[0].message;
  const toolCalls = choice.tool_calls?.flatMap((t) =>
    t.type === 'function'
      ? [{ id: t.id, name: t.function.name, argumentsJson: t.function.arguments }]
      : [],
  );
  return { content: choice.content ?? '', toolCalls };
};
