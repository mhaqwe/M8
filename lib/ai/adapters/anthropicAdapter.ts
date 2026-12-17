import Anthropic from '@anthropic-ai/sdk';
import { requireEnv } from '@/lib/env';
import type { Adapter } from '../types';

type ImageType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

export const anthropicAdapter: Adapter = async (req) => {
  const client = new Anthropic({ apiKey: requireEnv('ANTHROPIC_API_KEY') });
  const system = req.messages.find((m) => m.role === 'system')?.content;
  const messages: Anthropic.MessageParam[] = [];

  for (const m of req.messages) {
    if (m.role === 'user') {
      const blocks: Anthropic.ContentBlockParam[] = [];
      const img = m.image?.match(/^data:(image\/(?:jpeg|png|gif|webp));base64,(.+)$/);
      if (img) {
        blocks.push({
          type: 'image',
          source: { type: 'base64', media_type: img[1] as ImageType, data: img[2] },
        });
      }
      blocks.push({ type: 'text', text: m.content });
      messages.push({ role: 'user', content: blocks });
    } else if (m.role === 'assistant') {
      messages.push({
        role: 'assistant',
        content: (m.raw as Anthropic.ContentBlockParam[]) ?? m.content,
      });
    } else if (m.role === 'tool') {
      const block: Anthropic.ToolResultBlockParam = {
        type: 'tool_result',
        tool_use_id: m.toolCallId!,
        content: m.content,
      };
      const last = messages[messages.length - 1];
      if (last?.role === 'user' && Array.isArray(last.content) && last.content[0]?.type === 'tool_result') {
        last.content.push(block);
      } else {
        messages.push({ role: 'user', content: [block] });
      }
    }
  }

  const res = await client.messages.create({
    model: req.model,
    max_tokens: req.maxTokens,
    system,
    messages,
    tools: req.tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.parameters as Anthropic.Tool.InputSchema,
    })),
  });

  let content = '';
  const toolCalls = [];
  for (const b of res.content) {
    if (b.type === 'text') content += b.text;
    if (b.type === 'tool_use') {
      toolCalls.push({ id: b.id, name: b.name, argumentsJson: JSON.stringify(b.input) });
    }
  }
  return { content, toolCalls: toolCalls.length ? toolCalls : undefined, raw: res.content };
};
