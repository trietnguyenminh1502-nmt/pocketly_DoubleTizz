export const PASSWORD_REQUIREMENTS = 'Mật khẩu phải có 8–50 ký tự, gồm cả chữ và số';

export const passwordError = (value) => {
  if (
    typeof value !== 'string' ||
    value.length < 8 ||
    value.length > 50 ||
    !/[a-zA-Z]/.test(value) ||
    !/[0-9]/.test(value)
  )
    return PASSWORD_REQUIREMENTS;
  return '';
};
