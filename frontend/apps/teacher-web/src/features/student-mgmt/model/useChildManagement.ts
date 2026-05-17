import { useEffect, useState } from 'react';

import {
  activateChild,
  ChildApiError,
  createChild,
  deactivateChild,
  deleteTemporarySerial,
  getChild,
  getChildren,
  getTemporarySerial,
  issueTemporarySerial,
  updateChild,
} from '../api';

import { createChildFormValues } from '@/entities/student';
import type {
  ChildFormValues,
  ChildProfile,
  ChildStatus,
  ChildTemporarySerialValues,
} from '@/entities/student';

type ChildFormMode = 'create' | 'edit';
type ChildFormErrors = Partial<Record<keyof ChildFormValues, string>>;
type ChildStatusFilter = ChildStatus | 'ALL';
type ChildManagementToast = {
  description: string;
  id: number;
  tone: 'error' | 'info' | 'success';
  title: string;
};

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
const guardianPhoneErrorMessage =
  '보호자 연락처는 010-0000-0000 형식으로 입력해 주세요.';
const childNameCollator = new Intl.Collator('ko-KR', {
  numeric: true,
  sensitivity: 'base',
});

const childStatusQueryByFilter: Record<ChildStatusFilter, string> = {
  ACTIVE: 'active',
  ALL: 'all',
  INACTIVE: 'inactive',
};

const childProfileCache = new Map<string, ChildProfile>();
let cachedSelectedChildId = '';

function sortChildProfilesByName(profiles: ChildProfile[]) {
  return [...profiles].sort((left, right) => {
    const nameOrder = childNameCollator.compare(left.name, right.name);

    if (nameOrder !== 0) {
      return nameOrder;
    }

    const guardianOrder = childNameCollator.compare(left.guardianName, right.guardianName);

    if (guardianOrder !== 0) {
      return guardianOrder;
    }

    return childNameCollator.compare(left.id, right.id);
  });
}

function matchesChildStatusFilter(profile: ChildProfile, filter: ChildStatusFilter) {
  return filter === 'ALL' || profile.status === filter;
}

function getCachedChildProfiles(filter: ChildStatusFilter = 'ALL') {
  return sortChildProfilesByName(
    Array.from(childProfileCache.values()).filter((profile) =>
      matchesChildStatusFilter(profile, filter),
    ),
  );
}

function cacheChildProfiles(profiles: ChildProfile[]) {
  profiles.forEach((profile) => {
    childProfileCache.set(profile.id, profile);
  });
}

function replaceCachedChildProfilesForFilter(
  filter: ChildStatusFilter,
  profiles: ChildProfile[],
) {
  Array.from(childProfileCache.entries()).forEach(([id, profile]) => {
    if (matchesChildStatusFilter(profile, filter)) {
      childProfileCache.delete(id);
    }
  });
  cacheChildProfiles(profiles);
}

function getInitialSelectedChildId(initialChildId?: string | null) {
  if (initialChildId !== undefined) {
    return initialChildId ?? '';
  }

  return cachedSelectedChildId;
}

function validateChildForm(values: ChildFormValues): ChildFormErrors {
  const errors: ChildFormErrors = {};

  if (!isValidGuardianPhone(values.guardianPhone)) {
    errors.guardianPhone = guardianPhoneErrorMessage;
  }

  return errors;
}

function isValidGuardianPhone(value: string) {
  const digits = value.replace(/\D/g, '');

  return /^01[016789]\d{7,8}$/.test(digits);
}

function getChildFormErrorsFromApiError(error: unknown): ChildFormErrors {
  if (error instanceof ChildApiError && error.status === 400) {
    return {
      guardianPhone: guardianPhoneErrorMessage,
    };
  }

  return {};
}

function getDeactivateChildErrorMessage(error: unknown) {
  if (
    error instanceof ChildApiError &&
    error.code === 'CHILD_HAS_ACTIVE_TRAINING_SESSION'
  ) {
    return '훈련 중인 세션이 있어 아동을 비활성화하기 어렵습니다.';
  }

  return error instanceof Error ? error.message : '아동을 비활성화하지 못했습니다.';
}

