import {
  CalendarDays,
  ChevronDown,
  ClipboardEdit,
  KeyRound,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

import type { ChildFormValues, ChildProfile } from '@/entities/student';
import { formatProfileDate } from '@/entities/student';
import {
  type ChildProfileModalMode,
  ChildProfileModal,
} from '@/features/child-profile-editor';
import { Typography } from '@/shared/ui';
import { Badge } from '@/shared/ui/primitives/badge';
import { Button as ShadButton } from '@/shared/ui/primitives/button';

import './ChildListPage.css';

type ChildListPageProps = {
  expandedChildId: string | null;
  formMode: ChildProfileModalMode;
  formValues: ChildFormValues;
  isModalOpen: boolean;
  onChangeForm: (field: keyof ChildFormValues, value: string) => void;
  onCloseModal: () => void;
  onCreateChild: () => void;
  onEditChild: (child: ChildProfile) => void;
  onOpenDashboard: (childId: string) => void;
  onRefreshSerial: (childId: string) => void;
  onSearchChange: (value: string) => void;
  onSelectChild: (childId: string) => void;
  onSubmitChild: () => void;
  profiles: ChildProfile[];
  searchTerm: string;
};

export function ChildListPage({
  expandedChildId,
  formMode,
  formValues,
  isModalOpen,
  onChangeForm,
  onCloseModal,
  onCreateChild,
  onEditChild,
  onOpenDashboard,
  onRefreshSerial,
  onSearchChange,
  onSelectChild,
  onSubmitChild,
  profiles,
  searchTerm,
}: ChildListPageProps) {
  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredProfiles = profiles.filter((profile) => {
    if (!normalizedSearch) {
      return true;
    }

    return [
      profile.name,
      profile.guardianName,
      profile.guardianPhone,
      profile.serialNumber,
    ].some((value) => value.toLowerCase().includes(normalizedSearch));
  });

  return (
    <main className="overall-page child-management-page">
      <section className="child-management-shell" aria-labelledby="child-list-title">
        <header className="child-management-header">
          <div className="dashboard-title-group">
            <Typography as="h1" className="dashboard-title" id="child-list-title" variant="h1">
              아이 선택
            </Typography>
            <Typography as="p" variant="muted">
              이름으로 아이를 찾고, 등록 정보와 임시 시리얼 번호를 관리하세요.
            </Typography>
          </div>

          <ShadButton className="child-create-button" onClick={onCreateChild} type="button">
            <Plus aria-hidden="true" />
            아이 생성
          </ShadButton>
        </header>

        <section className="child-management-card" aria-label="아이 검색 및 목록">
          <label className="child-search-field">
            <Search aria-hidden="true" />
            <input
              aria-label="아이 검색"
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="아이 이름, 보호자, 시리얼 번호로 검색"
              type="search"
              value={searchTerm}
            />
          </label>

          <div className="child-result-strip" aria-live="polite">
            <span>{filteredProfiles.length}명 표시 중</span>
            <span>최근 등록일 기준</span>
          </div>

          <div className="child-list-stack">
            {filteredProfiles.map((profile) => {
              const isActive = profile.id === expandedChildId;

              return (
                <div className="child-list-entry" key={profile.id}>
                  <button
                    aria-expanded={isActive}
                    className={`child-list-row${isActive ? ' is-active' : ''}`}
                    onClick={() => onSelectChild(profile.id)}
                    type="button"
                  >
                    <span>{profile.name}</span>
                    <small>{profile.guardianName} 보호자</small>
                    <ChevronDown aria-hidden="true" />
                  </button>

                  {isActive ? (
                    <article className="child-detail-panel" aria-label={`${profile.name} 상세 정보`}>
                      <header className="child-detail-panel__header">
                        <div>
                          <p className="child-detail-panel__eyebrow">선택된 아이</p>
                          <h2>{profile.name}</h2>
                        </div>
                        <Badge className="child-status-badge" variant="outline">
                          {profile.gender} · {formatProfileDate(profile.birthDate)}
                        </Badge>
                      </header>

                      <div className="child-info-grid">
                        <div className="child-info-item">
                          <UserRound aria-hidden="true" />
                          <span>이름</span>
                          <strong>{profile.name}</strong>
                        </div>
                        <div className="child-info-item">
                          <ShieldCheck aria-hidden="true" />
                          <span>보호자</span>
                          <strong>{profile.guardianName}</strong>
                        </div>
                        <div className="child-info-item">
                          <CalendarDays aria-hidden="true" />
                          <span>등록일자</span>
                          <strong>{formatProfileDate(profile.registeredAt)}</strong>
                        </div>
                        <div className="child-info-item">
                          <KeyRound aria-hidden="true" />
                          <span>외부 시리얼</span>
                          <strong>{profile.externalSerialNumber}</strong>
                        </div>
                      </div>

                      <section className="child-serial-panel" aria-label="임시 시리얼 번호">
                        <div>
                          <span>임시 시리얼 번호</span>
                          <strong>{profile.serialNumber}</strong>
                        </div>
                        <div>
                          <span>유효기간</span>
                          <strong>{formatProfileDate(profile.serialValidUntil)}</strong>
                        </div>
                      </section>

                      <div className="child-guardian-panel">
                        <span>보호자 연락처</span>
                        <strong>{profile.guardianPhone}</strong>
                      </div>

                      <section className="child-memo-panel">
                        <span>메모</span>
                        <p>{profile.memo || '등록된 메모가 없습니다.'}</p>
                      </section>

                      <footer className="child-detail-actions">
                        <ShadButton onClick={() => onEditChild(profile)} type="button" variant="outline">
                          <ClipboardEdit aria-hidden="true" />
                          수정
                        </ShadButton>
                        <ShadButton onClick={() => onRefreshSerial(profile.id)} type="button" variant="outline">
                          <RotateCcw aria-hidden="true" />
                          코드 재발급
                        </ShadButton>
                        <ShadButton onClick={() => onOpenDashboard(profile.id)} type="button">
                          대시보드로
                        </ShadButton>
                      </footer>
                    </article>
                  ) : null}
                </div>
              );
            })}
          </div>

          {filteredProfiles.length === 0 ? (
            <div className="child-empty-state" role="status">
              검색 결과가 없습니다. 새 아이를 생성하거나 검색어를 다시 확인하세요.
            </div>
          ) : null}
        </section>
      </section>

      {isModalOpen ? (
        <ChildProfileModal
          mode={formMode}
          onChange={onChangeForm}
          onClose={onCloseModal}
          onSubmit={onSubmitChild}
          values={formValues}
        />
      ) : null}
    </main>
  );
}
