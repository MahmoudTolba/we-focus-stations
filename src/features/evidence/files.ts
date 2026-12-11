export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;
export const EVIDENCE_ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;

export function fileSignatureMatches(type: string, bytes: Uint8Array): boolean {
  if (type === 'application/pdf') return new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-';
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  if (type === 'image/webp') return new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP';
  return false;
}

export function validateEvidenceFile(file: { type: string; size: number }, headBytes: Uint8Array): boolean {
  if (file.size < 1 || file.size > EVIDENCE_MAX_BYTES) return false;
  if (!(EVIDENCE_ALLOWED_TYPES as readonly string[]).includes(file.type)) return false;
  return fileSignatureMatches(file.type, headBytes);
}

export function evidenceExtension(type: string): 'pdf' | 'jpg' | 'png' | 'webp' | null {
  if (type === 'application/pdf') return 'pdf';
  if (type === 'image/jpeg') return 'jpg';
  if (type === 'image/png') return 'png';
  if (type === 'image/webp') return 'webp';
  return null;
}
