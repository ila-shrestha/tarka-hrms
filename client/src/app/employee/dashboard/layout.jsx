'use client';

import { useRouter } from 'next/navigation';
import EmployeeLayout from '../../../layouts/EmployeeLayout';
import { useEmployeeProfile } from '../../../contexts/EmployeeProfileContext';

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const { employee } = useEmployeeProfile();

  return (
    <EmployeeLayout
      employee={employee}
      activeSection="overview"
      onOpenProfile={() => router.push('/employee/profile')}
      onGoDashboard={() => router.push('/employee/dashboard')}
    >
      {children}
    </EmployeeLayout>
  );
}
