import { z } from 'zod';
import a from '@/data/demo/a.json';
import aCorrected from '@/data/demo/a-corrected.json';
import b from '@/data/demo/b.json';
import c from '@/data/demo/c.json';
import { checkOutputSchema, supplierMessageSchema } from './schemas';
import type { SampleId } from './samples';

/** One saved AI result. The Matcher and the score are not saved: they run again on `output.documents`. */
export const savedResultSchema = z.object({
  recordedAt: z.string(),
  origin: z.enum(['live', 'hand-written']),
  model: z.string(),
  output: checkOutputSchema,
  messages: z.object({ en: supplierMessageSchema, tr: supplierMessageSchema, zh: supplierMessageSchema }).nullable(),
});
export type SavedResult = z.infer<typeof savedResultSchema>;

const FILES: Record<SampleId | 'a-corrected', unknown> = { a, 'a-corrected': aCorrected, b, c };
export const loadSaved = (id: SampleId | 'a-corrected'): SavedResult => savedResultSchema.parse(FILES[id]);
