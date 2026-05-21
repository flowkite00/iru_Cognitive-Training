import {
  ChevronDown,
  ClipboardEdit,
  KeyRound,
  Plus,
  Search,
  Trash2,
  UserX,
} from 'lucide-react';
import { useState } from 'react';

import type {
  ChildFormValues,
  ChildProfile,
  ChildStatus,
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
  onActivateChild: (childId: string) => void;
  onCreateChild: () => void;
  onDeleteChild: (childId: string) => void;
  onDeleteSerial: (childId: string) => void;
  onEditChild: (child: ChildProfile) => void;
  onOpenDashboard: (childId: string) => void;
  onOpenSerialModal: (child: ChildProfile) => void;
  onSearchChange: (value: string) => void;
  onSelectChild: (childId: string) => void;
  onStatusFilterChange: (statusFilter: ChildStatus | 'ALL') => void;
  onSubmitChild: () => void;
  profiles: ChildProfile[];
  searchTerm: string;
  statusFilter: ChildStatus | 'ALL';
};

type ChildSortOption = 'name' | 'latest';

const childStatusFilters: Array<{ id: ChildStatus | 'ALL'; label: string }> = [
  { id: 'ALL', label: '전체' },
  { id: 'ACTIVE', label: '활성' },
  { id: 'INACTIVE', label: '비활성' },
];

const childSortOptions: Array<{ id: ChildSortOption; label: string }> = [
  { id: 'name', label: '이름순' },
  { id: 'latest', label: '최신 등록순' },
];

