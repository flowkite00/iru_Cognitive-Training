export type ChildGender = '남' | '여';

export type ChildProfile = {
  birthDate: string;
  externalSerialNumber: string;
  gender: ChildGender;
  guardianName: string;
  guardianPhone: string;
  id: string;
  latestTrainingDate: string;
  memo: string;
  name: string;
  registeredAt: string;
  serialNumber: string;
  serialValidUntil: string;
};

export type ChildFormValues = Pick<
  ChildProfile,
  'birthDate' | 'gender' | 'guardianName' | 'guardianPhone' | 'memo' | 'name'
>;

export type ChildTemporarySerialValues = Pick<ChildProfile, 'serialNumber' | 'serialValidUntil'>;
