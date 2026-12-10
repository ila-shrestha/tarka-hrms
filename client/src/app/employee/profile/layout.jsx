'use client';

import { useRouter } from 'next/navigation';
import EmployeeLayout from '../../../layouts/EmployeeLayout';
import { useEmployeeProfile } from '../../../contexts/EmployeeProfileContext';

export default function EmployeeProfileLayout({ children }) {
  const router = useRouter();
  const { employee } = useEmployeeProfile();
  const dashboardPath = employee.role === 'hr_admin'
    ? '/hr/dashboard'
    : employee.role === 'manager'
      ? '/manager/dashboard'
      : '/employee/dashboard';

  return (
    <EmployeeLayout
      employee={employee}
      activeSection="profile"
      isProfilePage
      onOpenProfile={() => router.push('/employee/profile')}
      onGoDashboard={() => router.push(dashboardPath)}
    >
      {children}
    </EmployeeLayout>
  );
}
