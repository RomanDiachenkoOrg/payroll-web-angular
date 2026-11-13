import { Role } from '../../core/models';

export interface NavItem {
  label: string;
  icon: string;
  link: string;
  roles: Role[];
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', icon: 'dashboard', link: '/dashboard', roles: ['Admin', 'Manager', 'Employee'] },
  { label: 'My profile', icon: 'badge', link: '/profile', roles: ['Manager', 'Employee'] },
  { label: 'Employees', icon: 'groups', link: '/employees', roles: ['Admin', 'Manager'] },
  { label: 'Timesheets', icon: 'schedule', link: '/timesheets', roles: ['Admin', 'Manager', 'Employee'] },
  { label: 'Pay runs', icon: 'payments', link: '/pay-runs', roles: ['Admin'] },
  { label: 'Departments', icon: 'apartment', link: '/departments', roles: ['Admin'] },
  { label: 'Reports', icon: 'bar_chart', link: '/reports', roles: ['Admin', 'Manager'] },
  { label: 'Settings', icon: 'settings', link: '/admin', roles: ['Admin'] },
];

export function navItemsFor(role: Role | null): NavItem[] {
  return role ? NAV_ITEMS.filter((i) => i.roles.includes(role)) : [];
}
