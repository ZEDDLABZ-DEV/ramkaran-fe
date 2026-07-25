/* eslint-disable @typescript-eslint/no-explicit-any */

// Mirrors the existing role-check precedent in src/pages/vendors/index.tsx:160-161
export const getRoleName = (user: any): string | undefined => {
  return user?.role?.name?.toLowerCase?.()
}

export const isAdmin = (user: any): boolean => {
  const roleName = getRoleName(user)
  return roleName === "admin" || roleName === "super_admin"
}

export const isAccountant = (user: any): boolean => {
  return getRoleName(user) === "accountant"
}

export const isSupervisor = (user: any): boolean => {
  return getRoleName(user) === "supervisor"
}

export const canManagePurchaseOrders = (user: any): boolean => {
  return isAdmin(user)
}

export const canManageGRN = (user: any): boolean => {
  return isAdmin(user) || isAccountant(user)
}

// Inventory has no create/approval workflow of its own — stock/ledger reads are
// open to everyone who touches procurement or money (admin/super_admin/supervisor/
// accountant); only the "Issue Material" mutation is narrower, excluding accountant.
export const canViewInventory = (user: any): boolean => {
  return isAdmin(user) || isAccountant(user) || isSupervisor(user)
}

export const canIssueInventory = (user: any): boolean => {
  return isAdmin(user) || isSupervisor(user)
}
