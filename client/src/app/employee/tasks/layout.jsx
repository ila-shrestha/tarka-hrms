'use client';

import { useRouter } from 'next/navigation';
import EmployeeLayout from '../../../layouts/EmployeeLayout';
import { useEmployeeProfile } from '../../../contexts/EmployeeProfileContext';

export default function EmployeeTasksLayout({ children }) {
  const router = useRouter();
  const { employee } = useEmployeeProfile();
  return (
    <EmployeeLayout
      employee={employee}
      activeSection="tasks"
      onOpenProfile={() => router.push('/employee/profile')}
      onGoDashboard={() => router.push('/employee/dashboard')}
    >
      {children}
    </EmployeeLayout>
  );
}
