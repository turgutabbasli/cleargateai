import type { DocType } from './schemas';

export const SAMPLE_IDS = ['a', 'b', 'c'] as const;
export type SampleId = (typeof SAMPLE_IDS)[number];

export interface Sample {
  id: SampleId;
  name: string;
  goods: string;
  hint: string;
  goodsValueAzn: number | null;
  files: Partial<Record<DocType, string>>;
  corrected?: { type: DocType; file: string };
}

export const SAMPLES: Record<SampleId, Sample> = {
  a: {
    id: 'a', name: 'Shipment AZ-0142', goods: 'LED lamps', hint: 'The packing list does not agree with the invoice.', goodsValueAzn: 20_000,
    files: { invoice: 'a-invoice.pdf', packing: 'a-packing-list.pdf', certificate: 'a-certificate-of-origin.pdf' },
    corrected: { type: 'packing', file: 'a-packing-list-corrected.pdf' },
  },
  b: {
    id: 'b', name: 'Shipment AZ-0157', goods: 'Cotton towels and bathrobes', hint: 'A clean shipment. All documents agree.', goodsValueAzn: null,
    files: { invoice: 'b-invoice.pdf', packing: 'b-packing-list.pdf', certificate: 'b-certificate-of-origin.pdf' },
  },
  c: {
    id: 'c', name: 'Shipment AZ-0163', goods: 'Steel cooking pots', hint: 'The country of origin is not the same everywhere.', goodsValueAzn: 9_000,
    files: { invoice: 'c-invoice.pdf', packing: 'c-packing-list.pdf', certificate: 'c-certificate-of-origin.pdf' },
  },
};
