import { Text } from 'react-native';
import type { TextStyle } from 'react-native';

import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';

type TargetWordMatch = {
  index: number;
  text: string;
};

type RenderTextWithTargetWordParams = {
  targetWord: string;
  targetWordStyle: TextStyle;
  text: string;
};

export function renderTextWithTargetWord({
  targetWord,
  targetWordStyle,
  text,
}: RenderTextWithTargetWordParams) {
  const match = findTargetWordMatch(text, targetWord);

  if (!match) {
    return keepKoreanWordsTogether(text);
  }

  return (
    <>
      {keepKoreanWordsTogether(text.slice(0, match.index))}
      <Text style={targetWordStyle}>{keepKoreanWordsTogether(match.text)}</Text>
      {keepKoreanWordsTogether(text.slice(match.index + match.text.length))}
    </>
  );
}

function findTargetWordMatch(text: string, targetWord: string): TargetWordMatch | null {
  const candidates = getTargetWordCandidates(targetWord);

  for (const candidate of candidates) {
    const index = text.indexOf(candidate);

    if (index >= 0) {
      return {
        index,
        text: text.slice(index, index + candidate.length),
      };
    }
  }

  return null;
}

function getTargetWordCandidates(targetWord: string) {
  const normalizedTarget = targetWord.trim();

  if (!normalizedTarget) {
    return [];
  }

  const candidates = [normalizedTarget];

  if (normalizedTarget.endsWith('다') && normalizedTarget.length > 1) {
    candidates.push(normalizedTarget.slice(0, -1));
  }

  return [...new Set(candidates)].sort((first, second) => second.length - first.length);
}
