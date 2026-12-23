export function getSafeInternalRedirect(value, fallback = '/') {
  if (typeof value !== 'string') return fallback

  const path = value.trim()
  if (!path.startsWith('/') || path.startsWith('//') || /[\\\u0000-\u001f]/.test(path)) return fallback
  if (/^\/(login|register|forgot-password|oauth-complete)(?:[/?#]|$)/i.test(path)) return fallback

  return path
}

// 注册和找回密码只继承经过校验的站内目的地。
export function authDestination(name, target) {
  const redirect = getSafeInternalRedirect(target, '')
  return { name, query: redirect ? { redirect } : {} }
}
