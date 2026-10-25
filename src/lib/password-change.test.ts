import { describe, expect, it } from 'vitest';
import { needsPasswordChange, validateNewPassword } from './password-change';

describe('first-login password change', () => {
  it('requires a change only for the account with the first-login flag', () => {
    expect(needsPasswordChange({ user_metadata: { must_change_password: true } })).toBe(true);
    expect(needsPasswordChange({ user_metadata: { must_change_password: false } })).toBe(false);
    expect(needsPasswordChange(null)).toBe(false);
  });
  it('rejects different values in the two password boxes', () => {
    expect(validateNewPassword('MyOwnPassword9!', 'OtherPassword9!')).toBe('Passwords do not match.');
    expect(validateNewPassword('MyOwnPassword9!', 'MyOwnPassword9!')).toBeNull();
  });
  it('does not allow reusing the initial password', () => {
    expect(validateNewPassword('initial-test-value', 'initial-test-value', 'initial-test-value')).toBe('Choose a different password from your temporary password.');
  });
});