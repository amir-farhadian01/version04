import { StringDecoder } from 'node:string_decoder';

/**
 * The objects of the first list in a JSON text, one at a time. For files that are too large to hold
 * in memory at once.
 */
export async function* jsonItems(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<unknown> {
  const decoder = new StringDecoder('utf8');
  let inList = false;
  let depth = 0;
  let inText = false;
  let escaped = false;
  let item = '';
  for await (const chunk of chunks) {
    const text = decoder.write(Buffer.from(chunk));
    let start = 0;
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i);
      if (inText) {
        if (escaped) escaped = false;
        else if (code === 92) escaped = true;
        else if (code === 34) inText = false;
        continue;
      }
      if (code === 34) inText = true;
      else if (!inList) inList = code === 91;
      else if (code === 123 || code === 91) {
        if (depth === 0) start = i;
        depth += 1;
      } else if (code === 125 || code === 93) {
        if (depth === 0) return;
        depth -= 1;
        if (depth === 0) {
          yield JSON.parse(item + text.slice(start, i + 1));
          item = '';
        }
      }
    }
    if (depth > 0) item += text.slice(start);
  }
  throw new Error('the list has no end');
}
