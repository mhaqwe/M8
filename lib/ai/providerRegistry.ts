import { openaiAdapter } from './adapters/openaiAdapter';
import { geminiAdapter } from './adapters/geminiAdapter';
import { anthropicAdapter } from './adapters/anthropicAdapter';
import type { Adapter, AIProviderName } from './types';

// العملاء تُنشأ عند الاستخدام فقط، فلا يعطل مفتاح ناقص بقية المزودين
export const adapters: Record<AIProviderName, Adapter> = {
  openai: openaiAdapter,
  gemini: geminiAdapter,
  anthropic: anthropicAdapter,
};
