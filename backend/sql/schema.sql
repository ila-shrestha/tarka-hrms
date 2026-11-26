-- ============================================
-- TEAM TARKA HRMS
-- DAY 1 DATABASE SCHEMA
-- ============================================

-- 1. ORGANIZATIONS
CREATE TABLE IF NOT EXISTS organizations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ROLES
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(30) NOT NULL UNIQUE
);

INSERT INTO roles (name)
VALUES
    ('hr_admin'),
    ('manager'),
    ('employee')
ON CONFLICT (name) DO NOTHING;
-- 3. USERS
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER NOT NULL,
    role_id INTEGER NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_users_organization
        FOREIGN KEY (organization_id)
        REFERENCES organizations(id),

    CONSTRAINT fk_users_role
        FOREIGN KEY (role_id)
        REFERENCES roles(id),

    -- Required for checking user and employee organization matching
    CONSTRAINT unique_user_organization
        UNIQUE (id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_users_organization_id
ON users(organization_id);
-- 4. EMPLOYEES
CREATE TABLE IF NOT EXISTS employees (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER NOT NULL,
    user_id INTEGER,
    manager_id INTEGER,
    employee_code VARCHAR(30) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(30),
    department VARCHAR(100),
    job_title VARCHAR(100),
    join_date DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'on_leave', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Employee code must be unique within an organization
    CONSTRAINT unique_employee_code_per_org
        UNIQUE (organization_id, employee_code),

    -- Required for same-organization manager relationship
    CONSTRAINT unique_employee_organization
        UNIQUE (id, organization_id),

    -- User account must belong to the same organization
    CONSTRAINT fk_employee_user
        FOREIGN KEY (user_id, organization_id)
        REFERENCES users(id, organization_id),

    -- Manager must belong to the same organization
    CONSTRAINT fk_employee_manager
        FOREIGN KEY (manager_id, organization_id)
        REFERENCES employees(id, organization_id),

    -- Employee cannot be their own manager
    CONSTRAINT check_employee_not_own_manager
        CHECK (manager_id IS NULL OR manager_id <> id)
);

CREATE INDEX IF NOT EXISTS idx_employees_organization_id
ON employees(organization_id);

CREATE INDEX IF NOT EXISTS idx_employees_manager_id
ON employees(manager_id);
CREATE INDEX IF NOT EXISTS idx_employees_organization_id
ON employees(organization_id);

CREATE INDEX IF NOT EXISTS idx_employees_manager_id
ON employees(manager_id);
-- Each user can have only one employee profile
CREATE UNIQUE INDEX IF NOT EXISTS idx_employees_user_id_unique
ON employees(user_id);
