'use client';

import { useState } from 'react';
import { BriefcaseBusiness, Building2, CalendarDays, Mail, Phone, UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TextInput } from '@/components/ui/text-input';

function formatJoinDate(value) {
  if (!value) return 'Not provided';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? 'Not provided' : new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', year: 'numeric' }).format(date);
}

function ProfileItem({ icon: Icon, label, value }) {
  return (
    <div className="profile-detail-item">
      <span className="profile-detail-icon"><Icon size={16} aria-hidden="true" /></span>
      <div><span>{label}</span><strong>{value || 'Not provided'}</strong></div>
    </div>
  );
}

export default function EmployeeProfile({ employee, onSave }) {
  const [phone, setPhone] = useState(employee?.phone || '');
  const [saved, setSaved] = useState(false);
  const initials = employee?.name?.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase() || '—';

  function handleSubmit(event) {
    event.preventDefault();
    onSave({ phone });
    setSaved(true);
  }

  return (
    <div className="employee-profile-page">
      <header className="employee-profile-heading">
        <div><p>PERSONAL WORKSPACE</p><h1>My Profile</h1><span>Keep your contact details and work information in one place.</span></div>
        {employee?.status && <Badge variant={employee.status === 'active' ? 'active' : 'subtle'}>{employee.status.replace('_', ' ')}</Badge>}
      </header>

      <Card className="profile-identity-card">
        <CardContent className="profile-identity-content">
          <div className="profile-identity-avatar" aria-label={`Profile initials ${initials}`}>{initials}</div>
          <div className="profile-identity-copy"><span>EMPLOYEE PROFILE</span><h2>{employee?.name || 'Name unavailable'}</h2><p>{employee?.designation || 'Job title not provided'}{employee?.department ? ` · ${employee.department}` : ''}</p><small>{employee?.id ? `Employee ID ${employee.id}` : 'Employee ID not provided'}</small></div>
          <span className="profile-identity-mark"><UserRound size={19} aria-hidden="true"/>Profile</span>
        </CardContent>
      </Card>

      <div className="profile-content-grid">
        <Card className="profile-information-card">
          <CardHeader className="profile-card-heading"><div><CardTitle>Personal information</CardTitle><CardDescription>Contact details associated with your account.</CardDescription></div></CardHeader>
          <CardContent className="profile-details-grid">
            <ProfileItem icon={Mail} label="Work email" value={employee?.email} />
            <div className="profile-detail-item profile-phone-field"><span className="profile-detail-icon"><Phone size={16} aria-hidden="true"/></span><div><label htmlFor="profile-phone">Phone number</label><TextInput id="profile-phone" type="tel" autoComplete="tel" value={phone} onChange={(event) => { setPhone(event.target.value); setSaved(false); }} placeholder="Add a phone number" /></div></div>
          </CardContent>
        </Card>

        <Card className="profile-information-card">
          <CardHeader className="profile-card-heading"><div><CardTitle>Work information</CardTitle><CardDescription>Details from your employee record.</CardDescription></div></CardHeader>
          <CardContent className="profile-details-grid">
            <ProfileItem icon={Building2} label="Department" value={employee?.department} />
            <ProfileItem icon={BriefcaseBusiness} label="Job title" value={employee?.designation} />
            <ProfileItem icon={UserRound} label="Reporting manager" value={employee?.manager} />
            <ProfileItem icon={CalendarDays} label="Start date" value={formatJoinDate(employee?.joiningDate)} />
          </CardContent>
        </Card>
      </div>

      <form className="profile-save-row" onSubmit={handleSubmit}>
        <p>Other employment details are maintained in your HRMS record.</p>
        <div>{saved && <span className="profile-save-note" role="status">Saved for this session only.</span>}<Button type="submit" variant="start">Save contact details</Button></div>
      </form>
    </div>
  );
}
