// File rules, used in the browser and again on the server.
export const MAX_TOTAL_BYTES = 4 * 1024 * 1024;
export const ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
export type FileMime = 'application/pdf' | 'image/jpeg' | 'image/png';

const starts = (b: Uint8Array, sig: number[]): boolean => sig.every((x, i) => b[i] === x);

/** The real type from the first bytes. The name and the browser's type can be wrong. */
export function sniffMime(bytes: Uint8Array): FileMime | null {
  if (starts(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf';
  if (starts(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  return null;
}

export const TYPE_ERROR = 'This file type is not supported. Please use a PDF, JPG or PNG file.';
export const EMPTY_ERROR = 'This file is empty.';
export const SIZE_ERROR = 'The files are larger than 4 MB together. Please use smaller files.';
