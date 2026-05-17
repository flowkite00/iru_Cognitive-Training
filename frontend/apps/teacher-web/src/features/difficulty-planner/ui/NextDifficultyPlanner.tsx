import { ArrowLeft, Building2, Home, KeyRound, RotateCcw, Save } from 'lucide-react';

import {
  difficultyGameOptions,
  getDifficultyOptionsForGame,
  type DifficultySettingField,
  type DifficultySettingId,
  type DifficultySettingState,
} from '../model/difficultySettings';

import type { PlannedTrainingStatus } from '@/entities/statistics';
import type { AiAnalysisDashboard } from '@/features/ai-analysis';
import { formatFullDate } from '@/shared/lib/date';
import { Typography } from '@/shared/ui';
import { Button as ShadButton } from '@/shared/ui/primitives/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/primitives/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/primitives/select';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/shared/ui/primitives/toggle-group';

import './NextDifficultyPlanner.css';

type NextDifficultyPlannerProps = {
  aiAnalysis: AiAnalysisDashboard | null;
  aiError: string;
  isAiLoading: boolean;
  isLocked?: boolean;
  lockReason?: string;
  onApplyRecommendation: () => void;
  onBack: () => void;
  onChange: (
    id: DifficultySettingId,
    field: DifficultySettingField,
    value: string,
  ) => void;
  onReset: () => void;
  onSave: () => void;
  onTrainingStatusChange: (status: PlannedTrainingStatus) => void;
  selectedDate: Date;
  settings: DifficultySettingState;
  trainingStatus: PlannedTrainingStatus;
};

const trainingStatusOptions = [
  { icon: Building2, label: '상담센터', value: 'center' },
  { icon: Home, label: '숙제', value: 'homework' },
] as const satisfies readonly {
  icon: typeof Building2;
  label: string;
  value: PlannedTrainingStatus;
}[];

export function NextDifficultyPlanner({
  aiAnalysis,
  aiError,
  isAiLoading,
  isLocked = false,
  lockReason,
  onApplyRecommendation,
  onChange,
  onBack,
  onReset,
  onSave,
  onTrainingStatusChange,
  selectedDate,
  settings,
  trainingStatus,
}: NextDifficultyPlannerProps) {
  const hasAiRecommendations = Boolean(aiAnalysis?.trainingRecommendation.recommendations.length);

  return (
    <Card className="model-card difficulty-planner-card" aria-label="훈련 난이도 설정">
      <CardHeader className="difficulty-planner-header">
        <div className="difficulty-planner-title-group">
          <CardTitle className="difficulty-planner-title">훈련 난이도 선택</CardTitle>
          <CardDescription className="difficulty-planner-description">
            {formatFullDate(selectedDate)} 훈련 일정과 난이도를 확인합니다.
          </CardDescription>
        </div>
        <CardAction className="difficulty-header-actions">
          <ShadButton
            className="difficulty-ai-button"
            disabled={isLocked || isAiLoading}
            onClick={onApplyRecommendation}
            size="sm"
            variant="secondary"
          >
            {hasAiRecommendations ? 'AI 추천 적용하기' : 'AI 추천 불러오기'}
          </ShadButton>
          <ShadButton
            aria-label="레이더 차트로 돌아가기"
            className="difficulty-back-button"
            onClick={onBack}
            size="sm"
            variant="default"
          >
            <ArrowLeft aria-hidden="true" />
            뒤로
          </ShadButton>
        </CardAction>
      </CardHeader>

      <CardContent className="difficulty-planner-content">
        {isLocked ? (
          <div className="difficulty-lock-notice" role="status">
            <KeyRound aria-hidden="true" />
            <span>{lockReason ?? '진행중인 세션은 난이도를 수정할 수 없습니다.'}</span>
          </div>
        ) : null}

        {aiAnalysis?.trainingRecommendation.recommendations.length ? (
          <section className="difficulty-ai-recommendation" aria-labelledby="difficulty-ai-title">
            <Typography
              as="h2"
              className="difficulty-ai-recommendation__title"
              id="difficulty-ai-title"
              variant="h3"
            >
              AI 추천 단계
            </Typography>
            <div className="difficulty-ai-summary">
            {aiAnalysis.trainingRecommendation.recommendations.slice(0, 4).map((item) => (
              <span key={`${item.domainId}-${item.gameId}`}>
                {item.domainName} · {item.gameName} · {item.recommendedDifficulty}단계
              </span>
            ))}
            </div>
          </section>
        ) : null}

        {aiError ? (
          <Typography as="p" className="difficulty-ai-error" variant="muted">
            AI 추천을 불러오지 못했습니다. 백엔드 실행 후 다시 눌러주세요.
          </Typography>
        ) : null}

        <div className="difficulty-setting-grid">
          {difficultyGameOptions.map((item) => {
            const selectedGame = settings[item.id].game;
            const difficultyOptions = getDifficultyOptionsForGame(selectedGame);

            return (
              <fieldset className="difficulty-setting-card" key={item.id}>
                <legend className="difficulty-setting-card__legend">{item.areaLabel}</legend>
                <div className="difficulty-field">
                  <span className="difficulty-field__label">게임</span>
                  <Select
                    disabled={isLocked}
                    onValueChange={(value) => onChange(item.id, 'game', value)}
                    value={selectedGame}
                  >
                    <SelectTrigger
                      aria-label={`${item.areaLabel} 게임 선택`}
                      className="difficulty-select"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="difficulty-select-content">
                      {item.games.map((game) => (
                        <SelectItem key={game} value={game}>
                          {game}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="difficulty-field">
                  <span className="difficulty-field__label">난이도</span>
                  <Select
                    disabled={isLocked}
                    onValueChange={(value) => onChange(item.id, 'difficulty', value)}
                    value={settings[item.id].difficulty}
                  >
                    <SelectTrigger
                      aria-label={`${item.areaLabel} 난이도 선택`}
                      className="difficulty-select difficulty-select--level"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="difficulty-select-content">
                      {difficultyOptions.map((level) => (
                        <SelectItem key={level} value={level}>
                          {level}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="difficulty-actions">
          <div className="difficulty-action-buttons">
            <ToggleGroup
              aria-label="훈련 유형 선택"
              className="difficulty-training-type-toggle"
              onValueChange={(value) => {
                if (value) {
                  onTrainingStatusChange(value as PlannedTrainingStatus);
                }
              }}
              type="single"
              value={trainingStatus}
            >
              {trainingStatusOptions.map((option) => {
                const Icon = option.icon;

                return (
                  <ToggleGroupItem
                    className="difficulty-training-type-toggle__item"
                    disabled={isLocked}
                    key={option.value}
                    value={option.value}
                  >
                    <Icon aria-hidden="true" />
                    {option.label}
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
            <ShadButton
              className="difficulty-action-button difficulty-action-button--cancel"
              disabled={isLocked}
              onClick={onReset}
              variant="outline"
            >
              <RotateCcw aria-hidden="true" />
              취소
            </ShadButton>
            <ShadButton className="difficulty-action-button" disabled={isLocked} onClick={onSave}>
              <Save aria-hidden="true" />
              저장
            </ShadButton>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
