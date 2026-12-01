'use client';

import { usePathname } from 'next/navigation';
import { EmployeeProfileProvider } from '../../contexts/EmployeeProfileContext';

export default function EmployeeRootLayout({ children }) {
  const pathname = usePathname();

  // Allow employees to change their temporary password
  // without waiting for the employee profile to load.
  if (pathname === '/employee/change-password') {
    return children;
  }

  return <EmployeeProfileProvider>{children}</EmployeeProfileProvider>;
}
