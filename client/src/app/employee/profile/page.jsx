'use client';

import { useRouter } from 'next/navigation';
import EmployeeProfile from '../../../features/pages/EmployeeProfile';
import { useEmployeeProfile } from '../../../contexts/EmployeeProfileContext';

export default function ProfilePage() {
  const router = useRouter();
  const { employee, setEmployee } = useEmployeeProfile();

  function handleSave(updatedProfile) {
    setEmployee((current) => ({
      ...current,
      ...updatedProfile,
    }));

    alert('Profile updated on this page only. Backend profile editing is not connected yet.');
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => router.push('/employee/dashboard')}
        style={{ margin: '20px 28px', cursor: 'pointer' }}
      >
        ← Back to Dashboard
      </button>

      <EmployeeProfile employee={employee} onSave={handleSave} />
    </div>
  );
}
