import { useEffect, useState } from 'react';

import {
  createChild,
  deleteTemporarySerial,
  getChild,
  getChildren,
  getTemporarySerial,
  issueTemporarySerial,
  updateChild,
} from '../api';

import {
  createChildFormValues,
  defaultChildName,
} from '@/entities/student';
import type {
  ChildFormValues,
  ChildProfile,
  ChildTemporarySerialValues,
} from '@/entities/student';

type ChildFormMode = 'create' | 'edit';

type UseChildManagementOptions = {
  initialChildId?: string | null;
  initialIsChildListOpen?: boolean;
  onOpenChildList?: () => void;
  onOpenDashboard?: (childId: string) => void;
};

const emptySerialFormValues: ChildTemporarySerialValues = {
  serialNumber: '',
  serialValidUntil: '',
};

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const MAX_TEMP_SERIAL_VALID_DAYS = 3;

export function useChildManagement(options: UseChildManagementOptions = {}) {
  const [isChildListOpen, setIsChildListOpen] = useState(
    options.initialIsChildListOpen ?? true,
  );
  const [childProfiles, setChildProfiles] = useState<ChildProfile[]>([]);
  const [selectedChildId, setSelectedChildId] = useState(options.initialChildId ?? '');
  const [expandedChildId, setExpandedChildId] = useState<string | null>(null);
  const [childSearchTerm, setChildSearchTerm] = useState('');
  const [isChildListLoading, setIsChildListLoading] = useState(false);
  const [childListError, setChildListError] = useState('');
  const [isChildModalOpen, setIsChildModalOpen] = useState(false);
  const [childFormMode, setChildFormMode] = useState<ChildFormMode>('create');
  const [editingChildId, setEditingChildId] = useState<string | null>(null);
  const [childFormValues, setChildFormValues] = useState<ChildFormValues>(() =>
    createChildFormValues(),
  );
  const [isSerialModalOpen, setIsSerialModalOpen] = useState(false);
  const [serialEditingChildId, setSerialEditingChildId] = useState<string | null>(null);
  const [serialFormValues, setSerialFormValues] = useState<ChildTemporarySerialValues>(
    emptySerialFormValues,
  );

  const selectedChild =
    childProfiles.find((profile) => profile.id === selectedChildId) ?? childProfiles[0];
  const selectedChildApiId = selectedChild ? Number(selectedChild.id) : null;
  const selectedChildName = selectedChild?.name ?? defaultChildName;
  const serialEditingChild = childProfiles.find((profile) => profile.id === serialEditingChildId);

  useEffect(() => {
    let isMounted = true;

    async function loadChildren() {
      setIsChildListLoading(true);
      setChildListError('');

      try {
        const response = await getChildren('', 0, 50);
        const nextProfiles = await Promise.all(
          response.content.map((child) => loadChildProfile(child)),
        );

        if (!isMounted) {
          return;
        }

        setChildProfiles(nextProfiles);
        setSelectedChildId((current) => {
          if (nextProfiles.some((profile) => profile.id === current)) {
            return current;
          }

          return nextProfiles[0]?.id ?? '';
        });
        setExpandedChildId((current) => {
          if (current && nextProfiles.some((profile) => profile.id === current)) {
            return current;
          }

          return null;
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setChildProfiles([]);
        setSelectedChildId('');
        setExpandedChildId(null);
        setChildListError(
          error instanceof Error
            ? error.message
            : '아이 목록을 불러오지 못했습니다.',
        );
      } finally {
        if (isMounted) {
          setIsChildListLoading(false);
        }
      }
    }

    void loadChildren();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (options.initialChildId !== undefined) {
      setSelectedChildId(options.initialChildId ?? '');
    }

    if (options.initialIsChildListOpen !== undefined) {
      setIsChildListOpen(options.initialIsChildListOpen);
    }
  }, [options.initialChildId, options.initialIsChildListOpen]);

  const openChildCreateModal = () => {
    setChildFormMode('create');
    setEditingChildId(null);
    setChildFormValues(createChildFormValues());
    setIsChildModalOpen(true);
  };

  const openChildEditModal = (child: ChildProfile) => {
    setChildFormMode('edit');
    setEditingChildId(child.id);
    setChildFormValues(createChildFormValues(child));
    setIsChildModalOpen(true);
  };

  const closeChildModal = () => {
    setIsChildModalOpen(false);
  };

  const updateChildFormValue = (field: keyof ChildFormValues, value: string) => {
    setChildFormValues((current) => ({
      ...current,
      [field]: field === 'guardianPhone' ? formatGuardianPhone(value) : value,
    }));
  };

  const submitChildForm = async () => {
    setChildListError('');

    if (childFormMode === 'edit' && editingChildId) {
      try {
        const updatedChild = toChildProfile(await updateChild(Number(editingChildId), childFormValues));

        setChildProfiles((current) =>
          current.map((profile) => (profile.id === editingChildId ? updatedChild : profile)),
        );
        setSelectedChildId(updatedChild.id);
        setExpandedChildId(updatedChild.id);
        setIsChildModalOpen(false);
      } catch (error) {
        setChildListError(
          error instanceof Error
            ? error.message
            : '?ê¾©ì” ç‘œ???ì„ì ™? ï§ì‚µë»½?ë“¬ë•²??',
        );
      }
      return;
    }

    try {
      const nextChild = toChildProfile(await createChild(childFormValues));

      setChildProfiles((current) => [...current, nextChild]);
      setSelectedChildId(nextChild.id);
      setExpandedChildId(nextChild.id);
      setIsChildModalOpen(false);
    } catch (error) {
      setChildListError(
        error instanceof Error
          ? error.message
          : '아이를 생성하지 못했습니다.',
      );
    }
  };

  const openSerialModal = (child: ChildProfile) => {
    setSerialEditingChildId(child.id);
    setSerialFormValues({
      serialNumber: child.serialNumber,
      serialValidUntil: child.serialValidUntil || formatDateInput(addDays(new Date(), 1)),
    });
    setIsSerialModalOpen(true);
  };

  const closeSerialModal = () => {
    setIsSerialModalOpen(false);
    setSerialEditingChildId(null);
  };

  const updateSerialFormValue = (
    field: keyof ChildTemporarySerialValues,
    value: string,
  ) => {
    setSerialFormValues((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const submitSerialForm = async () => {
    if (!serialEditingChildId) {
      return;
    }

    setChildListError('');

    try {
      const validDays = calculateValidDays(serialFormValues.serialValidUntil);
      const temporarySerial = await issueTemporarySerial(Number(serialEditingChildId), validDays);

      setChildProfiles((current) =>
        current.map((profile) =>
          profile.id === serialEditingChildId
            ? {
                ...profile,
                serialNumber: temporarySerial.tempSerialCode,
                serialValidUntil: temporarySerial.expiresAt.slice(0, 10),
              }
            : profile,
        ),
      );
      closeSerialModal();
    } catch (error) {
      setChildListError(
        error instanceof Error
          ? error.message
          : '임시 시리얼 번호를 발급하지 못했습니다.',
      );
    }
  };

  const deleteSerial = async (childId: string) => {
    setChildListError('');

    try {
      await deleteTemporarySerial(Number(childId));
      setChildProfiles((current) =>
        current.map((profile) =>
          profile.id === childId
            ? {
                ...profile,
                serialNumber: '',
                serialValidUntil: '',
              }
            : profile,
        ),
      );
    } catch (error) {
      setChildListError(
        error instanceof Error
          ? error.message
          : '임시 시리얼 번호를 폐기하지 못했습니다.',
      );
    }
  };

  const openChildDashboard = (childId: string) => {
    setSelectedChildId(childId);
    setIsChildListOpen(false);
    options.onOpenDashboard?.(childId);
  };

  const openChildList = () => {
    setIsChildListOpen(true);
    options.onOpenChildList?.();
  };

  const toggleChildDetail = (childId: string) => {
    setExpandedChildId((current) => (current === childId ? null : childId));
  };

  return {
    childListProps: {
      expandedChildId,
      formMode: childFormMode,
      formValues: childFormValues,
      isModalOpen: isChildModalOpen,
      isSerialModalOpen,
      onChangeForm: updateChildFormValue,
      onChangeSerialForm: updateSerialFormValue,
      onCloseModal: closeChildModal,
      onCloseSerialModal: closeSerialModal,
      onCreateChild: openChildCreateModal,
      onEditChild: openChildEditModal,
      onOpenDashboard: openChildDashboard,
      onOpenSerialModal: openSerialModal,
      onDeleteSerial: deleteSerial,
      onSearchChange: setChildSearchTerm,
      onSelectChild: toggleChildDetail,
      onSubmitSerial: submitSerialForm,
      onSubmitChild: submitChildForm,
      profiles: childProfiles,
      searchTerm: childSearchTerm,
      serialFormChildName: serialEditingChild?.name ?? '',
      serialFormValues,
      errorMessage: childListError,
      isLoading: isChildListLoading,
    },
    isChildListOpen,
    openChildList,
    selectedChildApiId,
    selectedChildName,
    selectedChildProfile: selectedChild ?? null,
  };
}

type ChildSummary = Awaited<ReturnType<typeof getChildren>>['content'][number];
type ChildDetail = Awaited<ReturnType<typeof getChild>>;
type TemporarySerial = NonNullable<Awaited<ReturnType<typeof getTemporarySerial>>>;

async function loadChildProfile(child: ChildSummary) {
  let profile: ChildProfile;

  try {
    profile = toChildProfile(await getChild(child.childId));
  } catch {
    profile = toChildProfile(child);
  }

  try {
    const temporarySerial = await getTemporarySerial(child.childId);

    return temporarySerial ? withTemporarySerial(profile, temporarySerial) : profile;
  } catch {
    return profile;
  }
}

function toChildProfile(child: ChildSummary | ChildDetail): ChildProfile {
  return {
    birthDate: child.birthDate ?? '',
    externalSerialNumber: 'primarySerialCode' in child ? child.primarySerialCode ?? '' : '',
    gender: child.gender === 'FEMALE' || child.gender === '여' ? '여' : '남',
    guardianName: child.guardianName ?? '',
    guardianPhone: 'guardianPhone' in child ? child.guardianPhone ?? '' : '',
    id: String(child.childId),
    latestTrainingDate: '-',
    memo: 'memo' in child ? child.memo ?? '' : '',
    name: child.name,
    registeredAt: child.createdAt?.slice(0, 10) ?? '',
    serialNumber: '',
    serialValidUntil: '',
  };
}

function withTemporarySerial(profile: ChildProfile, temporarySerial: TemporarySerial): ChildProfile {
  return {
    ...profile,
    serialNumber: temporarySerial.tempSerialCode,
    serialValidUntil: temporarySerial.expiresAt.slice(0, 10),
  };
}

function formatGuardianPhone(value: string) {
  const digits = value.replace(/\D/g, '');

  if (digits.startsWith('02')) {
    if (digits.length <= 2) {
      return digits;
    }

    if (digits.length <= 5) {
      return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    }

    if (digits.length <= 9) {
      return `${digits.slice(0, 2)}-${digits.slice(2, digits.length - 4)}-${digits.slice(-4)}`;
    }

    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
  }

  if (digits.length <= 3) {
    return digits;
  }

  if (digits.length <= 7) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }

  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
}

function calculateValidDays(selectedDate: string) {
  if (!selectedDate) {
    throw new Error('유효기간을 선택해 주세요.');
  }

  const selected = parseDateInput(selectedDate);
  const today = startOfDay(new Date());
  const validDays = Math.ceil((selected.getTime() - today.getTime()) / DAY_IN_MS);

  if (validDays < 1 || validDays > MAX_TEMP_SERIAL_VALID_DAYS) {
    throw new Error('임시 시리얼 유효기간은 오늘부터 1~3일 이내로 선택해 주세요.');
  }

  return validDays;
}

function parseDateInput(value: string) {
  const [year, month, date] = value.split('-').map(Number);

  if (!year || !month || !date) {
    throw new Error('유효기간 형식이 올바르지 않습니다.');
  }

  return new Date(year, month - 1, date);
}

function startOfDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function addDays(value: Date, days: number) {
  const nextDate = startOfDay(value);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

function formatDateInput(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const date = String(value.getDate()).padStart(2, '0');

  return `${year}-${month}-${date}`;
}
