import type { ChildFormValues, ChildProfile } from '../types';

export const emptyChildFormValues: ChildFormValues = {
  birthDate: '',
  gender: '남',
  guardianName: '',
  guardianPhone: '',
  memo: '',
  name: '',
};

export function formatProfileDate(value: string) {
  if (!value) {
    return '-';
  }

  return value.replaceAll('-', '.');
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
    return emptyChildFormValues;
  }

  return {
    birthDate: profile.birthDate,
    gender: profile.gender,
    guardianName: profile.guardianName,
    guardianPhone: profile.guardianPhone,
    memo: profile.memo,
    name: profile.name,
  };
}
