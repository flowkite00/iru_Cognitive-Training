import { useEffect, useState } from 'react';

import {
  createChildFormValues,
  defaultChildName,
} from '@/entities/student';
import type {
  ChildFormValues,
  ChildProfile,
  ChildTemporarySerialValues,
} from '@/entities/student';
import { createChild, getChild, getChildren, updateChild } from '../api';

type ChildFormMode = 'create' | 'edit';

const emptySerialFormValues: ChildTemporarySerialValues = {
  serialNumber: '',
  serialValidUntil: '',
};

export function useChildManagement() {
  const [isChildListOpen, setIsChildListOpen] = useState(true);
  const [childProfiles, setChildProfiles] = useState<ChildProfile[]>([]);
  const [selectedChildId, setSelectedChildId] = useState('');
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
  const selectedChildIndex = Math.max(
    childProfiles.findIndex((profile) => profile.id === selectedChild?.id),
    0,
  );
  const selectedChildApiId = Number(selectedChild?.id ?? selectedChildIndex + 1);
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
          response.content.map(async (child) => {
            try {
              return toChildProfile(await getChild(child.childId));
            } catch {
              return toChildProfile(child);
            }
          }),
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
      serialValidUntil: child.serialValidUntil,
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

  const submitSerialForm = () => {
    if (!serialEditingChildId) {
      return;
    }

    setChildProfiles((current) =>
      current.map((profile) =>
        profile.id === serialEditingChildId
          ? {
              ...profile,
              serialNumber: serialFormValues.serialNumber.trim(),
              serialValidUntil: serialFormValues.serialValidUntil.trim(),
            }
          : profile,
      ),
    );
    closeSerialModal();
  };

  const openChildDashboard = (childId: string) => {
    setSelectedChildId(childId);
    setIsChildListOpen(false);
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
    openChildList: () => setIsChildListOpen(true),
    selectedChildApiId,
    selectedChildName,
  };
}

type ChildSummary = Awaited<ReturnType<typeof getChildren>>['content'][number];
type ChildDetail = Awaited<ReturnType<typeof getChild>>;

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
