import { NextResponse } from 'next/server';
import { z } from 'zod';
import { writeSupplierMessage } from '@/lib/agents/fixer';
import { supplierFindings } from '@/lib/agents/fixer-rules';
import { LlmError } from '@/lib/llm';
import { findingSchema, languageSchema } from '@/lib/schemas';

export const runtime = 'nodejs';
export const maxDuration = 60;

const bodySchema = z.object({ findings: z.array(findingSchema).min(1).max(60), language: languageSchema, invoiceNumber: z.string().max(200).nullable() });

export async function POST(request: Request): Promise<NextResponse> {
  if (Number(request.headers.get('content-length') ?? 0) > 200_000) return NextResponse.json({ error: 'The request is too large.' }, { status: 413 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !supplierFindings(parsed.data.findings).length) return NextResponse.json({ error: 'There is no problem to write about.' }, { status: 400 });
  try {
    const { findings, language, invoiceNumber } = parsed.data;
    return NextResponse.json(await writeSupplierMessage(findings, language, invoiceNumber, request.signal));
  } catch (error) {
    console.error('message failed:', error instanceof LlmError ? error.kind : 'unexpected');
    return NextResponse.json({ error: error instanceof LlmError ? error.message : 'The message could not be written. Please try again.' }, { status: 502 });
  }
}
