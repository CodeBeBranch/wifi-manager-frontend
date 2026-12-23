import { getStoredRole, getStoredTenantContext, getStoredUsername, getToken, isTokenExpired, parseTokenPayload } from '@/utils/session'

export function getServiceIdentity() {
  const token = getToken()
  const payload = parseTokenPayload(token)
  const userId = String(payload?.sub ?? '').trim()
  if (!token || !userId || isTokenExpired(token)) return null

  const context = getStoredTenantContext()
  const scope = [userId, context?.contextType || '', context?.tenantId || '', context?.tenantCode || '']
  return {
    context,
    role: getStoredRole(),
    canBuy: context?.contextType === 'PERSONAL' || (context?.contextType === 'TENANT' && Boolean(context.tenantCode)),
    scopeKey: JSON.stringify(scope),
    label: context?.tenantName || context?.tenantCode || getStoredUsername() || '个人客户'
  }
}
