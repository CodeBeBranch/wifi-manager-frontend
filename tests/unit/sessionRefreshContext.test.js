import { describe, expect, it, vi } from 'vitest'
import {
  completeRefreshStepUp,
  ensureAccessSession,
  isRefreshStepUpRequired,
  restoreAccessSession
} from '@/utils/sessionRefresh'
import {
  getStoredTenantContext,
  getToken,
  setSession
} from '@/utils/session'
import { createUnsignedTestToken } from '../fixtures/session'

const transportMocks = vi.hoisted(() => ({
  requestRefreshStepUp: vi.fn(),
  requestSessionLogout: vi.fn(),
  requestSessionRefresh: vi.fn()
}))

vi.mock('@/api/sessionTransport', () => transportMocks)

function authFor(tenantCode, tokenId) {
  const context = {
    contextType: 'TENANT',
    tenantCode
  }
  return {
    token: createUnsignedTestToken({
      sub: '71',
      role: 1,
      contextType: context.contextType,
      tenantCode,
      jti: tokenId,
      exp: 4102444800
    }),
    role: 1,
    context
  }
}

describe('session restoration', () => {
  function missingCookie() {
    transportMocks.requestSessionRefresh.mockRejectedValueOnce({
      response: { status: 401, data: { errorKey: 'REFRESH_TOKEN_MISSING', message: 'missing session' } }
    })
  }

  it('does not display an error or broadcast logout on an anonymous visit', async () => {
    missingCookie()
    await expect(restoreAccessSession()).resolves.toBe('anonymous')
    expect(sessionStorage.getItem('authMessage')).toBeNull()
    expect(localStorage.getItem('authEvent')).toBeNull()
  })

  it('preserves intentional feedback when returning to login without a session', async () => {
    sessionStorage.setItem('authMessage', 'password changed')
    sessionStorage.setItem('authMessageType', 'success')
    missingCookie()
    await restoreAccessSession()
    expect(sessionStorage.getItem('authMessage')).toBe('password changed')
    expect(sessionStorage.getItem('authMessageType')).toBe('success')
  })

  it('still clears an expired session and tells the user to log in again', async () => {
    setSession({ token: createUnsignedTestToken({ sub: '71', exp: 1 }) })
    missingCookie()
    await expect(restoreAccessSession()).resolves.toBe('anonymous')
    expect(getToken()).toBe('')
    expect(sessionStorage.getItem('authMessage')).toBe('missing session')
  })
})

describe('session refresh context epoch', () => {
  it('cancels a late refresh without replacing the newer context and releases currentRefresh', async () => {
    const oldSession = authFor('tenant-old', 'old-access')
    setSession(oldSession)

    let releaseOldRefresh
    transportMocks.requestSessionRefresh.mockImplementationOnce(() => (
      new Promise((resolve) => {
        releaseOldRefresh = resolve
      })
    ))

    const staleRefresh = ensureAccessSession({
      force: true,
      failedToken: oldSession.token
    })
    await vi.waitFor(() => {
      expect(transportMocks.requestSessionRefresh).toHaveBeenCalledTimes(1)
    })

    const replacement = authFor('tenant-new', 'new-context')
    setSession(replacement, {}, 'context')
    releaseOldRefresh({
      code: 200,
      data: authFor('tenant-old', 'late-refresh')
    })

    await expect(staleRefresh).rejects.toMatchObject({ code: 'ERR_CANCELED' })
    expect(getToken()).toBe(replacement.token)
    expect(getStoredTenantContext()?.tenantCode).toBe('tenant-new')

    const nextRefresh = authFor('tenant-new', 'next-refresh')
    transportMocks.requestSessionRefresh.mockResolvedValueOnce({
      code: 200,
      data: nextRefresh
    })

    await expect(ensureAccessSession({
      force: true,
      failedToken: replacement.token
    })).resolves.toMatchObject({
      token: nextRefresh.token,
      context: { tenantCode: 'tenant-new' }
    })
    expect(transportMocks.requestSessionRefresh).toHaveBeenCalledTimes(2)
  })

  it('cancels a late step-up without replacing the newer context or clearing its marker', async () => {
    const oldSession = authFor('tenant-old', 'old-step-up')
    setSession(oldSession)
    localStorage.setItem('wifi:refresh-step-up:v1', JSON.stringify({
      required: true,
      expiresAt: Date.now() + 60_000
    }))

    let releaseOldStepUp
    transportMocks.requestRefreshStepUp.mockImplementationOnce(() => (
      new Promise((resolve) => {
        releaseOldStepUp = resolve
      })
    ))

    const staleStepUp = completeRefreshStepUp({
      codeId: 'test-code-id',
      code: '000000'
    })
    await vi.waitFor(() => {
      expect(transportMocks.requestRefreshStepUp).toHaveBeenCalledTimes(1)
    })

    const replacement = authFor('tenant-new', 'new-step-up-context')
    setSession(replacement, {}, 'context')
    releaseOldStepUp({
      code: 200,
      data: authFor('tenant-old', 'late-step-up')
    })

    await expect(staleStepUp).rejects.toMatchObject({ code: 'ERR_CANCELED' })
    expect(getToken()).toBe(replacement.token)
    expect(getStoredTenantContext()?.tenantCode).toBe('tenant-new')
    expect(isRefreshStepUpRequired()).toBe(true)
  })
})
