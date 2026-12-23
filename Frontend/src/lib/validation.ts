// The same rules as the API's DTOs (Backend/src/auth/Dto), checked before sending.
export type FieldErrors<T extends string> = Partial<Record<T, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLogin(values: { email: string; password: string }) {
  const errors: FieldErrors<'email' | 'password'> = {};
  if (!EMAIL.test(values.email.trim())) errors.email = 'Enter a valid email address';
  if (!values.password) errors.password = 'Enter your password';
  return errors;
}

export function validateRegister(values: { name: string; email: string; password: string }) {
  const errors: FieldErrors<'name' | 'email' | 'password'> = {};
  if (!values.name.trim()) errors.name = 'Enter your name';
  else if (values.name.trim().length > 100) errors.name = 'Name is too long (100 characters at most)';
  if (!EMAIL.test(values.email.trim())) errors.email = 'Enter a valid email address';
  if (values.password.length < 8) errors.password = 'Use at least 8 characters';
  else if (values.password.length > 72) errors.password = 'Use 72 characters at most';
  return errors;
}
