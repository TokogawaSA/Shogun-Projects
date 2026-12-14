/**
 * Safe public User field projection ensuring User.passwordHash is NEVER serialized in API responses.
 */
export const PUBLIC_USER_SELECT = {
  id: true,
  displayName: true,
  email: true,
  photoURL: true,
  role: true,
} as const;
