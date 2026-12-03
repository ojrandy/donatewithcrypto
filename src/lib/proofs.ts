// Donor screenshots (D-27): which files we accept and how we recognise them.
// The type comes from the file's first bytes. The file name and the browser's claimed type are ignored.

export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
export const MAX_PROOFS_PER_DONATION = 3;

export function sniffImage(b: Uint8Array): { mime: string } | null {
  const at = (i: number, ...bytes: number[]) => bytes.every((x, k) => b[i + k] === x);
  if (at(0, 0xff, 0xd8, 0xff)) return { mime: "image/jpeg" };
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png" };
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return { mime: "image/webp" };
  return null;
}
