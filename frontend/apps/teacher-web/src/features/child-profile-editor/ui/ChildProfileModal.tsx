import { KeyRound, X } from 'lucide-react';
import { type FormEvent } from 'react';


import type { ChildFormValues } from '@/entities/student';
import { Button as ShadButton } from '@/shared/ui/primitives/button';

import './ChildProfileModal.css';

export type ChildProfileModalMode = 'create' | 'edit';

type ChildProfileModalProps = {
  errors?: Partial<Record<keyof ChildFormValues, string>>;
  mode: ChildProfileModalMode;
  onChange: (field: keyof ChildFormValues, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  values: ChildFormValues;
};

export function ChildProfileModal({
  errors = {},
  mode,
  onChange,
  onClose,
  onSubmit,
  values,
}: ChildProfileModalProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  const handleBirthDateChange = (value: string) => {
    onChange('birthDate', normalizeDateYear(value));
  };

  return (
    <div className="child-modal-backdrop" role="presentation">
      <section
        aria-labelledby="child-modal-title"
        aria-modal="true"
        className="child-modal"
        role="dialog"
      >
        <header className="child-modal__header">
          <div>
            <p className="child-modal__eyebrow">아이 생성/수정</p>
            <h2 id="child-modal-title">
              {mode === 'create' ? '새 아이 등록' : '아이 정보 수정'}
            </h2>
          </div>
          <ShadButton
            aria-label="모달 닫기"
            className="child-modal__close"
            onClick={onClose}
            size="icon"
            type="button"
            variant="outline"
          >
            <X aria-hidden="true" />
          </ShadButton>
        </header>

        <form className="child-modal__body" onSubmit={handleSubmit}>
          <div className="child-form-grid">
            <label className="child-form-field">
              <span>이름</span>
              <input
                onChange={(event) => onChange('name', event.target.value)}
                placeholder="아이 이름"
                required
                type="text"
                value={values.name}
              />
            </label>

            <label className="child-form-field">
              <span>생년월일</span>
              <input
                max="9999-12-31"
                min="0001-01-01"
                onChange={(event) => handleBirthDateChange(event.target.value)}
                onInput={(event) => {
                  const input = event.currentTarget;
                  const normalizedValue = normalizeDateYear(input.value);

                  if (input.value !== normalizedValue) {
                    input.value = normalizedValue;
                  }
                }}
                required
                type="date"
                value={values.birthDate}
              />
            </label>

            <div className="child-form-field">
              <span>성별</span>
              <div className="child-gender-toggle" role="group" aria-label="성별 선택">
                {(['남', '여'] as const).map((gender) => (
                  <button
                    aria-pressed={values.gender === gender}
                    key={gender}
                    onClick={() => onChange('gender', gender)}
                    type="button"
                  >
                    {gender}
                  </button>
                ))}
              </div>
            </div>

            <label className="child-form-field">
              <span>보호자 이름</span>
              <input
                onChange={(event) => onChange('guardianName', event.target.value)}
                placeholder="보호자 이름"
                required
                type="text"
                value={values.guardianName}
              />
            </label>

            <label className="child-form-field">
              <span>보호자 번호</span>
              <input
                aria-describedby={errors.guardianPhone ? 'child-guardian-phone-error' : undefined}
                aria-invalid={Boolean(errors.guardianPhone)}
                onChange={(event) => onChange('guardianPhone', event.target.value)}
                placeholder="010-0000-0000"
                required
                type="tel"
                value={values.guardianPhone}
              />
              {errors.guardianPhone ? (
                <p className="child-form-field__error" id="child-guardian-phone-error">
                  {errors.guardianPhone}
                </p>
              ) : null}
            </label>

            <label className="child-form-field child-form-field--wide">
              <span>메모</span>
              <textarea
                onChange={(event) => onChange('memo', event.target.value)}
                placeholder="상담사가 확인할 아이 특이사항을 입력하세요."
                rows={4}
                value={values.memo}
              />
            </label>
          </div>

          <aside className="child-modal-guide" aria-label="임시 시리얼 안내">
            <div className="child-modal-guide__card">
              <KeyRound aria-hidden="true" />
              <div>
                <strong>임시 시리얼 관리</strong>
                <p>
                  아이 기본 정보를 저장한 뒤 상세 카드에서 임시 시리얼 번호와 유효기간을 설정합니다.
                </p>
              </div>
            </div>
            <p className="child-modal-guide__warning">
              설정 전에는 아이 상세 카드에 임시 시리얼 번호 설정 필요 상태가 표시됩니다.
            </p>
          </aside>

          <footer className="child-modal__actions">
            <ShadButton onClick={onClose} type="button" variant="outline">
              취소
            </ShadButton>
            <ShadButton type="submit">
              {mode === 'create' ? '생성' : '저장'}
            </ShadButton>
          </footer>
        </form>
      </section>
    </div>
  );
}

function normalizeDateYear(value: string) {
  const [year = '', month, day] = value.split('-');

  if (year.length <= 4) {
    return value;
  }

  return [year.slice(0, 4), month, day].filter(Boolean).join('-');
}
