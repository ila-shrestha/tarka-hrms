'use client';

import { useEffect, useState } from 'react';

function EmployeeProfile({ employee, onSave }) {
  const [formData, setFormData] = useState({
    phone: employee?.phone || '',
    address: employee?.address || '',
  });

  // Keep editable fields in sync if employee data changes.
  useEffect(() => {
    setFormData({
      phone: employee?.phone || '',
      address: employee?.address || '',
    });
  }, [employee]);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSave(formData);
  }

  // Generate avatar initials from the logged-in employee's name.
  const initials =
    employee?.name
      ?.trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'E';

  return (
    <div className="profile-page">
      <header className="profile-heading">
        <div>
          <h1>My Profile</h1>
          <p>View and manage your employee information.</p>
        </div>

        <span className="profile-status">{employee?.status || 'Active'}</span>
      </header>

      {/* Employee Overview */}
      <section className="profile-card profile-overview">
        <div className="profile-avatar">{initials}</div>

        <div>
          <h2>{employee?.name || 'Employee'}</h2>
          <p>{employee?.designation || 'Designation not assigned'}</p>
          <span>{employee?.id || 'Employee ID unavailable'}</span>
        </div>
      </section>

      <form onSubmit={handleSubmit}>
        {/* Personal Information */}
        <section className="profile-card">
          <h3>Personal Information</h3>

          <div className="profile-grid">
            <ProfileField label="Full Name" value={employee?.name} />

            <ProfileField label="Email Address" value={employee?.email} />

            <div className="profile-field">
              <label htmlFor="phone">Phone Number</label>
              <input
                id="phone"
                name="phone"
                type="tel"
                value={formData.phone}
                onChange={handleChange}
                placeholder="Enter your phone number"
              />
            </div>

            <div className="profile-field">
              <label htmlFor="address">Address</label>
              <input
                id="address"
                name="address"
                type="text"
                value={formData.address}
                onChange={handleChange}
                placeholder="Enter your address"
              />
            </div>
          </div>
        </section>

        {/* Employment Information */}
        <section className="profile-card">
          <h3>Employment Information</h3>

          <div className="profile-grid">
            <ProfileField label="Employee ID" value={employee?.id} />

            <ProfileField label="Department" value={employee?.department} />

            <ProfileField label="Designation" value={employee?.designation} />

            <ProfileField label="Reporting Manager" value={employee?.manager} />

            <ProfileField label="Joining Date" value={employee?.joiningDate} />

            <ProfileField label="Employment Type" value={employee?.employmentType} />
          </div>
        </section>

        <button className="profile-save" type="submit">
          Save Changes
        </button>
      </form>
    </div>
  );
}

function ProfileField({ label, value }) {
  return (
    <div className="profile-field">
      <span>{label}</span>
      <p>{value || 'Not provided'}</p>
    </div>
  );
}

export default EmployeeProfile;
