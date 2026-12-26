export function passwordResetOrigin(env = process.env) {
  const publicUrl = env.PASSWORD_RESET_PUBLIC_URL?.trim();
  const requiresHttps = Boolean(publicUrl) || env.NODE_ENV === 'production';
  const configured = publicUrl || env.CLIENT_URL?.trim() || (requiresHttps ? '' : 'http://localhost:5173');
  const origin = new URL(configured);

  if (!['https:', 'http:'].includes(origin.protocol) || (requiresHttps && origin.protocol !== 'https:') ||
      origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Invalid password reset origin');
  }

  return origin.origin;
}

export function passwordResetUrl(token, env = process.env) {
  const url = new URL('/reset-password', passwordResetOrigin(env));
  url.hash = new URLSearchParams({ token }).toString();
  return url.href;
}
