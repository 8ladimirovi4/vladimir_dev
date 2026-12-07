export function splitContent(
  content: string,
  size: number,
  overlap: number,
): string[] {
  if (
    !Number.isInteger(size) ||
    size < 1 ||
    !Number.isInteger(overlap) ||
    overlap < 0 ||
    overlap >= size
  ) {
    throw new Error('Invalid RAG chunk configuration');
  }

  const chars = Array.from(content.replace(/\r\n/g, '\n').trim());
  const chunks: string[] = [];
  for (let start = 0; start < chars.length; start += size - overlap) {
    const end = Math.min(start + size, chars.length);
    chunks.push(chars.slice(start, end).join(''));
    if (end === chars.length) break;
  }
  return chunks;
}
