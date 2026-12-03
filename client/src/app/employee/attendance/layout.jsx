'use client';

import { useRouter } from 'next/navigation';
import EmployeeLayout from '../../../layouts/EmployeeLayout';
import { useEmployeeProfile } from '../../../contexts/EmployeeProfileContext';

export default function AttendanceLayout({ children }) {
  const router = useRouter();
  const { employee } = useEmployeeProfile();

  return (
    <EmployeeLayout
      employee={employee}
      activeSection="attendance"
      onOpenProfile={() => router.push('/employee/profile')}
      onGoDashboard={() => router.push('/employee/dashboard')}
    >
      {children}
    </EmployeeLayout>
  );
}
