// AGENT 4: FIXER. Uses AI to write the message. It is never sent automatically.
import { z } from 'zod';
import { generateJson } from '../llm';
import { inventedNumber, missingNumber, supplierFindings } from './fixer-rules';
import { DOC_LABELS, LANGUAGE_LABELS, type Finding, type Language, type SupplierMessage } from '../schemas';

const answerSchema = z.object({
  subject: z.string().min(1),
  greeting: z.string().min(1),
  intro: z.string().min(1),
  problems: z.array(z.string().min(1)),
  request: z.string().min(1),
  closing: z.string().min(1),
});
type Answer = z.infer<typeof answerSchema>;
const toBody = (a: Answer): string =>
  [a.greeting, a.intro, a.problems.map((p) => `- ${p.trim().replace(/^[-\u2022*]\s*/, '')}`).join('\n'), a.request, a.closing].map((t) => t.trim()).join('\n\n');

const SYSTEM = `You are the Fixer. You write one short, polite business message from an importer to the supplier, before the goods are shipped.
The message lists each problem with the exact values and the document where each value is printed, and asks the supplier to confirm which value is right and to send a corrected document before shipping.
Rules:
- Use only the values in the DATA section. Never invent a value, a name, a date or a deadline.
- Do not say or suggest which document is right.
- Do not mention AI, risk scores, fines or laws.
- Plain text only. Use simple words. At most 130 words in total.
- subject: at most 10 words. greeting: neutral, such as "Dear supplier,". intro: one short sentence.
- problems: exactly one sentence for each problem in the data, in the same order. If a value is missing, say that it is missing.
- request: ask the supplier to confirm which value is right, or to add the missing value, and to send a corrected document before shipping.
- closing: neutral, such as "Kind regards,", without a name or a placeholder.`;

export async function writeSupplierMessage(findings: Finding[], language: Language, invoiceNumber: string | null, signal?: AbortSignal): Promise<SupplierMessage> {
  const problems = supplierFindings(findings);
  const data = problems.map((f) => ({
    problem: f.title,
    details: f.explanation,
    values: f.values.map((v) => ({ document: DOC_LABELS[v.document], value: f.code === 'MISSING_FIELD' ? null : v.value })),
  }));
  const answer = await generateJson({
    system: SYSTEM,
    prompt: `Write the subject and the body in ${language === 'zh' ? 'Simplified Chinese' : LANGUAGE_LABELS[language]}. Keep numbers and units as they are.\nDATA:\n${JSON.stringify(data)}`,
    schema: answerSchema,
    check: (a) => {
      if (a.problems.length !== problems.length) return `it has ${a.problems.length} problems, but the data has ${problems.length}.`;
      const invented = inventedNumber(`${a.subject}\n${toBody(a)}`, problems);
      if (invented !== null) return `it contains the number ${invented}, which is not in the data.`;
      const missing = missingNumber(a.problems, problems);
      return missing === null ? null : `the value ${missing} is missing from its problem.`;
    },
    signal,
  });
  // The invoice number comes from the document, not from the AI.
  const subject = invoiceNumber && !answer.subject.includes(invoiceNumber) ? `${answer.subject.trim().slice(0, 150)} (${invoiceNumber.slice(0, 40)})` : answer.subject.trim().slice(0, 200);
  return { subject, body: toBody(answer).slice(0, 4000), language };
}
