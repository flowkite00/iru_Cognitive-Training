import { areaTabs } from '../model/navigation';

import {
  learningRecordStatusLabels,
  learningRecordTypeLabels,
  type LearningRecordDatum,
  type LearningRecordGame,
  type LearningRecordStatus,
  type LearningRecordType,
} from '@/entities/statistics';
import { formatCompactDate } from '@/shared/lib/date';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/primitives/card';

import './LearningRecordChart.css';

type LearningRecordChartProps = {
  onRecordSelect?: (record: LearningRecordDatum) => void;
  records: LearningRecordDatum[];
};

function getRecordTypeClassName(type: LearningRecordType) {
  return `learning-record-type learning-record-type--${type}`;
}

function getRecordStatusClassName(status: LearningRecordStatus) {
  return `learning-record-status learning-record-status--${status}`;
}

function LearningRecordGameChip({ game }: { game: LearningRecordGame }) {
  return (
    <span
      aria-label={`${game.gameName} ${game.stage}단계`}
      className="learning-record-game-chip"
    >
      <span className="learning-record-game-chip__name">{game.gameName}</span>
      <span className="learning-record-game-chip__stage">{game.stage}</span>
    </span>
  );
}

export function LearningRecordChart({
  onRecordSelect,
  records,
}: LearningRecordChartProps) {
  const isInteractive = Boolean(onRecordSelect);

  return (
    <Card aria-label="훈련 내역표" className="model-card learning-record-card">
      <CardHeader className="learning-record-header">
        <div className="learning-record-title-group">
          <CardDescription className="learning-record-eyebrow">
            훈련 내역
          </CardDescription>
          <CardTitle className="learning-record-title">
            날짜별 게임 진행 단계
          </CardTitle>
        </div>
      </CardHeader>

      <CardContent className="learning-record-content">
        <div className="learning-record-table-shell">
          <table className="learning-record-table">
            <colgroup>
              <col className="learning-record-col-date" />
              <col className="learning-record-col-type" />
              <col className="learning-record-col-status" />
              {areaTabs.map((area) => (
                <col className="learning-record-col-area" key={area.id} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th scope="col">진행날짜</th>
                <th scope="col">센터/숙제 여부</th>
                <th scope="col">상태</th>
                {areaTabs.map((area) => (
                  <th key={area.id} scope="col">
                    {area.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr
                  className={isInteractive ? 'is-clickable' : undefined}
                  key={record.id}
                  onClick={isInteractive ? () => onRecordSelect?.(record) : undefined}
                  onKeyDown={
                    isInteractive
                      ? (event) => {
                          if (event.key !== 'Enter' && event.key !== ' ') {
                            return;
                          }

                          event.preventDefault();
                          onRecordSelect?.(record);
                        }
                      : undefined
                  }
                  role={isInteractive ? 'button' : undefined}
                  tabIndex={isInteractive ? 0 : undefined}
                  title={isInteractive ? '일자 데이터 보기' : undefined}
                >
                  <th scope="row">{formatCompactDate(record.date)}</th>
                  <td>
                    <span className={getRecordTypeClassName(record.type)}>
                      {learningRecordTypeLabels[record.type]}
                    </span>
                  </td>
                  <td>
                    <span className={getRecordStatusClassName(record.status)}>
                      {learningRecordStatusLabels[record.status]}
                    </span>
                  </td>
                  {areaTabs.map((area) => (
                    <td key={area.id}>
                      <div className="learning-record-game-list">
                        {record.games[area.id].map((game) => (
                          <LearningRecordGameChip
                            game={game}
                            key={`${record.id}-${area.id}-${game.gameName}`}
                          />
                        ))}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

