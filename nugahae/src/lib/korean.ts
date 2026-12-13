/** 받침에 따라 "로/으로" (ㄹ 받침은 "로"). 한글이 아니면 "(으)로" */
export function withRo(word: string): string {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  if (!word || c < 0 || c > 11171) return "(으)로";
  const jong = c % 28;
  return jong === 0 || jong === 8 ? "로" : "으로";
}
