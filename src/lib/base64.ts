/**
 * Encodes a Uint8Array (or ArrayBuffer) to Base64 in 32 KiB chunks
 * to avoid call-stack limits on large audio payloads.
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}
