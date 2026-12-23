// Literal first-person commitment phrases; not a semantic promise classifier.
export const promise = /(?<![\p{L}\p{N}\p{M}_])(?:i(?:\s+(?:will|shall|have\s+to|need\s+to|must|ought\s+to|should|want\s+to|hope\s+to|expect\s+to|mean\s+to|(?:am\s+)?trying\s+to|gonna|am\s+gonna|am\s+planning\s+to|am\s+about\s+to|(?:am\s+)?going\s+to|promise(?:\s+to)?|commit\s+to|pledge\s+to|intend\s+to|plan\s+to|aim\s+to|agree\s+to|swear\s+to|(?:am\s+)?committed\s+to)|['’]?(?:ll|m\s+(?:going\s+to|planning\s+to|committed\s+to|about\s+to|gonna|trying\s+to)))|you\s+have\s+my\s+word)(?![\p{L}\p{N}\p{M}_])/iu;

export function excerpt(text) {
  const start = text.search(promise);
  if (start < 0) return text;
  const tail = text.slice(start);
  // Keep hesitations like "I will... I will contact a sales rep."
  const end = /(?<!\.)(?:\.|[!?。！？]+)(?=[”’"')\]]*(?:\s|$))|(?=[\r\n])/u.exec(tail);
  return end ? tail.slice(0, end.index + end[0].length) : tail;
}
