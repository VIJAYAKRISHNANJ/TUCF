import { describe, expect, it } from 'vitest';
import { validateRegister } from './validation';

describe('validateRegister', () => {
  it('accepts a valid sign-up', () => {
    expect(validateRegister({ name: 'Asha', email: 'a@b.co', password: '12345678' })).toEqual({});
  });

  it('matches the API rules: name required, valid email, password 8–72', () => {
    expect(validateRegister({ name: ' ', email: 'nope', password: '1234567' })).toEqual({
      name: 'Enter your name',
      email: 'Enter a valid email address',
      password: 'Use at least 8 characters',
    });
    expect(validateRegister({ name: 'A', email: 'a@b.co', password: 'x'.repeat(73) }).password).toBe(
      'Use 72 characters at most',
    );
  });
});
