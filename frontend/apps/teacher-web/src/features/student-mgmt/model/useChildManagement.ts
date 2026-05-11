import { useState } from 'react';

import {
  createChildFormValues,
  createExternalSerialNumber,
  createRegisteredAt,
  createSerialNumber,
  defaultChildName,
  getDefaultSerialValidUntil,
  initialChildProfiles,
} from '@/entities/student';
import type { ChildFormValues, ChildProfile } from '@/entities/student';

type ChildFormMode = 'create' | 'edit';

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

  const selectedChild =
    childProfiles.find((profile) => profile.id === selectedChildId) ?? childProfiles[0];
  const selectedChildIndex = Math.max(
    childProfiles.findIndex((profile) => profile.id === selectedChild.id),
    0,
  );
  const selectedChildApiId = selectedChildIndex + 1;
  const selectedChildName = selectedChild?.name ?? defaultChildName;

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
      serialNumber: createSerialNumber(),
    };

    setChildProfiles((current) => [...current, nextChild]);
    setSelectedChildId(nextChild.id);
    setExpandedChildId(nextChild.id);
    setIsChildModalOpen(false);
  };

  const refreshChildSerial = (childId: string) => {
    setChildProfiles((current) =>
      current.map((profile) =>
        profile.id === childId
          ? {
              ...profile,
              serialNumber: createSerialNumber(),
              serialValidUntil: getDefaultSerialValidUntil(),
            }
          : profile,
      ),
    );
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
      onChangeForm: updateChildFormValue,
      onCloseModal: closeChildModal,
      onCreateChild: openChildCreateModal,
      onEditChild: openChildEditModal,
      onOpenDashboard: openChildDashboard,
      onRefreshSerial: refreshChildSerial,
      onSearchChange: setChildSearchTerm,
      onSelectChild: toggleChildDetail,
      onSubmitChild: submitChildForm,
      profiles: childProfiles,
      searchTerm: childSearchTerm,
    },
    isChildListOpen,
    openChildList: () => setIsChildListOpen(true),
    selectedChildApiId,
    selectedChildName,
  };
}
