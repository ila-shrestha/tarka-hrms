"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api";

const blank = { fullName: "", email: "", employeeCode: "", password: "", department: "", jobTitle: "" };

type EmployeeCreateFormProps = {
  onCreated: () => void;
  onMessage: (message: string, isError?: boolean) => void;
  onCancel?: () => void;
};

export default function EmployeeCreateForm({ onCreated, onMessage, onCancel }: EmployeeCreateFormProps) {
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function createEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiRequest("/employees", { method: "POST", body: JSON.stringify(form) });
      setForm(blank);
      onCreated();
      onMessage("Employee created. Their first sign-in will prompt a password update.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Employee could not be created.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={createEmployee} className="hr-employee-form">
      {[
        { label: "Full name", key: "fullName", type: "text" },
        { label: "Work email", key: "email", type: "email" },
        { label: "Employee ID", key: "employeeCode", type: "text" },
        { label: "Temporary password", key: "password", type: "password" },
        { label: "Department", key: "department", type: "text" },
        { label: "Job title", key: "jobTitle", type: "text" },
      ].map(({ label, key, type }) => (
        <label key={key}>
          {label}
          <input
            required={!(["department", "jobTitle"].includes(key))}
            type={type}
            minLength={key === "password" ? 8 : undefined}
            value={form[key as keyof typeof form]}
            autoComplete={key === "password" ? "new-password" : undefined}
            onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
          />
        </label>
      ))}
      {error && <p className="hr-form-error" role="alert">{error}</p>}
      <div className="hr-dialog-actions">
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create employee"}</Button>
      </div>
    </form>
  );
}
