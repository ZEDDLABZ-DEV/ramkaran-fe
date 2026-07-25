/* eslint-disable @typescript-eslint/no-explicit-any */

// Mirrors the existing error-message precedent in src/pages/tasks/TaskDetail.tsx:87-91
export const getApiErrorMessage = (err: any, fallback: string): string => {
  const backendMessage = err?.response?.data?.message
  return backendMessage || fallback
}

export const isForbidden = (err: any): boolean => {
  return err?.response?.status === 403
}
