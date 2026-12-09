import type { LocalizedText } from '@marginalia/contract';
import { z } from 'zod';

export const localizedTextSchema: z.ZodType<LocalizedText> = z.object({
  ka: z.string().min(1),
  en: z.string().min(1),
});
