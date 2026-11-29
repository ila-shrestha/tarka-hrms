'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import EmployeeLayout from '../../../layouts/EmployeeLayout';
import { apiRequest } from '../../../lib/api';

export default function DashboardLayout({ children }) {
  const router = useRouter();

  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadEmployee() {
      const token = sessionStorage.getItem('token');
      const storedUser = sessionStorage.getItem('user');

      if (!token || !storedUser) {
        router.replace('/');
        return;
      }

      try {
        const user = JSON.parse(storedUser);

        if (user.role !== 'employee') {
          router.replace('/');
          return;
        }

        if (user.mustChangePassword) {
          router.replace('/employee/change-password');
          return;
        }

        const data = await apiRequest('/employees/me');

        if (cancelled) return;

        const profile = data.employee;

        setEmployee({
          name: profile.fullName,
          id: profile.employeeCode,
          email: profile.email,
          phone: profile.phone,
          department: profile.department,
          designation: profile.jobTitle,
          manager: profile.managerName,
          joiningDate: profile.joinDate,
          status: profile.status,
          address: profile.address || '',
          employmentType: profile.employmentType || '',
        });
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Could not load employee information.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadEmployee();

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (loading) {
    return <main className="dashboard-loading">Loading employee workspace...</main>;
  }

  if (error) {
    return (
      <main className="dashboard-loading">
        <p role="alert">{error}</p>
        <button type="button" onClick={() => window.location.reload()}>
          Retry
        </button>
      </main>
    );
  }

  if (!employee) return null;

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
