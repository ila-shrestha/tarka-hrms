'use client';

import { useRouter } from 'next/navigation';
import EmployeeLayout from '../../../layouts/EmployeeLayout';
import { useEmployeeProfile } from '../../../contexts/EmployeeProfileContext';

export default function LeaveStudioLayout({ children }) {
  const router = useRouter();
  const { employee } = useEmployeeProfile();

  return (
    <EmployeeLayout
      employee={employee}
      activeSection="leave"
      onOpenProfile={() => router.push('/employee/profile')}
      onGoDashboard={() => router.push('/employee/dashboard')}
    >
      {children}
    </EmployeeLayout>
  );
}
