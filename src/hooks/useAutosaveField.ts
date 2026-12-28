// Commit immediately so switching schools, navigating and locking cannot drop pending edits.
// The workspace writer serializes and coalesces encrypted storage writes.
export function useAutosaveField(value: string, commit: (value: string) => void) {
  return [value, commit] as const;
}
