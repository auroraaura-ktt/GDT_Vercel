export function parseByteRange(rangeHeader, size) {
  if (!Number.isSafeInteger(size) || size <= 0) return null
  if (!rangeHeader) {
    return { start: 0, end: size - 1, partial: false }
  }

  const match = /^bytes=(\d*)-(\d*)$/i.exec(String(rangeHeader).trim())
  if (!match || (!match[1] && !match[2])) return null

  let start
  let end

  if (!match[1]) {
    const suffixLength = Number(match[2])
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return null
    start = Math.max(size - suffixLength, 0)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] ? Number(match[2]) : size - 1
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) {
      return null
    }
    end = Math.min(end, size - 1)
  }

  return { start, end, partial: true }
}

export function parseByteRangeRequest(rangeHeader) {
  const fullRange = { kind: 'full', start: 0, end: 0, suffixLength: 0 }
  if (!rangeHeader) return fullRange

  const match = /^bytes=(\d*)-(\d*)$/i.exec(String(rangeHeader).trim())
  if (!match || (!match[1] && !match[2])) return fullRange

  if (!match[1]) {
    const suffixLength = Number(match[2])
    return Number.isSafeInteger(suffixLength) && suffixLength > 0
      ? { kind: 'suffix', start: 0, end: 0, suffixLength }
      : fullRange
  }

  const start = Number(match[1])
  const end = match[2] ? Number(match[2]) : null
  if (!Number.isSafeInteger(start) || (end !== null && (!Number.isSafeInteger(end) || end < start))) {
    return fullRange
  }

  return {
    kind: end === null ? 'open' : 'closed',
    start,
    end: end ?? 0,
    suffixLength: 0,
  }
}
