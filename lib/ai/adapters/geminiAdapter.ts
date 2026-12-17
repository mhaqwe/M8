import { GoogleGenAI, type Content, type Part } from '@google/genai';
import { requireEnv } from '@/lib/env';
import type { Adapter } from '../types';

export const geminiAdapter: Adapter = async (req) => {
  const ai = new GoogleGenAI({ apiKey: requireEnv('GEMINI_API_KEY') });
  const system = req.messages.find((m) => m.role === 'system')?.content;
  const contents: Content[] = [];

  for (const m of req.messages) {
    if (m.role === 'user') {
      const parts: Part[] = [{ text: m.content }];
      const img = m.image?.match(/^data:([^;]+);base64,(.+)$/);
      if (img) parts.push({ inlineData: { mimeType: img[1], data: img[2] } });
      contents.push({ role: 'user', parts });
    } else if (m.role === 'assistant') {
      // الرد الأصلي يحتفظ بـ thoughtSignature المطلوب في نماذج Gemini 3
      contents.push((m.raw as Content) ?? { role: 'model', parts: [{ text: m.content }] });
    } else if (m.role === 'tool') {
      const part: Part = {
        functionResponse: { id: m.toolCallId, name: m.toolName!, response: { result: m.content } },
      };
      const last = contents[contents.length - 1];
      if (last?.role === 'user' && last.parts?.[0]?.functionResponse) last.parts.push(part);
      else contents.push({ role: 'user', parts: [part] });
    }
  }

  const res = await ai.models.generateContent({
    model: req.model,
    contents,
    config: {
      systemInstruction: system,
      maxOutputTokens: req.maxTokens,
      tools: [{
        functionDeclarations: req.tools.map((t) => ({
          name: t.name,
          description: t.description,
          parametersJsonSchema: t.parameters,
        })),
      }],
    },
  });

  const toolCalls = res.functionCalls?.map((f, i) => ({
    id: f.id ?? `gemini_${Date.now()}_${i}`,
    name: f.name ?? 'unknown',
    argumentsJson: JSON.stringify(f.args ?? {}),
  }));
  const raw = res.candidates?.[0]?.content;
  const content = raw?.parts?.filter((p) => p.text && !p.thought).map((p) => p.text).join('') ?? '';
  return { content, toolCalls, raw };
};
