/**
 * Prepends a valid 44-byte RIFF/WAVE header onto raw 16-bit little-endian PCM bytes in memory.
 */
export function wrapPcm16ToWav(
  pcmBytes: Uint8Array,
  sampleRate = 16_000,
  numChannels = 1,
): Uint8Array {
  const bitsPerSample = 16
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8)
  const blockAlign = numChannels * (bitsPerSample / 8)
  const dataSize = pcmBytes.byteLength
  const out = new Uint8Array(44 + dataSize)
  const view = new DataView(out.buffer)

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      out[offset + i] = str.charCodeAt(i)
    }
  }

  writeAscii(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeAscii(8, 'WAVE')
  writeAscii(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM fmt chunk length
  view.setUint16(20, 1, true) // Linear PCM format
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bitsPerSample, true)
  writeAscii(36, 'data')
  view.setUint32(40, dataSize, true)
  out.set(pcmBytes, 44)

  return out
}