const childNameCollator = new Intl.Collator('ko-KR', {
  numeric: true,
  sensitivity: 'base',
});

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
  onActivateChild,
  onCreateChild,
  onDeleteChild,
  onDeleteSerial,
  onEditChild,
  onOpenDashboard,
  onOpenSerialModal,
  onSearchChange,
  onSelectChild,
  onStatusFilterChange,
  onSubmitChild,
  profiles,
  searchTerm,
  statusFilter,
}: ChildListPageProps) {
  const [deactivateTarget, setDeactivateTarget] = useState<ChildProfile | null>(null);
  const [sortOption, setSortOption] = useState<ChildSortOption>('name');
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const selectedSortOption =
    childSortOptions.find((option) => option.id === sortOption) ?? childSortOptions[0];
  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredProfiles = sortChildListProfiles(
    profiles.filter((profile) => {
      if (!normalizedSearch) {
        return true;
      }

      return [
        profile.name,
        profile.guardianName,
        profile.guardianPhone,
        profile.serialNumber,
      ].some((value) => value.toLowerCase().includes(normalizedSearch));
    }),
    sortOption,
  );

  return (
    <section className="child-management-page" aria-labelledby="child-list-title">
      <div className="child-management-shell">
        <header className="child-management-header">
          <div className="dashboard-title-group">
            <Typography as="h1" className="dashboard-title" id="child-list-title" variant="h1">
              아동 목록
            </Typography>
            <Typography as="p" variant="muted">
              이름으로 아이를 찾고, 등록 정보와 숙제 시리얼 번호를 관리하세요.
            </Typography>
          </div>

          <ShadButton className="child-create-button" onClick={onCreateChild} type="button">
            <Plus aria-hidden="true" />
            아이 생성
          </ShadButton>
        </header>

        <section className="child-management-card" aria-label="아이 검색 및 목록">
          <div className="child-list-controls">
            <div
              className="child-sort-control"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setIsSortMenuOpen(false);
                }
              }}
            >
              <span>정렬</span>
              <button
                aria-expanded={isSortMenuOpen}
                aria-haspopup="menu"
                aria-label="아동 목록 정렬"
                className="child-sort-trigger"
                onClick={() => setIsSortMenuOpen((current) => !current)}
                type="button"
              >
                <span>{selectedSortOption.label}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`child-sort-trigger__icon${isSortMenuOpen ? ' is-open' : ''}`}
                />
              </button>

              {isSortMenuOpen ? (
                <div className="child-sort-menu" role="menu">
                  {childSortOptions.map((option) => (
                    <button
                      aria-checked={sortOption === option.id}
                      className="child-sort-menu__item"
                      key={option.id}
                      onClick={() => {
                        setSortOption(option.id);
                        setIsSortMenuOpen(false);
                      }}
                      role="menuitemradio"
                      type="button"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="child-status-filter" role="group" aria-label="아동 상태 필터">
              {childStatusFilters.map((filter) => (
                <button
                  aria-pressed={statusFilter === filter.id}
                  key={filter.id}
                  onClick={() => onStatusFilterChange(filter.id)}
                  type="button"
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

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
                <span>상태</span>
                <span>시리얼 상태</span>
                <span>등록일</span>
                <span>이동</span>
              </div>

              {filteredProfiles.map((profile) => {
                const isActive = profile.id === expandedChildId;
                const hasSerial = Boolean(profile.serialNumber);
                const isInactive = profile.status === 'INACTIVE';

                return (
                  <div className="child-list-entry" key={profile.id}>
                    <div
                      className={`child-list-row${isActive ? ' is-active' : ''}${
                        isInactive ? ' is-inactive' : ''
                      }`}
                    >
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
                            className={`child-status-badge${
                              isInactive ? ' child-status-badge--inactive' : ''
                            }`}
                            variant="outline"
                          >
                            {isInactive ? '비활성' : '활성'}
                          </Badge>
                        </span>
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
                        disabled={isInactive}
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
                            <dt>숙제 시리얼 번호</dt>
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
                          {!isInactive ? (
                            <ShadButton onClick={() => onOpenSerialModal(profile)} type="button" variant="outline">
                              <KeyRound aria-hidden="true" />
                              숙제 시리얼 발급
                            </ShadButton>
                          ) : null}
                          {!isInactive && profile.serialNumber ? (
                            <ShadButton
                              className="child-delete-serial-button"
                              onClick={() => onDeleteSerial(profile.id)}
                              type="button"
                              variant="outline"
                            >
                              <Trash2 aria-hidden="true" />
                              숙제 시리얼 폐기
                            </ShadButton>
                          ) : null}
                          {isInactive ? (
                            <ShadButton
                              className="child-activate-button"
                              onClick={() => onActivateChild(profile.id)}
                              type="button"
                              variant="outline"
                            >
                              아동 활성화
                            </ShadButton>
                          ) : (
                            <ShadButton
                              className="child-delete-button"
                              onClick={() => setDeactivateTarget(profile)}
                              type="button"
                              variant="outline"
                            >
                              <UserX aria-hidden="true" />
                              아동 비활성화
                            </ShadButton>
                          )}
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

      {deactivateTarget ? (
        <div className="child-confirm-backdrop" role="presentation">
          <section
            aria-labelledby="child-deactivate-confirm-title"
            aria-modal="true"
            className="child-confirm-modal"
            role="dialog"
          >
            <header className="child-confirm-modal__header">
              <div>
                <p className="child-confirm-modal__eyebrow">아동 비활성화</p>
                <h2 id="child-deactivate-confirm-title">
                  아동을 비활성화하시겠습니까?
                </h2>
              </div>
            </header>

            <p className="child-confirm-modal__description">
              {deactivateTarget.name} 아동은 목록에서 숨겨지고, 필요 시 다시 활성화할 수 있습니다.
            </p>

            <footer className="child-confirm-modal__actions">
              <ShadButton
                onClick={() => setDeactivateTarget(null)}
                type="button"
                variant="outline"
              >
                취소
              </ShadButton>
              <ShadButton
                className="child-confirm-modal__confirm"
                onClick={() => {
                  onDeleteChild(deactivateTarget.id);
                  setDeactivateTarget(null);
                }}
                type="button"
              >
                확인
              </ShadButton>
            </footer>
          </section>
        </div>
      ) : null}

    </section>
  );
}

function sortChildListProfiles(profiles: ChildProfile[], sortOption: ChildSortOption) {
  return [...profiles].sort((left, right) => {
    const statusOrder = getChildStatusOrder(left) - getChildStatusOrder(right);

    if (statusOrder !== 0) {
      return statusOrder;
    }

    if (sortOption === 'latest') {
      const registeredOrder =
        Date.parse(right.registeredAt || '') - Date.parse(left.registeredAt || '');

      if (registeredOrder !== 0 && !Number.isNaN(registeredOrder)) {
        return registeredOrder;
      }
    }

    const nameOrder = childNameCollator.compare(left.name, right.name);

    if (nameOrder !== 0) {
      return nameOrder;
    }

    return childNameCollator.compare(left.id, right.id);
  });
}

function getChildStatusOrder(profile: ChildProfile) {
  return profile.status === 'INACTIVE' ? 1 : 0;
}
