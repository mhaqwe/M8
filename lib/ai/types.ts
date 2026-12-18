export type AIProviderName = 'openai' | 'gemini' | 'anthropic';

export const AVAILABLE_MODELS: Record<string, { provider: AIProviderName; label: string }> = {
  'openai/gpt-5.4-mini': { provider: 'openai', label: 'OpenAI GPT-5.4 Mini' },
  'openai/gpt-5.5': { provider: 'openai', label: 'OpenAI GPT-5.5' },
  'google/gemini-3.5-flash-lite': { provider: 'gemini', label: 'Gemini 3.5 Flash-Lite' },
  'google/gemini-3.8-flash': { provider: 'gemini', label: 'Gemini 3.8 Flash' },
  'anthropic/claude-sonnet-5.5': { provider: 'anthropic', label: 'Claude Sonnet 5.5' },
};

export const DEFAULT_MODEL = 'openai/gpt-5.4-mini';
export const FALLBACK_MODEL = 'google/gemini-3.5-flash-lite';

export interface ToolCall {
  id: string;
  name: string;
  argumentsJson: string;
}

export interface UnifiedMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  image?: string;
  toolCalls?: ToolCall[];
  toolCallId?: string;
  toolName?: string;
  /** رد المزود الأصلي، يعاد كما هو داخل حلقة الأدوات */
  raw?: unknown;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface GenerateRequest {
  model: string;
  messages: UnifiedMessage[];
  tools: ToolDefinition[];
  maxTokens: number;
}

export interface GenerateResponse {
  content: string;
  toolCalls?: ToolCall[];
  raw?: unknown;
}

export type Adapter = (req: GenerateRequest) => Promise<GenerateResponse>;
