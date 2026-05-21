import { X } from 'lucide-react';
import type { FormEvent } from 'react';

import type { ChildTemporarySerialValues } from '@/entities/student';
import { Button } from '@/shared/ui/primitives/button';

import './TemporarySerialModal.css';

type TemporarySerialModalProps = {
  childName: string;
  onChange: (field: keyof ChildTemporarySerialValues, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  values: ChildTemporarySerialValues;
};

export function TemporarySerialModal({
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
            <p className="temporary-serial-modal__eyebrow">숙제 시리얼 발급</p>
            <h2 id="temporary-serial-modal-title">
              {childName ? `${childName} 숙제 시리얼 설정` : '숙제 시리얼 설정'}
            </h2>
          </div>
          <Button
            aria-label="모달 닫기"
            className="temporary-serial-modal__close"
            onClick={onClose}
            size="icon"
            type="button"
            variant="outline"
          >
            <X aria-hidden="true" />
          </Button>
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
            <Button onClick={onClose} type="button" variant="outline">
              취소
            </Button>
            <Button type="submit">저장</Button>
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
