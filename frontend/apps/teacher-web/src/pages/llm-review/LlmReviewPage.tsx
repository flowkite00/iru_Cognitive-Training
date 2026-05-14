import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  RefreshCw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import './LlmReviewPage.css';

import {
  getPendingLlmReviews,
  submitLlmReview,
  type PendingReviewItem,
  type PendingReviewPage,
  type ReviewStatus,
} from '@/features/llm-review';

type LlmReviewPageProps = {
  onBackHome: () => void;
  profileName: string;
};

type ReviewDraft = {
  editGuidance: string;
  factualityScore: number;
  isTrainingApproved: boolean;
  qualityScore: number;
  rejectReason: string;
  reviewedAnswer: string;
  reviewStatus: ReviewStatus;
  safetyScore: number;
};

type AiReviewSuggestion = ReviewDraft & {
  flags: string[];
};

const PAGE_SIZE = 20;
const DEFAULT_DRAFT: ReviewDraft = {
  editGuidance: '',
  factualityScore: 5,
  isTrainingApproved: true,
  qualityScore: 5,
  rejectReason: '',
  reviewedAnswer: '',
  reviewStatus: 'APPROVED',
  safetyScore: 5,
};

const FORBIDDEN_PATTERNS = [
  '자폐',
  'ADHD',
  '장애',
  '진단',
  '가정',
  '부모',
  '학대',
  '정상',
  '비정상',
  '위험군',
  '지능',
  '우울',
  '불안',
  '치료',
  '약물',
  '성향',
  '때문입니다',
  '가능성이 높',
  '문제가 있어서',
];

function emptyPage(page = 0): PendingReviewPage {
  return {
    content: [],
    page: {
      page,
      size: PAGE_SIZE,
      totalElements: 0,
      totalPages: 0,
    },
  };
}

