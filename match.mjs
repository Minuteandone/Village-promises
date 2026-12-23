// Literal on purpose. Quoting a promise, joking or saying "I will not" all count.
export const promise = /(?<![\p{L}\p{N}\p{M}_])i(?:\s+will|['’]ll)(?![\p{L}\p{N}\p{M}_])/iu;

export function excerpt(text) {
  const start = text.search(promise);
  if (start < 0) return text;
  const tail = text.slice(start);
  // Keep hesitations like "I will... I will contact a sales rep."
  const end = /(?<!\.)(?:\.|[!?。！？]+)(?=[”’"')\]]*(?:\s|$))|(?=[\r\n])/u.exec(tail);
  return end ? tail.slice(0, end.index + end[0].length) : tail;
}
