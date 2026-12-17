import type { ToolDefinition } from './ai/types';
import { redis } from './redis';

export const TOOLS: ToolDefinition[] = [
  {
    name: 'get_current_weather',
    description: 'حالة الطقس لمدينة (بيانات تجريبية)',
    parameters: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] },
  },
  {
    name: 'create_task_note',
    description: 'حفظ مهمة أو ملاحظة للمستخدم',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        priority: { type: 'string', enum: ['low', 'medium', 'high'] },
      },
      required: ['title'],
    },
  },
];

export async function executeTool(name: string, argsJson: string, userId: string): Promise<string> {
  try {
    const args = JSON.parse(argsJson || '{}');
    if (name === 'get_current_weather') {
      // استبدلها بخدمة طقس حقيقية
      return JSON.stringify({ city: args.city, temperature: '28°C', note: 'بيانات تجريبية' });
    }
    if (name === 'create_task_note') {
      const task = { title: args.title, priority: args.priority ?? 'medium', at: new Date().toISOString() };
      await redis().lpush(`tasks:${userId}`, task);
      return JSON.stringify({ status: 'saved', task });
    }
    return JSON.stringify({ error: `أداة غير معروفة: ${name}` });
  } catch {
    return JSON.stringify({ error: 'تعذر تنفيذ الأداة' });
  }
}
