const HANGUL_SYLLABLE_RUN = /[\uac00-\ud7a3]+/g;
const WORD_JOINER = '\u2060';

export function keepKoreanWordsTogether(text: string) {
  return text.replace(HANGUL_SYLLABLE_RUN, (word) => Array.from(word).join(WORD_JOINER));
}
