import { faUserGroup } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Cake,
  CalendarDays,
  KeyRound,
  Phone,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { ReactNode } from 'react';

import type { ChildProfile } from '@/entities/student';
import { formatProfileDate } from '@/entities/student';
import { Badge } from '@/shared/ui/primitives/badge';
import { Button } from '@/shared/ui/primitives/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/ui/primitives/card';

type StatisticsSidebarProps = {
  activeChild: ChildProfile | null;
  isChildListOpen: boolean;
  onDeleteSerial: (childId: string) => void;
  onOpenChildList: () => void;
  onOpenSerialModal: (child: ChildProfile) => void;
};

export function StatisticsSidebar({
  activeChild,
  isChildListOpen,
  onDeleteSerial,
  onOpenChildList,
  onOpenSerialModal,
}: StatisticsSidebarProps) {
  return (
    <div className="statistics-navbar-shell">
      <aside className="statistics-navbar" aria-label="아동 관리 사이드바">
        <nav className="statistics-nav-section" aria-label="아이 관리">
          <p className="statistics-nav-section-title">아이 관리</p>
          <Button
            aria-label="아이 목록"
            className={`statistics-child-button statistics-nav-button${
              isChildListOpen ? ' is-active' : ''
            }`}
            onClick={onOpenChildList}
            size="lg"
            title="아이 목록"
            variant="ghost"
          >
            <FontAwesomeIcon
              aria-hidden="true"
              className="statistics-nav-icon"
              icon={faUserGroup}
            />
            <span className="statistics-nav-label">아이 목록</span>
          </Button>
        </nav>

        {isChildListOpen || !activeChild ? (
          <section className="statistics-nav-section" aria-label="아동 상세 안내">
            <p className="statistics-nav-section-title">아동 상세</p>
            <div className="statistics-dashboard-disabled-card">
              <span className="statistics-dashboard-disabled-card__icon">
                <UserRound aria-hidden="true" />
              </span>
              <span className="statistics-dashboard-disabled-card__body">
                <strong>아동 선택 필요</strong>
                <span>대시보드로 이동하면 통계 메뉴가 열립니다.</span>
              </span>
            </div>
          </section>
        ) : (
          <section className="statistics-nav-section statistics-child-profile-section">
            <p className="statistics-nav-section-title">아동 상세</p>
            <Card
              aria-label={`${activeChild.name} 아동 상세 정보`}
              className="statistics-child-profile-card"
            >
              <CardHeader className="statistics-child-profile-header">
                <span className="statistics-child-profile-avatar" aria-hidden="true">
                  <UserRound />
                </span>
                <div className="statistics-child-profile-heading">
                  <span>현재 아동</span>
                  <CardTitle className="statistics-child-profile-name">
                    {activeChild.name}
                    <Badge className="statistics-child-profile-badge" variant="outline">
                      {activeChild.gender}
                    </Badge>
                  </CardTitle>
                </div>
              </CardHeader>

              <CardContent className="statistics-child-profile-content">
                <section className="statistics-child-serial-card" aria-label="임시 시리얼 번호">
                  <span className="statistics-child-serial-card__label">
                    <KeyRound aria-hidden="true" />
                    임시 시리얼 번호
                  </span>
                  <strong>{activeChild.serialNumber || '설정 전'}</strong>
                  <span className="statistics-child-serial-card__validity">
                    유효기간{' '}
                    {activeChild.serialValidUntil
                      ? formatProfileDate(activeChild.serialValidUntil)
                      : '설정 전'}
                  </span>
                </section>

                <div className="statistics-child-profile-facts">
                  <ChildProfileFact
                    icon={<Cake aria-hidden="true" />}
                    label="생년월일"
                    value={formatProfileDate(activeChild.birthDate)}
                  />
                  <ChildProfileFact
                    icon={<ShieldCheck aria-hidden="true" />}
                    label="보호자"
                    value={activeChild.guardianName || '-'}
                  />
                  <ChildProfileFact
                    icon={<CalendarDays aria-hidden="true" />}
                    label="등록일자"
                    value={formatProfileDate(activeChild.registeredAt)}
                  />
                  <ChildProfileFact
                    icon={<KeyRound aria-hidden="true" />}
                    label="외부 시리얼"
                    value={activeChild.externalSerialNumber || '-'}
                  />
                  <ChildProfileFact
                    icon={<Phone aria-hidden="true" />}
                    label="보호자 연락처"
                    value={activeChild.guardianPhone || '-'}
                    wide
                  />
                </div>

                <div className="statistics-child-profile-memo">
                  <span>메모</span>
                  <p>{activeChild.memo || '등록된 메모가 없습니다.'}</p>
                </div>
              </CardContent>

              <CardFooter className="statistics-child-serial-actions">
                <Button
                  onClick={() => onOpenSerialModal(activeChild)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <KeyRound aria-hidden="true" />
                  임시 시리얼 발급
                </Button>
                {activeChild.serialNumber ? (
                  <Button
                    className="statistics-child-serial-delete"
                    onClick={() => onDeleteSerial(activeChild.id)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Trash2 aria-hidden="true" />
                    임시 시리얼 폐기
                  </Button>
                ) : null}
              </CardFooter>
            </Card>
          </section>
        )}
      </aside>
    </div>
  );
}

type ChildProfileFactProps = {
  icon: ReactNode;
  label: string;
  value: string;
  wide?: boolean;
};

function ChildProfileFact({ icon, label, value, wide = false }: ChildProfileFactProps) {
  return (
    <div className={`statistics-child-profile-fact${wide ? ' is-wide' : ''}`}>
      <span className="statistics-child-profile-fact__icon">{icon}</span>
      <span className="statistics-child-profile-fact__label">{label}</span>
      <strong title={value}>{value}</strong>
    </div>
  );
}
