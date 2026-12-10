
"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type Dispatch,
    type ReactNode,
    type SetStateAction,
} from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "../lib/api";

export interface EmployeeProfileData {
    role: "employee" | "hr_admin" | "manager";
    name: string;
    id: string;
    email: string;
    phone: string;
    address: string;
    department: string;
    designation: string;
    manager: string;
    joiningDate: string;
    employmentType: string;
    status: string;
}

interface EmployeeProfileContextValue {
    employee: EmployeeProfileData;
    setEmployee: Dispatch<SetStateAction<EmployeeProfileData>>;
}

const EmployeeProfileContext =
    createContext<EmployeeProfileContextValue | null>(null);

interface EmployeeProfileProviderProps {
    children: ReactNode;
}

export function EmployeeProfileProvider({
    children,
}: EmployeeProfileProviderProps) {
    const router = useRouter();

    const [employee, setEmployee] = useState<EmployeeProfileData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryCount, setRetryCount] = useState(0);

    const loadEmployee = useCallback(async () => {
        setLoading(true);
        setError("");

        const token = sessionStorage.getItem("token");
        const storedUser = sessionStorage.getItem("user");

        if (!token || !storedUser) {
            router.replace("/");
            return;
        }

        try {
            const user = JSON.parse(storedUser);

            if (!["employee", "hr_admin", "manager"].includes(user.role)) {
                const workspace = user.role === "hr_admin"
                    ? "/hr/dashboard"
                    : user.role === "manager"
                        ? "/manager/dashboard"
                        : "/";
                router.replace(workspace);
                return;
            }

            if (user.mustChangePassword) {
                router.replace("/employee/change-password");
                return;
            }

            const data = await apiRequest("/employees/me");
            const profile = data.employee;

            setEmployee({
                role: user.role,
                name: profile.fullName || "",
                id: String(profile.employeeCode || ""),
                email: profile.email || "",
                phone: profile.phone || "",
                address: profile.address || "",
                department: profile.department || "",
                designation: profile.jobTitle || "",
                manager: profile.managerName || "",
                joiningDate: profile.joinDate || "",
                employmentType: profile.employmentType || "",
                status: profile.status || "Active",
            });
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not load employee information."
            );
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        void loadEmployee();
    }, [loadEmployee, retryCount]);

    if (loading) {
        return (
            <main className="dashboard-loading">
                Loading employee workspace...
            </main>
        );
    }

    if (error) {
        return (
            <main className="dashboard-loading">
                <p role="alert">{error}</p>
                <button
                    type="button"
                    onClick={() => setRetryCount((count) => count + 1)}
                >
                    Retry
                </button>
            </main>
        );
    }

    if (!employee) return null;

    return (
        <EmployeeProfileContext.Provider value={{ employee, setEmployee }}>
            {children}
        </EmployeeProfileContext.Provider>
    );
}

export function useEmployeeProfile(): EmployeeProfileContextValue {
    const context = useContext(EmployeeProfileContext);

    if (!context) {
        throw new Error(
            "useEmployeeProfile must be used inside EmployeeProfileProvider."
        );
    }

    return context;
}
