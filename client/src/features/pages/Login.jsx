'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Button from '../../components/ui/button';
import Input from '../../components/ui/input';
import Card from '../../components/ui/card';
import { Eye, EyeOff } from 'lucide-react';
import { apiRequest } from '../../lib/api';

const workspaceByRole = {
  org_admin: '/org-admin/settings',
  employee: '/employee/dashboard',
  manager: '/manager/dashboard',
  hr_admin: '/hr/dashboard',
};

function normalizeRole(value) {
  return typeof value === 'string'
    ? value.trim().toLowerCase().replace(/[\s-]+/g, '_')
    : '';
}

function Login() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const role = normalizeRole(data?.user?.role);
      const destination = workspaceByRole[role];

      if (!destination) {
        throw new Error('This account does not have an assigned workspace.');
      }

      sessionStorage.setItem('token', data.token);
      sessionStorage.setItem('user', JSON.stringify({ ...data.user, role }));

      if (data.user.mustChangePassword) {
        router.push('/employee/change-password');
      } else {
        router.push(destination);
      }
    } catch (err) {
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-heading">
          <h1>Karyomi</h1>
          <h3>An Outstanding Way to Excellence</h3>
          <p>Human Resource Management System</p>
        </div>

        <Card className="login-card">
          <h2>Welcome back</h2>
          <p className="login-description">Sign in to access your workspace.</p>

          <form onSubmit={handleSubmit}>
            <Input
              label="Email address"
              type="email"
              name="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <div className="input-group">
              <label htmlFor="password">Password</label>

              <div style={{ position: 'relative' }}>
                <Input
                  label=""
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && <p role="alert">{error}</p>}

            <Button type="submit" className="login-button" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>
        </Card>

        <p className="login-footer">© Karyomi. All rights reserved.</p>
      </div>
    </div>
  );
}

export default Login;
