import { KeyRound, X } from 'lucide-react';
import { type FormEvent } from 'react';


import type { ChildFormValues } from '@/entities/student';
import { Button as ShadButton } from '@/shared/ui/primitives/button';

import './ChildProfileModal.css';

export type ChildProfileModalMode = 'create' | 'edit';

type ChildProfileModalProps = {
  mode: ChildProfileModalMode;
  onChange: (field: keyof ChildFormValues, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  values: ChildFormValues;
};

export function ChildProfileModal({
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
                onChange={(event) => onChange('birthDate', event.target.value)}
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
                onChange={(event) => onChange('guardianPhone', event.target.value)}
                placeholder="010-0000-0000"
                required
                type="tel"
                value={values.guardianPhone}
              />
            </label>

            <label className="child-form-field">
              <span>임시 시리얼 유효기간</span>
              <input
                onChange={(event) => onChange('serialValidUntil', event.target.value)}
                required
                type="date"
                value={values.serialValidUntil}
              />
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
                  생성 또는 수정 후 아이 카드에서 임시 시리얼 번호를 확인하고 재발급할 수 있습니다.
                </p>
              </div>
            </div>
            <p className="child-modal-guide__warning">
              임시 시리얼 번호와 유효기간은 앱 등록 전에 보호자에게 안내되는 값입니다.
              유효기간이 지나면 재발급 버튼으로 새 번호를 발급하세요.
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
