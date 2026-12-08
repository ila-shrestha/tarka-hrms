'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import EmployeeDashboard from '../../../features/pages/EmployeeDashboard';
import { apiRequest } from '../../../lib/api';

export default function DashboardPage() {
  const router = useRouter();

  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadEmployee() {
      setLoading(true);
      setError('');

      const token = sessionStorage.getItem('token');
      const storedUser = sessionStorage.getItem('user');

      if (!token || !storedUser) {
        router.replace('/');
        return;
      }

      let user;

      try {
        user = JSON.parse(storedUser);
      } catch {
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        router.replace('/');
        return;
      }

      if (user.role !== 'employee') {
        const workspace = user.role === 'hr_admin'
          ? '/hr/dashboard'
          : user.role === 'manager'
            ? '/manager/dashboard'
            : '/';
        router.replace(workspace);
        return;
      }

      if (user.mustChangePassword) {
        router.replace('/employee/change-password');
        return;
      }

      try {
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
        });
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Could not load your employee profile.');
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
  }, [router, retryCount]);

  if (loading) {
    return <main className="dashboard-loading">Loading your dashboard...</main>;
  }

  if (error) {
    return (
      <main className="dashboard-loading">
        <p role="alert">{error}</p>
        <button type="button" onClick={() => setRetryCount((count) => count + 1)}>
          Retry
        </button>
      </main>
    );
  }

  if (!employee) return null;

  return <EmployeeDashboard employee={employee} />;
}
