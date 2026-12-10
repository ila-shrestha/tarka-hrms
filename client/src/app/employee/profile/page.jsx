'use client';

import EmployeeProfile from '../../../features/pages/EmployeeProfile';
import { useEmployeeProfile } from '../../../contexts/EmployeeProfileContext';

export default function ProfilePage() {
  const { employee, setEmployee } = useEmployeeProfile();

  function handleSave(updatedProfile) {
    setEmployee((current) => ({
      ...current,
      ...updatedProfile,
    }));

  }

  return <EmployeeProfile employee={employee} onSave={handleSave} />;
}
