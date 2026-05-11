import { useState } from 'react';

import {
  createChildFormValues,
  createExternalSerialNumber,
  createRegisteredAt,
  defaultChildName,
  initialChildProfiles,
} from '@/entities/student';
import type {
  ChildFormValues,
  ChildProfile,
  ChildTemporarySerialValues,
} from '@/entities/student';

type ChildFormMode = 'create' | 'edit';

const emptySerialFormValues: ChildTemporarySerialValues = {
  serialNumber: '',
  serialValidUntil: '',
};

export function useChildManagement() {
  const [isChildListOpen, setIsChildListOpen] = useState(true);
  const [childProfiles, setChildProfiles] = useState<ChildProfile[]>(initialChildProfiles);
  const [selectedChildId, setSelectedChildId] = useState(initialChildProfiles[0].id);
  const [expandedChildId, setExpandedChildId] = useState<string | null>(null);
  const [childSearchTerm, setChildSearchTerm] = useState('');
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
    childProfiles.findIndex((profile) => profile.id === selectedChild.id),
    0,
  );
  const selectedChildApiId = selectedChildIndex + 1;
  const selectedChildName = selectedChild?.name ?? defaultChildName;
  const serialEditingChild = childProfiles.find((profile) => profile.id === serialEditingChildId);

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
      [field]: value,
    }));
  };

  const submitChildForm = () => {
    if (childFormMode === 'edit' && editingChildId) {
      setChildProfiles((current) =>
        current.map((profile) =>
          profile.id === editingChildId
            ? {
                ...profile,
                ...childFormValues,
              }
            : profile,
        ),
      );
      setIsChildModalOpen(false);
      return;
    }

    const nextChild: ChildProfile = {
      ...childFormValues,
      externalSerialNumber: createExternalSerialNumber(childProfiles.length),
      id: `child-${Date.now()}`,
      latestTrainingDate: '-',
      registeredAt: createRegisteredAt(),
      serialNumber: '',
      serialValidUntil: '',
    };

    setChildProfiles((current) => [...current, nextChild]);
    setSelectedChildId(nextChild.id);
    setExpandedChildId(nextChild.id);
    setIsChildModalOpen(false);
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
    },
    isChildListOpen,
    openChildList: () => setIsChildListOpen(true),
    selectedChildApiId,
    selectedChildName,
  };
}