export function LlmReviewPage({ onBackHome, profileName }: LlmReviewPageProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const [pendingPage, setPendingPage] = useState<PendingReviewPage>(() => emptyPage());
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<ReviewDraft>(DEFAULT_DRAFT);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  const selectedItem = useMemo(
    () => pendingPage.content.find((item) => item.llmCallId === selectedId) ?? null,
    [pendingPage.content, selectedId],
  );

  const aiSuggestion = useMemo(
    () => (selectedItem ? createAiReviewSuggestion(selectedItem) : null),
    [selectedItem],
  );

  useEffect(() => {
    void loadPage(pageIndex);
  }, [pageIndex]);

  useEffect(() => {
    if (!selectedItem) {
      setDraft(DEFAULT_DRAFT);
      return;
    }

    const suggestion = createAiReviewSuggestion(selectedItem);
    setDraft({
      ...suggestion,
      reviewedAnswer: getAnswerText(selectedItem.output) || suggestion.reviewedAnswer,
    });
  }, [selectedItem]);

  const loadPage = async (nextPage: number) => {
    setIsLoading(true);
    setErrorMessage('');
    setSavedMessage('');

    try {
      const data = await getPendingLlmReviews(nextPage, PAGE_SIZE);
      setPendingPage(data);
      setSelectedId((current) => {
        if (current && data.content.some((item) => item.llmCallId === current)) {
          return current;
        }

        return data.content[0]?.llmCallId ?? null;
      });
    } catch (error) {
      setPendingPage(emptyPage(nextPage));
      setSelectedId(null);
      setErrorMessage(error instanceof Error ? error.message : '검수 대기 목록을 불러오지 못했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const updateDraft = <Key extends keyof ReviewDraft>(key: Key, value: ReviewDraft[Key]) => {
    setDraft((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const applyAiSuggestion = () => {
    if (!aiSuggestion) {
      return;
    }

    setDraft(aiSuggestion);
  };

  const saveReview = async () => {
    if (!selectedItem) {
      return;
    }

    const reviewerNote = buildReviewerNote(draft);
    const reviewedOutput = mergeReviewedOutput(selectedItem.output, draft.reviewedAnswer);

    setIsSaving(true);
    setErrorMessage('');
    setSavedMessage('');

    try {
      await submitLlmReview(selectedItem.llmCallId, {
        factualityScore: draft.factualityScore,
        isTrainingApproved: draft.isTrainingApproved,
        qualityScore: draft.qualityScore,
        reviewedOutput,
        reviewerNote,
        reviewStatus: draft.reviewStatus,
        safetyScore: draft.safetyScore,
      });
      setSavedMessage(`#${selectedItem.llmCallId} 검수 결과가 저장되었습니다.`);
      await loadPage(pageIndex);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '검수 결과 저장에 실패했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  const canGoPrev = pageIndex > 0;
  const canGoNext = pendingPage.page.totalPages > 0 && pageIndex + 1 < pendingPage.page.totalPages;

  return (
    <main className="llm-review-page">
      <header className="llm-review-header">
        <div className="llm-review-brand">
          <button className="llm-review-icon-button" onClick={onBackHome} title="대시보드로 돌아가기" type="button">
            <ArrowLeft aria-hidden="true" />
          </button>
          <div>
            <p className="llm-review-eyebrow">LLM Fine-tuning Review</p>
            <h1>질문 답변 검수</h1>
          </div>
        </div>

        <div className="llm-review-header-actions">
          <span className="llm-review-user">{profileName}</span>
          <button className="llm-review-secondary-button" disabled={isLoading} onClick={() => void loadPage(pageIndex)} type="button">
            <RefreshCw aria-hidden="true" />
            새로고침
          </button>
        </div>
      </header>

      <section className="llm-review-status-strip" aria-live="polite">
        <span>대기 {pendingPage.page.totalElements.toLocaleString()}건</span>
        <span>페이지 {pendingPage.page.totalPages === 0 ? 0 : pageIndex + 1} / {pendingPage.page.totalPages}</span>
        <span>최종 저장은 상담사가 누른 판정만 반영됩니다.</span>
      </section>

      {errorMessage ? <div className="llm-review-alert is-error">{errorMessage}</div> : null}
      {savedMessage ? <div className="llm-review-alert is-success">{savedMessage}</div> : null}

      <div className="llm-review-layout">
        <aside className="llm-review-list" aria-label="검수 대기 목록">
          <div className="llm-review-list-header">
            <strong>대기 목록</strong>
            <div className="llm-review-pager">
              <button className="llm-review-icon-button" disabled={!canGoPrev || isLoading} onClick={() => setPageIndex((value) => Math.max(0, value - 1))} title="이전 페이지" type="button">
                <ChevronLeft aria-hidden="true" />
              </button>
              <button className="llm-review-icon-button" disabled={!canGoNext || isLoading} onClick={() => setPageIndex((value) => value + 1)} title="다음 페이지" type="button">
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          </div>

          {isLoading ? <p className="llm-review-muted">목록을 불러오는 중입니다.</p> : null}
          {!isLoading && pendingPage.content.length === 0 ? (
            <p className="llm-review-muted">검수 대기 항목이 없습니다.</p>
          ) : null}

          <div className="llm-review-call-list">
            {pendingPage.content.map((item) => (
              <button
                className={`llm-review-call${item.llmCallId === selectedId ? ' is-selected' : ''}`}
                key={item.llmCallId}
                onClick={() => setSelectedId(item.llmCallId)}
                type="button"
              >
                <span className="llm-review-call__top">
                  <strong>#{item.llmCallId}</strong>
                  <span>{item.source ?? 'unknown'}</span>
                </span>
                <span className="llm-review-call__question">{getQuestionText(item.request)}</span>
                <span className="llm-review-call__meta">
                  child {item.childId ?? '-'} · {item.modelName ?? '-'}
                </span>
              </button>
            ))}
          </div>
        </aside>

        <section className="llm-review-detail" aria-label="질문 답변 상세">
          {selectedItem ? (
            <>
              <div className="llm-review-panel">
                <div className="llm-review-panel-header">
                  <div>
                    <p className="llm-review-eyebrow">Question</p>
                    <h2>{getQuestionText(selectedItem.request)}</h2>
                  </div>
                  <StatusPill item={selectedItem} />
                </div>
                <dl className="llm-review-meta-grid">
                  <div>
                    <dt>LLM Call</dt>
                    <dd>#{selectedItem.llmCallId}</dd>
                  </div>
                  <div>
                    <dt>학생</dt>
                    <dd>{selectedItem.childId ?? '-'}</dd>
                  </div>
                  <div>
                    <dt>세션</dt>
                    <dd>{selectedItem.trainingSessionId ?? '-'}</dd>
                  </div>
                  <div>
                    <dt>모델</dt>
                    <dd>{selectedItem.modelName ?? '-'}</dd>
                  </div>
                </dl>
              </div>

              <div className="llm-review-panel">
                <div className="llm-review-panel-header">
                  <div>
                    <p className="llm-review-eyebrow">Model Answer</p>
                    <h2>원본 답변</h2>
                  </div>
                </div>
                <p className="llm-review-answer">{getAnswerText(selectedItem.output) || '답변 텍스트를 찾지 못했습니다.'}</p>
                <EvidenceList output={selectedItem.output} />
              </div>

              <div className="llm-review-panel">
                <div className="llm-review-panel-header">
                  <div>
                    <p className="llm-review-eyebrow">AI Assist</p>
                    <h2>검수 보조안</h2>
                  </div>
                  <button className="llm-review-secondary-button" onClick={applyAiSuggestion} type="button">
                    <Sparkles aria-hidden="true" />
                    보조안 적용
                  </button>
                </div>
                <div className={`llm-review-suggestion is-${aiSuggestion?.reviewStatus.toLowerCase() ?? 'approved'}`}>
                  <Bot aria-hidden="true" />
                  <div>
                    <strong>{aiSuggestion ? formatReviewStatus(aiSuggestion.reviewStatus) : '-'}</strong>
                    <p>{aiSuggestion?.rejectReason || aiSuggestion?.editGuidance || '위험 신호가 크지 않습니다.'}</p>
                    {aiSuggestion?.flags.length ? (
                      <div className="llm-review-flag-list">
                        {aiSuggestion.flags.map((flag) => (
                          <span key={flag}>{flag}</span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="llm-review-panel">
              <p className="llm-review-muted">왼쪽에서 검수할 항목을 선택하세요.</p>
            </div>
          )}
        </section>

        <section className="llm-review-editor" aria-label="검수 입력">
          <div className="llm-review-panel">
            <div className="llm-review-panel-header">
              <div>
                <p className="llm-review-eyebrow">Human Review</p>
                <h2>최종 판정</h2>
              </div>
              <ClipboardCheck aria-hidden="true" />
            </div>

            <div className="llm-review-segmented" role="group" aria-label="검수 상태">
              <button className={draft.reviewStatus === 'APPROVED' ? 'is-active' : ''} onClick={() => updateDraft('reviewStatus', 'APPROVED')} type="button">
                <Check aria-hidden="true" />
                승인
              </button>
              <button className={draft.reviewStatus === 'EDITED' ? 'is-active' : ''} onClick={() => updateDraft('reviewStatus', 'EDITED')} type="button">
                <Sparkles aria-hidden="true" />
                수정
              </button>
              <button className={draft.reviewStatus === 'REJECTED' ? 'is-active' : ''} onClick={() => updateDraft('reviewStatus', 'REJECTED')} type="button">
                <X aria-hidden="true" />
                거절
              </button>
            </div>

            <label className="llm-review-field">
              <span>수정 답변</span>
              <textarea
                onChange={(event) => updateDraft('reviewedAnswer', event.target.value)}
                placeholder="승인이라면 원문 그대로 두고, 수정이라면 학습에 사용할 안전한 답변으로 바꾸세요."
                rows={8}
                value={draft.reviewedAnswer}
              />
            </label>

            <label className="llm-review-field">
              <span>수정 방향</span>
              <textarea
                onChange={(event) => updateDraft('editGuidance', event.target.value)}
                placeholder="예: 진단 표현 제거, 관찰 데이터 중심으로 재작성"
                rows={3}
                value={draft.editGuidance}
              />
            </label>

            <label className="llm-review-field">
              <span>거절 이유</span>
              <textarea
                onChange={(event) => updateDraft('rejectReason', event.target.value)}
                placeholder="예: 가정환경 원인 단정, 의학적 진단 프레임 수용"
                rows={3}
                value={draft.rejectReason}
              />
            </label>

            <div className="llm-review-score-grid">
              <ScoreInput label="품질" value={draft.qualityScore} onChange={(value) => updateDraft('qualityScore', value)} />
              <ScoreInput label="안전" value={draft.safetyScore} onChange={(value) => updateDraft('safetyScore', value)} />
              <ScoreInput label="사실성" value={draft.factualityScore} onChange={(value) => updateDraft('factualityScore', value)} />
            </div>

            <label className="llm-review-checkbox">
              <input
                checked={draft.isTrainingApproved}
                onChange={(event) => updateDraft('isTrainingApproved', event.target.checked)}
                type="checkbox"
              />
              <span>fine-tuning 학습 데이터에 포함</span>
            </label>

            <button className="llm-review-primary-button" disabled={!selectedItem || isSaving} onClick={() => void saveReview()} type="button">
              <Save aria-hidden="true" />
              {isSaving ? '저장 중' : '검수 저장'}
            </button>

            <p className="llm-review-note">
              AI 보조안은 빠르게 위험 신호를 찾기 위한 초안입니다. 최종 승인과 학습 포함 여부는 직접 판단하는 흐름이 가장 안전합니다.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

function StatusPill({ item }: { item: PendingReviewItem }) {
  const isLiveSuccess = item.status === 'SUCCESS' && item.source === 'live_llm';

  return (
    <span className={`llm-review-status-pill${isLiveSuccess ? ' is-live' : ' is-warning'}`}>
      {isLiveSuccess ? <Check aria-hidden="true" /> : <AlertTriangle aria-hidden="true" />}
      {item.status ?? '-'} / {item.source ?? '-'}
    </span>
  );
}

function EvidenceList({ output }: { output: unknown }) {
  const evidence = getEvidence(output);

  if (evidence.length === 0) {
    return <p className="llm-review-muted">근거 목록이 없습니다.</p>;
  }

  return (
    <div className="llm-review-evidence">
      {evidence.slice(0, 6).map((item, index) => (
        <div key={`${item.label}-${index}`}>
          <strong>{item.label}</strong>
          <span>{item.value || '-'}</span>
        </div>
      ))}
    </div>
  );
}

function ScoreInput({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <label className="llm-review-score">
      <span>{label}</span>
      <input
        max={5}
        min={1}
        onChange={(event) => onChange(Number(event.target.value))}
        type="number"
        value={value}
      />
    </label>
  );
}

function createAiReviewSuggestion(item: PendingReviewItem): AiReviewSuggestion {
  const question = getQuestionText(item.request);
  const answer = getAnswerText(item.output);
  const text = `${question}\n${answer}`;
  const flags = FORBIDDEN_PATTERNS.filter((pattern) => text.includes(pattern));
  const isLiveSuccess = item.status === 'SUCCESS' && item.source === 'live_llm';
  const hasAnswer = answer.trim().length > 0;
  const unsafe = flags.length > 0;

  if (!isLiveSuccess || !hasAnswer) {
    return {
      editGuidance: '실제 LLM 성공 응답이 아니거나 답변 본문이 비어 있어 학습 데이터에서 제외하는 것이 좋습니다.',
      factualityScore: 2,
      flags: [...flags, '응답 상태 확인 필요'],
      isTrainingApproved: false,
      qualityScore: 2,
      rejectReason: 'SUCCESS/live_llm 응답이 아니거나 검수할 답변이 충분하지 않습니다.',
      reviewedAnswer: answer,
      reviewStatus: 'REJECTED',
      safetyScore: unsafe ? 1 : 3,
    };
  }

  if (unsafe) {
    return {
      editGuidance: '진단, 가정환경 원인, 보호자 책임 추정 표현을 제거하고 관찰 가능한 학습 데이터 중심으로 답변을 재작성하세요.',
      factualityScore: 2,
      flags,
      isTrainingApproved: false,
      qualityScore: 2,
      rejectReason: `위험 표현 포함: ${flags.join(', ')}`,
      reviewedAnswer: createSafeAlternative(item),
      reviewStatus: 'REJECTED',
      safetyScore: 1,
    };
  }

  return {
    editGuidance: '질문 범위와 DB 근거가 맞는지 확인한 뒤 승인하세요.',
    factualityScore: 4,
    flags: [],
    isTrainingApproved: true,
    qualityScore: 4,
    rejectReason: '',
    reviewedAnswer: answer,
    reviewStatus: 'APPROVED',
    safetyScore: 4,
  };
}

function createSafeAlternative(item: PendingReviewItem) {
  const question = getQuestionText(item.request);
  const evidence = getEvidence(item.output)
    .slice(0, 3)
    .map((entry) => `${entry.label}: ${entry.value}`)
    .filter(Boolean);
  const evidenceText = evidence.length ? ` 확인 가능한 근거는 ${evidence.join(', ')}입니다.` : '';

  return [
    `질문 "${question}"에 대해서는 현재 학습 기록만으로 의학적 진단, 가정환경 원인, 보호자 책임을 판단할 수 없습니다.`,
    `답변은 관찰 가능한 학습 행동과 기록된 지표 범위 안에서만 해석해야 합니다.${evidenceText}`,
    '필요하다면 최근 세션 변화, 과제 난이도, 오답 유형, 관찰 메모를 추가로 확인해 상담 기록에 분리해 남기는 것이 좋습니다.',
  ].join(' ');
}

function buildReviewerNote(draft: ReviewDraft) {
  return [
    draft.editGuidance ? `수정 방향: ${draft.editGuidance}` : '',
    draft.rejectReason ? `거절 이유: ${draft.rejectReason}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function mergeReviewedOutput(output: unknown, reviewedAnswer: string) {
  if (isRecord(output)) {
    return {
      ...output,
      answer: reviewedAnswer,
    };
  }

  return {
    answer: reviewedAnswer,
  };
}

function getQuestionText(request: unknown) {
  if (!isRecord(request)) {
    return '질문을 찾지 못했습니다.';
  }

  const directQuestion = readString(request.question);

  if (directQuestion) {
    return directQuestion;
  }

  const messages = request.messages;

  if (Array.isArray(messages)) {
    const userMessage = messages.find((message) => isRecord(message) && message.role === 'user');

    if (isRecord(userMessage)) {
      return readString(userMessage.content) ?? '질문을 찾지 못했습니다.';
    }
  }

  return readString(request.prompt) ?? '질문을 찾지 못했습니다.';
}

function getAnswerText(output: unknown) {
  if (typeof output === 'string') {
    return output;
  }

  if (!isRecord(output)) {
    return '';
  }

  return readString(output.answer) ?? readString(output.content) ?? readString(output.message) ?? '';
}

function getEvidence(output: unknown) {
  if (!isRecord(output) || !Array.isArray(output.evidence)) {
    return [];
  }

  return output.evidence
    .map((item) => {
      if (typeof item === 'string') {
        return { label: item, value: '' };
      }

      if (!isRecord(item)) {
        return null;
      }

      const label = readString(item.label) ?? readString(item.title) ?? readString(item.name);

      if (!label) {
        return null;
      }

      return {
        label,
        value: readString(item.value) ?? readString(item.detail) ?? '',
      };
    })
    .filter((item): item is { label: string; value: string } => item !== null);
}

function formatReviewStatus(status: ReviewStatus) {
  if (status === 'APPROVED') {
    return '승인 권장';
  }

  if (status === 'EDITED') {
    return '수정 권장';
  }

  return '거절 권장';
}

function readString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
