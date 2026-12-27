import { z } from 'zod';

export const DOC_TYPES = ['invoice', 'packing', 'certificate'] as const;
export const docTypeSchema = z.enum(DOC_TYPES);
export type DocType = z.infer<typeof docTypeSchema>;

export const DOC_LABELS: Record<DocType, string> = {
  invoice: 'Invoice',
  packing: 'Packing list',
  certificate: 'Certificate of origin',
};

export const confidenceSchema = z.enum(['high', 'medium', 'low']);
export type Confidence = z.infer<typeof confidenceSchema>;

const field = <T extends z.ZodType>(value: T) =>
  z.object({ value: value.nullable(), confidence: confidenceSchema, sourceText: z.string().max(400).nullable() });

export const textFieldSchema = field(z.string().min(1).max(600));
export const numberFieldSchema = field(z.number().finite().nonnegative());
export type TextField = z.infer<typeof textFieldSchema>;
export type NumberField = z.infer<typeof numberFieldSchema>;

export const TEXT_FIELDS = [
  'documentNumber', 'documentDate', 'sellerName', 'buyerName', 'countryOfOrigin', 'currency', 'incoterm',
] as const;
export const NUMBER_FIELDS = ['totalValue', 'totalQuantity', 'totalPackages', 'netWeightKg', 'grossWeightKg'] as const;
export const LINE_TEXT_FIELDS = ['description', 'hsCode', 'unit'] as const;
export const LINE_NUMBER_FIELDS = ['quantity', 'unitPrice', 'lineTotal'] as const;

export type TextFieldName = (typeof TEXT_FIELDS)[number];
export type NumberFieldName = (typeof NUMBER_FIELDS)[number];

export const lineItemSchema = z.object({
  description: textFieldSchema,
  hsCode: textFieldSchema,
  quantity: numberFieldSchema,
  unit: textFieldSchema,
  unitPrice: numberFieldSchema,
  lineTotal: numberFieldSchema,
});
export type LineItem = z.infer<typeof lineItemSchema>;

/** The validated output of the Reader for one document. */
export const extractedDocSchema = z.object({
  documentNumber: textFieldSchema,
  documentDate: textFieldSchema,
  sellerName: textFieldSchema,
  buyerName: textFieldSchema,
  countryOfOrigin: textFieldSchema,
  currency: textFieldSchema,
  incoterm: textFieldSchema,
  totalValue: numberFieldSchema,
  totalQuantity: numberFieldSchema,
  totalPackages: numberFieldSchema,
  netWeightKg: numberFieldSchema,
  grossWeightKg: numberFieldSchema,
  lineItems: z.array(lineItemSchema).max(100),
});
export type ExtractedDoc = z.infer<typeof extractedDocSchema>;

export const documentSetSchema = z.object({
  invoice: extractedDocSchema.optional(),
  packing: extractedDocSchema.optional(),
  certificate: extractedDocSchema.optional(),
});
export type DocumentSet = z.infer<typeof documentSetSchema>;

export const FINDING_CODES = [
  'QTY_MISMATCH', 'WEIGHT_MISMATCH', 'ORIGIN_MISMATCH', 'VALUE_MATH_ERROR', 'NET_OVER_GROSS', 'HS_MISMATCH',
  'PACKAGES_MISMATCH', 'PARTY_MISMATCH', 'MISSING_FIELD', 'LOW_CONFIDENCE',
] as const;
export const severitySchema = z.enum(['high', 'medium', 'low']);
export type Severity = z.infer<typeof severitySchema>;

export const findingValueSchema = z.object({
  document: docTypeSchema,
  value: z.string().max(700),
  sourceText: z.string().max(400).nullable(),
});
export const findingSchema = z.object({
  id: z.string().max(200),
  code: z.enum(FINDING_CODES),
  severity: severitySchema,
  field: z.string().max(80),
  title: z.string().max(200),
  explanation: z.string().max(1200),
  values: z.array(findingValueSchema).max(12),
});
export type Finding = z.infer<typeof findingSchema>;
export type FindingValue = z.infer<typeof findingValueSchema>;

export const concernSchema = z.object({
  title: z.string().min(1).max(160),
  reason: z.string().min(1).max(600),
  field: z.string().min(1).max(120),
  severity: z.enum(['medium', 'low']),
});
export type Concern = z.infer<typeof concernSchema>;

export const LANGUAGES = ['en', 'tr', 'zh'] as const;
export const languageSchema = z.enum(LANGUAGES);
export type Language = z.infer<typeof languageSchema>;
export const LANGUAGE_LABELS: Record<Language, string> = { en: 'English', tr: 'Turkish', zh: 'Chinese' };

export const supplierMessageSchema = z.object({
  subject: z.string().min(1).max(200),
  body: z.string().min(1).max(4000),
  language: languageSchema,
});
export type SupplierMessage = z.infer<typeof supplierMessageSchema>;

export const AGENTS = ['Reader', 'Matcher', 'Challenger', 'Fixer'] as const;
export type AgentName = (typeof AGENTS)[number];
export const agentStepSchema = z.object({
  id: z.number().int(),
  agent: z.enum(AGENTS),
  status: z.enum(['working', 'done', 'failed']),
  startedAt: z.string(),
  durationMs: z.number().nullable(),
  summary: z.string(),
});
export type AgentStep = z.infer<typeof agentStepSchema>;

/** What the AI agents produced. The Matcher findings and the score are always recomputed from `documents`. */
export const checkOutputSchema = z.object({
  documents: documentSetSchema,
  concerns: z.array(concernSchema),
  message: supplierMessageSchema.nullable(),
  steps: z.array(agentStepSchema),
  notices: z.array(z.string()),
});
export type CheckOutput = z.infer<typeof checkOutputSchema>;

export type StreamEvent =
  | { type: 'step'; step: AgentStep }
  | { type: 'result'; output: CheckOutput }
  | { type: 'error'; message: string };
