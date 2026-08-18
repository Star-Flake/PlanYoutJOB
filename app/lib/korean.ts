/**
 * 한글 조사 처리.
 *
 * 기업 이름이 데이터에서 오기 때문에 "현대자동차은" 같은 문장이 나옵니다.
 * 받침 유무로 은/는, 이/가, 을/를을 골라 붙입니다.
 */

/** 마지막 글자에 받침이 있는지 (한글 음절이 아니면 없는 것으로 본다) */
export function hasFinalConsonant(word: string): boolean {
  const trimmed = word.trim();
  if (!trimmed) return false;
  const code = trimmed.charCodeAt(trimmed.length - 1);
  // 한글 음절 영역: 가(0xAC00) ~ 힣(0xD7A3)
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

/** "현대자동차" → "현대자동차는", "LG화학" → "LG화학은" */
export function topicParticle(word: string): string {
  return `${word}${hasFinalConsonant(word) ? "은" : "는"}`;
}

/** "산업안전기사" → "산업안전기사가", "정보처리기사" → "정보처리기사가" */
export function subjectParticle(word: string): string {
  return `${word}${hasFinalConsonant(word) ? "이" : "가"}`;
}
