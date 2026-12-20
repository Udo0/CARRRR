export function createFinancialRequestId(): string {
  const cryptoProvider = globalThis.crypto

  if (!cryptoProvider?.getRandomValues) {
    throw new Error(
      'Secure financial request ID generation is unavailable.'
    )
  }

  const bytes = new Uint8Array(16)

  cryptoProvider.getRandomValues(bytes)

  // UUID version 4 and RFC variant.
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80

  const hex = Array.from(
    bytes,
    value => value.toString(16).padStart(2, '0')
  ).join('')

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-')
}
