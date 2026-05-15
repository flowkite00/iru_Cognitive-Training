import {
  ClipboardEdit,
  KeyRound,
  Plus,
  Search,
  Trash2,
  UserX,
} from 'lucide-react';

import type {
  ChildFormValues,
  ChildProfile,
} from '@/entities/student';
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
  errorMessage: string;
  expandedChildId: string | null;
  formErrors?: Partial<Record<keyof ChildFormValues, string>>;
  formMode: ChildProfileModalMode;
  formValues: ChildFormValues;
  isLoading: boolean;
  isModalOpen: boolean;
  onChangeForm: (field: keyof ChildFormValues, value: string) => void;
  onCloseModal: () => void;
  onCreateChild: () => void;
  onDeleteChild: (childId: string) => void;
  onDeleteSerial: (childId: string) => void;
  onEditChild: (child: ChildProfile) => void;
  onOpenDashboard: (childId: string) => void;
  onOpenSerialModal: (child: ChildProfile) => void;
  onSearchChange: (value: string) => void;
  onSelectChild: (childId: string) => void;
  onSubmitChild: () => void;
  profiles: ChildProfile[];
  searchTerm: string;
};

export function ChildListPage({
  errorMessage,
  expandedChildId,
  formErrors,
  formMode,
  formValues,
  isLoading,
  isModalOpen,
  onChangeForm,
  onCloseModal,
  onCreateChild,
  onDeleteChild,
  onDeleteSerial,
  onEditChild,
  onOpenDashboard,
  onOpenSerialModal,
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
    <section className="child-management-page" aria-labelledby="child-list-title">
      <div className="child-management-shell">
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
            <span>이름 가나다순</span>
          </div>

          {errorMessage ? (
            <div className="child-empty-state" role="alert">
              {errorMessage}
            </div>
          ) : null}

          {!errorMessage && filteredProfiles.length > 0 ? (
            <div className="child-list-table" aria-busy={isLoading}>
              <div className="child-list-head" aria-hidden="true">
                <span>이름</span>
                <span>보호자</span>
                <span>시리얼 상태</span>
                <span>등록일</span>
                <span>이동</span>
              </div>

              {filteredProfiles.map((profile) => {
                const isActive = profile.id === expandedChildId;
                const hasSerial = Boolean(profile.serialNumber);

                return (
                  <div className="child-list-entry" key={profile.id}>
                    <div className={`child-list-row${isActive ? ' is-active' : ''}`}>
                      <button
                        aria-expanded={isActive}
                        className="child-list-toggle"
                        onClick={() => onSelectChild(profile.id)}
                        type="button"
                      >
                        <span className="child-row-name">{profile.name}</span>
                        <span className="child-row-muted">{profile.guardianName || '-'}</span>
                        <span>
                          <Badge
                            className={`child-serial-status${
                              hasSerial ? ' child-serial-status--issued' : ''
                            }`}
                            variant="outline"
                          >
                            {hasSerial ? '발급됨' : '미발급'}
                          </Badge>
                        </span>
                        <span className="child-row-muted">{formatProfileDate(profile.registeredAt)}</span>
                      </button>
                      <ShadButton
                        className="child-row-dashboard-button"
                        data-child-dashboard-id={profile.id}
                        onClick={() => onOpenDashboard(profile.id)}
                        type="button"
                        variant="outline"
                      >
                        대시보드로
                      </ShadButton>
                    </div>

                    {isActive ? (
                      <article className="child-detail-panel" aria-label={`${profile.name} 상세 정보`}>
                        <header className="child-detail-panel__header">
                          <div>
                            <p className="child-detail-panel__eyebrow">선택된 아이 상세</p>
                            <div className="child-detail-panel__title-row">
                              <h2>{profile.name}</h2>
                              <Badge className="child-gender-badge" variant="outline">
                                {profile.gender}
                              </Badge>
                            </div>
                          </div>
                        </header>

                        <dl className="child-detail-grid">
                          <div>
                            <dt>생년월일</dt>
                            <dd>{formatProfileDate(profile.birthDate)}</dd>
                          </div>
                          <div>
                            <dt>보호자</dt>
                            <dd>{profile.guardianName}</dd>
                          </div>
                          <div>
                            <dt>보호자 연락처</dt>
                            <dd>{profile.guardianPhone}</dd>
                          </div>
                          <div>
                            <dt>등록일자</dt>
                            <dd>{formatProfileDate(profile.registeredAt)}</dd>
                          </div>
                          <div>
                            <dt>외부 시리얼</dt>
                            <dd>{profile.externalSerialNumber}</dd>
                          </div>
                          <div>
                            <dt>임시 시리얼 번호</dt>
                            <dd>{profile.serialNumber || '설정 전'}</dd>
                          </div>
                          <div>
                            <dt>유효기간</dt>
                            <dd>
                              {profile.serialValidUntil
                                ? formatProfileDate(profile.serialValidUntil)
                                : '설정 전'}
                            </dd>
                          </div>
                        </dl>

                        <section className="child-memo-panel">
                          <span>메모</span>
                          <p>{profile.memo || '등록된 메모가 없습니다.'}</p>
                        </section>

                        <footer className="child-detail-actions">
                          <ShadButton onClick={() => onEditChild(profile)} type="button" variant="outline">
                            <ClipboardEdit aria-hidden="true" />
                            수정
                          </ShadButton>
                          <ShadButton onClick={() => onOpenSerialModal(profile)} type="button" variant="outline">
                            <KeyRound aria-hidden="true" />
                            임시 시리얼 발급
                          </ShadButton>
                          {profile.serialNumber ? (
                            <ShadButton
                              className="child-delete-serial-button"
                              onClick={() => onDeleteSerial(profile.id)}
                              type="button"
                              variant="outline"
                            >
                              <Trash2 aria-hidden="true" />
                              임시 시리얼 폐기
                            </ShadButton>
                          ) : null}
                          <ShadButton
                            className="child-delete-button"
                            onClick={() => onDeleteChild(profile.id)}
                            type="button"
                            variant="outline"
                          >
                            <UserX aria-hidden="true" />
                            아동 삭제
                          </ShadButton>
                        </footer>
                      </article>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          {!isLoading && !errorMessage && filteredProfiles.length === 0 ? (
            <div className="child-empty-state" role="status">
              검색 결과가 없습니다. 새 아이를 생성하거나 검색어를 다시 확인하세요.
            </div>
          ) : null}
        </section>
      </div>

      {isModalOpen ? (
        <ChildProfileModal
          errors={formErrors}
          mode={formMode}
          onChange={onChangeForm}
          onClose={onCloseModal}
          onSubmit={onSubmitChild}
          values={formValues}
        />
      ) : null}

    </section>
  );
}
