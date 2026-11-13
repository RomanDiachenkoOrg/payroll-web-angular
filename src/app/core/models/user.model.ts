export type Role = 'Admin' | 'Manager' | 'Employee';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  departmentId?: number | null;
  employeeId?: number | null;
  active: boolean;
  lastLoginAt?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}
