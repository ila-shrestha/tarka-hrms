-- =====================================================================
-- HRMS schema v1 (Day 1): organizations, roles, users, employees
-- Safe to re-run: uses IF NOT EXISTS and ON CONFLICT.
-- Run order matters: a table must exist before another points to it.
-- =====================================================================

-- 1. organizations: one row per company using the system
CREATE TABLE IF NOT EXISTS organizations (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. roles: system-wide, three fixed roles
CREATE TABLE IF NOT EXISTS roles (
    id    SERIAL PRIMARY KEY,
    name  VARCHAR(30) NOT NULL UNIQUE
);

INSERT INTO roles (name)
VALUES ('hr_admin'), ('manager'), ('employee')
ON CONFLICT (name) DO NOTHING;

-- 3. users: login accounts
CREATE TABLE IF NOT EXISTS users (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER      NOT NULL REFERENCES organizations(id),
    role_id          INTEGER      NOT NULL REFERENCES roles(id),
    email            VARCHAR(150) NOT NULL UNIQUE,
    password_hash    TEXT         NOT NULL,
    is_active        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    -- lets employees prove "same organization as this user"
    UNIQUE (id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_users_organization ON users (organization_id);

-- 4. employees: HR records
CREATE TABLE IF NOT EXISTS employees (
    id               SERIAL PRIMARY KEY,
    organization_id  INTEGER      NOT NULL REFERENCES organizations(id),
    user_id          INTEGER      UNIQUE,
    manager_id       INTEGER,
    employee_code    VARCHAR(30)  NOT NULL,
    full_name        VARCHAR(100) NOT NULL,
    phone            VARCHAR(30),
    department       VARCHAR(100),
    job_title        VARCHAR(100),
    join_date        DATE,
    status           VARCHAR(20)  NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'on_leave', 'inactive')),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- employee code is unique inside one organization, not globally
    UNIQUE (organization_id, employee_code),
    -- lets other employees point here as "manager" within the same org
    UNIQUE (id, organization_id),
    -- the linked user must belong to the SAME organization
    FOREIGN KEY (user_id, organization_id)
        REFERENCES users (id, organization_id),
    -- the manager must be an employee of the SAME organization
    FOREIGN KEY (manager_id, organization_id)
        REFERENCES employees (id, organization_id),
    -- nobody can be their own manager
    CHECK (manager_id IS NULL OR manager_id <> id)
);

CREATE INDEX IF NOT EXISTS idx_employees_organization ON employees (organization_id);
CREATE INDEX IF NOT EXISTS idx_employees_manager ON employees (manager_id);
