import {
  Cake,
  CalendarDays,
  ChevronDown,
  ClipboardEdit,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { FormEvent } from 'react';

import type {
  ChildFormValues,
  ChildProfile,
  ChildTemporarySerialValues,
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
  formMode: ChildProfileModalMode;
  formValues: ChildFormValues;
  isLoading: boolean;
  isModalOpen: boolean;
  isSerialModalOpen: boolean;
  onChangeForm: (field: keyof ChildFormValues, value: string) => void;
  onChangeSerialForm: (field: keyof ChildTemporarySerialValues, value: string) => void;
  onCloseModal: () => void;
  onCloseSerialModal: () => void;
  onCreateChild: () => void;
  onDeleteSerial: (childId: string) => void;
  onEditChild: (child: ChildProfile) => void;
  onOpenDashboard: (childId: string) => void;
  onOpenSerialModal: (child: ChildProfile) => void;
  onSearchChange: (value: string) => void;
  onSelectChild: (childId: string) => void;
  onSubmitSerial: () => void;
  onSubmitChild: () => void;
  profiles: ChildProfile[];
  searchTerm: string;
  serialFormChildName: string;
  serialFormValues: ChildTemporarySerialValues;
};

type TemporarySerialModalProps = {
  childName: string;
  onChange: (field: keyof ChildTemporarySerialValues, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  values: ChildTemporarySerialValues;
};

function TemporarySerialModal({
  childName,
  onChange,
  onClose,
  onSubmit,
  values,
}: TemporarySerialModalProps) {
  const dateRange = getTemporarySerialDateRange();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <div className="child-modal-backdrop" role="presentation">
      <section
        aria-labelledby="temporary-serial-modal-title"
        aria-modal="true"
        className="temporary-serial-modal"
        role="dialog"
      >
        <header className="temporary-serial-modal__header">
          <div>
            <p className="temporary-serial-modal__eyebrow">임시 시리얼 발급</p>
            <h2 id="temporary-serial-modal-title">
              {childName ? `${childName} 임시 시리얼 설정` : '임시 시리얼 설정'}
            </h2>
          </div>
          <ShadButton
            aria-label="모달 닫기"
            className="temporary-serial-modal__close"
            onClick={onClose}
            size="icon"
            type="button"
            variant="outline"
          >
            <X aria-hidden="true" />
          </ShadButton>
        </header>

        <form className="temporary-serial-modal__body" onSubmit={handleSubmit}>
          <div className="temporary-serial-settings-box">
            <label className="temporary-serial-field">
              <span>유효기간</span>
              <input
                autoFocus
                max={dateRange.max}
                min={dateRange.min}
                onChange={(event) => onChange('serialValidUntil', event.target.value)}
                required
                type="date"
                value={values.serialValidUntil}
              />
            </label>
          </div>

          <footer className="temporary-serial-modal__actions">
            <ShadButton onClick={onClose} type="button" variant="outline">
              취소
            </ShadButton>
            <ShadButton type="submit">저장</ShadButton>
          </footer>
        </form>
      </section>
    </div>
  );
}

function getTemporarySerialDateRange() {
  const today = new Date();

  return {
    max: formatDateInput(addDays(today, 3)),
    min: formatDateInput(addDays(today, 1)),
  };
}

function addDays(value: Date, days: number) {
  const nextDate = new Date(value.getFullYear(), value.getMonth(), value.getDate());
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

function formatDateInput(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const date = String(value.getDate()).padStart(2, '0');

  return `${year}-${month}-${date}`;
}

export function ChildListPage({
  errorMessage,
  expandedChildId,
  formMode,
  formValues,
  isLoading,
  isModalOpen,
  isSerialModalOpen,
  onChangeForm,
  onChangeSerialForm,
  onCloseModal,
  onCloseSerialModal,
  onCreateChild,
  onDeleteSerial,
  onEditChild,
  onOpenDashboard,
  onOpenSerialModal,
  onSearchChange,
  onSelectChild,
  onSubmitSerial,
  onSubmitChild,
  profiles,
  searchTerm,
  serialFormChildName,
  serialFormValues,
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
            <span>최근 등록일 기준</span>
          </div>

          {errorMessage ? (
            <div className="child-empty-state" role="alert">
              {errorMessage}
            </div>
          ) : null}

          <div className="child-list-stack" aria-busy={isLoading}>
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
                          <div className="child-detail-panel__title-row">
                            <h2>{profile.name}</h2>
                            <Badge className="child-gender-badge" variant="outline">
                              {profile.gender}
                            </Badge>
                          </div>
                        </div>
                      </header>

                      <div className="child-info-grid">
                        <div className="child-info-item">
                          <Cake aria-hidden="true" />
                          <span>생년월일</span>
                          <strong>{formatProfileDate(profile.birthDate)}</strong>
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
                          <strong>{profile.serialNumber || '설정 전'}</strong>
                        </div>
                        <div>
                          <span>유효기간</span>
                          <strong>
                            {profile.serialValidUntil
                              ? formatProfileDate(profile.serialValidUntil)
                              : '설정 전'}
                          </strong>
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
                          data-child-dashboard-id={profile.id}
                          onClick={() => onOpenDashboard(profile.id)}
                          type="button"
                        >
                          대시보드로
                        </ShadButton>
                      </footer>
                    </article>
                  ) : null}
                </div>
              );
            })}
          </div>

          {!isLoading && !errorMessage && filteredProfiles.length === 0 ? (
            <div className="child-empty-state" role="status">
              검색 결과가 없습니다. 새 아이를 생성하거나 검색어를 다시 확인하세요.
            </div>
          ) : null}
        </section>
      </div>

      {isModalOpen ? (
        <ChildProfileModal
          mode={formMode}
          onChange={onChangeForm}
          onClose={onCloseModal}
          onSubmit={onSubmitChild}
          values={formValues}
        />
      ) : null}

      {isSerialModalOpen ? (
        <TemporarySerialModal
          childName={serialFormChildName}
          onChange={onChangeSerialForm}
          onClose={onCloseSerialModal}
          onSubmit={onSubmitSerial}
          values={serialFormValues}
        />
      ) : null}
    </section>
  );
}
