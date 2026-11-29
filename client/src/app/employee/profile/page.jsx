'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import EmployeeProfile from '../../../features/pages/EmployeeProfile';
import { apiRequest } from '../../../lib/api';

export default function ProfilePage() {
  const router = useRouter();

  const [currentEmployee, setCurrentEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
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
        router.replace('/');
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

        setCurrentEmployee({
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

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [router, retryCount]);

  // Keep the existing EmployeeProfile component interface.
  // This updates the current page only; it does not save to PostgreSQL.
  function handleSave(updatedProfile) {
    setCurrentEmployee((current) => ({
      ...current,
      ...updatedProfile,
    }));

    alert('Profile updated on this page only. Backend profile editing is not connected yet.');
  }

  if (loading) {
    return <main className="dashboard-loading">Loading your profile...</main>;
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

  if (!currentEmployee) return null;

  return (
    <div>
      <button
        type="button"
        onClick={() => router.push('/employee/dashboard')}
        style={{ margin: '20px 28px', cursor: 'pointer' }}
      >
        ← Back to Dashboard
      </button>

      <EmployeeProfile employee={currentEmployee} onSave={handleSave} />
    </div>
  );
}
