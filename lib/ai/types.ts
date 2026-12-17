export type AIProviderName = 'openai' | 'gemini' | 'anthropic';

export const AVAILABLE_MODELS: Record<string, { provider: AIProviderName; label: string }> = {
  'gpt-4o-mini': { provider: 'openai', label: 'OpenAI GPT-4o Mini' },
  'gpt-4o': { provider: 'openai', label: 'OpenAI GPT-4o' },
  'gemini-3.5-flash-lite': { provider: 'gemini', label: 'Gemini 3.5 Flash-Lite' },
  'gemini-3.8-flash': { provider: 'gemini', label: 'Gemini 3.8 Flash' },
  'claude-sonnet-5-5': { provider: 'anthropic', label: 'Claude Sonnet 5.5' },
};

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
