import type { ChildFormValues, ChildProfile } from '../types';

export const defaultChildName = '김민준';

export const initialChildProfiles: ChildProfile[] = [
  {
    birthDate: '2018-03-12',
    externalSerialNumber: 'EXT-0421',
    gender: '남',
    guardianName: '김하린',
    guardianPhone: '010-2481-9240',
    id: 'child-minjun',
    latestTrainingDate: '2026-05-06',
    memo: '소리 자극에는 빠르게 반응하지만 문제 해결 과제 전환 시 한 번 더 확인이 필요합니다.',
    name: defaultChildName,
    registeredAt: '2026-04-21',
    serialNumber: 'LRU-0526-1842',
    serialValidUntil: '2026-05-24',
  },
  {
    birthDate: '2017-11-04',
    externalSerialNumber: 'EXT-0398',
    gender: '여',
    guardianName: '박서윤',
    guardianPhone: '010-7712-3380',
    id: 'child-seoyeon',
    latestTrainingDate: '2026-05-08',
    memo: '언어 과제 참여도가 높고 숙제 훈련은 주 2회 진행 중입니다.',
    name: '이서연',
    registeredAt: '2026-04-18',
    serialNumber: 'LRU-0526-3097',
    serialValidUntil: '2026-05-22',
  },
  {
    birthDate: '2019-07-26',
    externalSerialNumber: 'EXT-0450',
    gender: '남',
    guardianName: '정도윤',
    guardianPhone: '010-9058-1174',
    id: 'child-doyun',
    latestTrainingDate: '2026-05-04',
    memo: '주의력 영역을 우선 관찰 중이며 다음 회차에서 난이도 조정 예정입니다.',
    name: '박도윤',
    registeredAt: '2026-05-01',
    serialNumber: 'LRU-0526-7741',
    serialValidUntil: '2026-05-21',
  },
];

export const emptyChildFormValues: ChildFormValues = {
  birthDate: '',
  gender: '남',
  guardianName: '',
  guardianPhone: '',
  memo: '',
  name: '',
  serialValidUntil: '',
};

export function formatProfileDate(value: string) {
  if (!value) {
    return '-';
  }

  return value.replaceAll('-', '.');
}

export function createSerialNumber(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const code = String(Math.floor(1000 + Math.random() * 9000));

  return `LRU-${month}${day}-${code}`;
}

export function getDefaultSerialValidUntil(baseDate = new Date()) {
  const date = new Date(baseDate);
  date.setDate(date.getDate() + 14);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function createRegisteredAt(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function createExternalSerialNumber(profileCount: number) {
  return `EXT-${String(profileCount + 451).padStart(4, '0')}`;
}

export function createChildFormValues(profile?: ChildProfile): ChildFormValues {
  if (!profile) {
    return {
      ...emptyChildFormValues,
      serialValidUntil: getDefaultSerialValidUntil(),
    };
  }

  return {
    birthDate: profile.birthDate,
    gender: profile.gender,
    guardianName: profile.guardianName,
    guardianPhone: profile.guardianPhone,
    memo: profile.memo,
    name: profile.name,
    serialValidUntil: profile.serialValidUntil,
  };
}
