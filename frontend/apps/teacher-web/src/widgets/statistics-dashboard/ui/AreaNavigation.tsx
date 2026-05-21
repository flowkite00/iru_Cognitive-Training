import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { CSSProperties } from 'react';


import { areaTabs } from '../model/navigation';

import type { AreaId } from '@/entities/statistics';
import { Button, Typography } from '@/shared/ui';


import './AreaNavigation.css';

type AreaNavigationProps = {
  activeArea: AreaId;
  onAreaChange: (areaId: AreaId) => void;
};

export function AreaNavigation({ activeArea, onAreaChange }: AreaNavigationProps) {
  return (
    <nav className="area-section" aria-label="영역별 누적 데이터 이동">
      {areaTabs.map((area) => (
        <Button
          aria-pressed={activeArea === area.id}
          className="area-button"
          key={area.id}
          onClick={() => onAreaChange(area.id)}
          size="lg"
          style={{ '--area-color': area.color } as CSSProperties}
          type="button"
          variant={activeArea === area.id ? 'default' : 'outline'}
        >
          <FontAwesomeIcon
            aria-hidden="true"
            className="area-button__icon"
            icon={area.icon}
          />
          <Typography as="span" className="area-button__label" variant="small">
            {area.label}
          </Typography>
        </Button>
      ))}
    </nav>
  );
}
