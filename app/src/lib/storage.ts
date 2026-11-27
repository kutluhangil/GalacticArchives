// Safe localStorage wrapper so private browsing, quota limits, or restricted
// webviews (e.g. embedded desktop/iframe contexts) never crash the app.

export function readStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value)
  } catch {
    // Ignore storage quota / security errors.
  }
}

export function removeStorage(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key)
  } catch {
    // Ignore storage security errors.
  }
}