export function useChildManagement(options: UseChildManagementOptions = {}) {
  const [isChildListOpen, setIsChildListOpen] = useState(
    options.initialIsChildListOpen ?? true,
  );
  const [childProfiles, setChildProfiles] = useState<ChildProfile[]>(
    getCachedChildProfiles,
  );
  const [selectedChildId, setSelectedChildId] = useState(() =>
    getInitialSelectedChildId(options.initialChildId),
  );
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
  const [childFormErrors, setChildFormErrors] = useState<ChildFormErrors>({});
  const [isSerialModalOpen, setIsSerialModalOpen] = useState(false);
  const [serialEditingChildId, setSerialEditingChildId] = useState<string | null>(null);
  const [serialFormValues, setSerialFormValues] = useState<ChildTemporarySerialValues>(
    emptySerialFormValues,
  );
  const [childStatusFilter, setChildStatusFilter] = useState<ChildStatusFilter>('ALL');
  const [toast, setToast] = useState<ChildManagementToast | null>(null);

  const selectedChild =
    childProfiles.find((profile) => profile.id === selectedChildId) ?? childProfiles[0];
  const selectedChildApiId = selectedChild ? Number(selectedChild.id) : null;
  const selectedChildName = selectedChild?.name ?? '';
  const serialEditingChild = childProfiles.find((profile) => profile.id === serialEditingChildId);

  const showToast = (nextToast: Omit<ChildManagementToast, 'id'>) => {
    setToast({
      ...nextToast,
      id: Date.now(),
    });
  };

  const dismissToast = () => {
    setToast(null);
  };

  useEffect(() => {
    let isMounted = true;

    async function loadChildren() {
      setIsChildListLoading(true);
      setChildListError('');
      setChildProfiles(getCachedChildProfiles(childStatusFilter));

      try {
        const response = await getChildren(
          '',
          0,
          50,
          childStatusQueryByFilter[childStatusFilter],
        );
        const nextProfiles = await Promise.all(
          response.content.map((child) => loadChildProfile(child)),
        );

        if (!isMounted) {
          return;
        }

        const sortedProfiles = sortChildProfilesByName(nextProfiles);

        replaceCachedChildProfilesForFilter(childStatusFilter, sortedProfiles);
        setChildProfiles(sortedProfiles);
        setSelectedChildId((current) => {
          if (sortedProfiles.some((profile) => profile.id === current)) {
            cachedSelectedChildId = current;
            return current;
          }

          const nextSelectedChildId = sortedProfiles[0]?.id ?? '';

          cachedSelectedChildId = nextSelectedChildId;

          return nextSelectedChildId;
        });
        setExpandedChildId((current) => {
          if (current && sortedProfiles.some((profile) => profile.id === current)) {
            return current;
          }

          return null;
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        const cachedProfiles = getCachedChildProfiles(childStatusFilter);

        setChildProfiles(cachedProfiles);
        setSelectedChildId((current) => {
          if (cachedProfiles.some((profile) => profile.id === current)) {
            return current;
          }

          return cachedProfiles[0]?.id ?? '';
        });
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
  }, [childStatusFilter]);

  useEffect(() => {
    if (options.initialChildId !== undefined) {
      const nextSelectedChildId = options.initialChildId ?? '';

      cachedSelectedChildId = nextSelectedChildId;
      setSelectedChildId(nextSelectedChildId);
    }

    if (options.initialIsChildListOpen !== undefined) {
      setIsChildListOpen(options.initialIsChildListOpen);
    }
  }, [options.initialChildId, options.initialIsChildListOpen]);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setToast(null);
    }, 4200);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [toast]);

  const openChildCreateModal = () => {
    setChildFormMode('create');
    setEditingChildId(null);
    setChildFormValues(createChildFormValues());
    setChildFormErrors({});
    setIsChildModalOpen(true);
  };

  const openChildEditModal = (child: ChildProfile) => {
    setChildFormMode('edit');
    setEditingChildId(child.id);
    setChildFormValues(createChildFormValues(child));
    setChildFormErrors({});
    setIsChildModalOpen(true);
  };

  const closeChildModal = () => {
    setIsChildModalOpen(false);
    setChildFormErrors({});
  };

  const updateChildFormValue = (field: keyof ChildFormValues, value: string) => {
    setChildFormValues((current) => ({
      ...current,
      [field]: field === 'guardianPhone' ? formatGuardianPhone(value) : value,
    }));
    setChildFormErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const next = { ...current };
      delete next[field];

      return next;
    });
  };

  const submitChildForm = async () => {
    setChildListError('');
    const validationErrors = validateChildForm(childFormValues);

    if (Object.keys(validationErrors).length > 0) {
      setChildFormErrors(validationErrors);
      return;
    }

    setChildFormErrors({});

    if (childFormMode === 'edit' && editingChildId) {
      try {
        const updatedChild = toChildProfile(await updateChild(Number(editingChildId), childFormValues));

        setChildProfiles((current) =>
          sortChildProfilesByName(
            current.map((profile) => (profile.id === editingChildId ? updatedChild : profile)),
          ),
        );
        setSelectedChildId(updatedChild.id);
        setExpandedChildId(updatedChild.id);
        setIsChildModalOpen(false);
        setChildFormErrors({});
      } catch (error) {
        const apiFormErrors = getChildFormErrorsFromApiError(error);
        setChildFormErrors(apiFormErrors);
        setChildListError(
          Object.keys(apiFormErrors).length > 0
            ? guardianPhoneErrorMessage
            : error instanceof Error
            ? error.message
            : '?ê¾©ì” ç‘œ???ì„ì ™? ï§ì‚µë»½?ë“¬ë•²??',
        );
      }
      return;
    }

    try {
      const nextChild = toChildProfile(await createChild(childFormValues));

      setChildProfiles((current) => sortChildProfilesByName([...current, nextChild]));
      setSelectedChildId(nextChild.id);
      setExpandedChildId(nextChild.id);
      setIsChildModalOpen(false);
      setChildFormErrors({});
    } catch (error) {
      const apiFormErrors = getChildFormErrorsFromApiError(error);
      setChildFormErrors(apiFormErrors);
      setChildListError(
        Object.keys(apiFormErrors).length > 0
          ? guardianPhoneErrorMessage
          : error instanceof Error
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

  const requestDeleteSerial = (childId: string) => {
    const targetChild = childProfiles.find((profile) => profile.id === childId);

    if (!targetChild?.serialNumber) {
      return;
    }

    if (!window.confirm('정말 삭제하시겠습니까?')) {
      return;
    }

    void deleteSerial(childId);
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
      showToast({
        description: '임시 시리얼 번호가 폐기되었습니다.',
        title: '임시 시리얼이 폐기되었습니다',
        tone: 'success',
      });
    } catch (error) {
      showToast({
        description:
          error instanceof Error
            ? error.message
            : '임시 시리얼 번호를 폐기하지 못했습니다.',
        title: '임시 시리얼 폐기에 실패했습니다',
        tone: 'error',
      });
      setChildListError(
        error instanceof Error
          ? error.message
          : '임시 시리얼 번호를 폐기하지 못했습니다.',
      );
    }
  };

  const requestDeactivateChild = async (childId: string) => {
    const targetChild = childProfiles.find((profile) => profile.id === childId);

    if (!targetChild) {
      return;
    }

    try {
      await deactivateChild(Number(childId));
      const deactivatedProfile = {
        ...targetChild,
        serialNumber: '',
        serialValidUntil: '',
        status: 'INACTIVE' as const,
      };

      setChildProfiles((current) =>
        sortChildProfilesByName(
          childStatusFilter === 'ACTIVE'
            ? current.filter((profile) => profile.id !== childId)
            : current.map((profile) => (profile.id === childId ? deactivatedProfile : profile)),
        ),
      );
      setSerialEditingChildId((current) => (current === childId ? null : current));
      setChildListError('');
      showToast({
        description: `${targetChild.name} 아동이 비활성화되었습니다.`,
        title: '아동이 비활성화되었습니다',
        tone: 'success',
      });
    } catch (error) {
      const deactivateErrorMessage = getDeactivateChildErrorMessage(error);

      showToast({
        description: deactivateErrorMessage,
        title: '아동 비활성화에 실패했습니다',
        tone: 'error',
      });
    }
  };

  const requestActivateChild = async (childId: string) => {
    const targetChild = childProfiles.find((profile) => profile.id === childId);

    if (!targetChild) {
      return;
    }

    try {
      const activatedChild = toChildProfile(await activateChild(Number(childId)));

      setChildProfiles((current) =>
        sortChildProfilesByName(
          childStatusFilter === 'INACTIVE'
            ? current.filter((profile) => profile.id !== childId)
            : current.map((profile) =>
                profile.id === childId
                  ? {
                      ...activatedChild,
                      serialNumber: profile.serialNumber,
                      serialValidUntil: profile.serialValidUntil,
                    }
                  : profile,
              ),
        ),
      );
      setChildListError('');
      showToast({
        description: `${targetChild.name} 아동이 활성화되었습니다.`,
        title: '아동이 활성화되었습니다',
        tone: 'success',
      });
    } catch (error) {
      showToast({
        description:
          error instanceof Error ? error.message : '아동을 활성화하지 못했습니다.',
        title: '아동 활성화에 실패했습니다',
        tone: 'error',
      });
    }
  };

  const openChildDashboard = (childId: string) => {
    cachedSelectedChildId = childId;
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
      onDeleteChild: requestDeactivateChild,
      onActivateChild: requestActivateChild,
      onStatusFilterChange: setChildStatusFilter,
      onEditChild: openChildEditModal,
      onOpenDashboard: openChildDashboard,
      onOpenSerialModal: openSerialModal,
      onDeleteSerial: requestDeleteSerial,
      onSearchChange: setChildSearchTerm,
      onSelectChild: toggleChildDetail,
      onSubmitSerial: submitSerialForm,
      onSubmitChild: submitChildForm,
      profiles: childProfiles,
      searchTerm: childSearchTerm,
      statusFilter: childStatusFilter,
      serialFormChildName: serialEditingChild?.name ?? '',
      serialFormValues,
      toast,
      onDismissToast: dismissToast,
      errorMessage: childListError,
      formErrors: childFormErrors,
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

  if (profile.status === 'INACTIVE') {
    return profile;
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
    status: String(child.status).toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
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
