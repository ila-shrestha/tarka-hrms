'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Button from '../../../components/ui/button';
import Input from '../../../components/ui/input';
import Card from '../../../components/ui/card';
import { apiRequest } from '../../../lib/api';
import { Eye, EyeOff } from 'lucide-react';

export default function ChangePasswordPage() {
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const result = await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      if (result.mustChangePassword === false) {
        const user = JSON.parse(sessionStorage.getItem('user') || '{}');

        sessionStorage.setItem('user', JSON.stringify({ ...user, mustChangePassword: false }));

        const workspaceByRole = {
          employee: '/employee/dashboard',
          hr_admin: '/hr/dashboard',
          manager: '/manager/dashboard',
        };
        router.push(workspaceByRole[user.role] || '/');
      }
    } catch (err) {
      setError(err.message || 'Unable to change password.');
    } finally {
      setLoading(false);
    }
  }
  const eyeButtonStyle = {
    position: 'absolute',
    right: '12px',
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-heading">
          <h1>Synergy</h1>
          <h3>Secure Your Account</h3>
          <p>Please change your temporary password to continue.</p>
        </div>

        <Card className="login-card">
          <h2>Change Password</h2>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label htmlFor="currentPassword">Current password</label>
              <div style={{ position: 'relative' }}>
                <Input
                  label=""
                  name="currentPassword"
                  type={showCurrentPassword ? 'text' : 'password'}
                  placeholder="Enter temporary password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  aria-label="Toggle current password visibility"
                  style={eyeButtonStyle}
                >
                  {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="newPassword">New password</label>
              <div style={{ position: 'relative' }}>
                <Input
                  label=""
                  name="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  aria-label="Toggle new password visibility"
                  style={eyeButtonStyle}
                >
                  {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="confirmPassword">Confirm new password</label>
              <div style={{ position: 'relative' }}>
                <Input
                  label=""
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label="Toggle confirm password visibility"
                  style={eyeButtonStyle}
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && <p role="alert">{error}</p>}

            <Button type="submit" className="login-button" disabled={loading}>
              {loading ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
