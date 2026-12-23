import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { useAlertSocket } from '@/composables/useAlertSocket'

let wrapper

afterEach(() => {
  wrapper?.unmount()
  localStorage.clear()
  vi.unstubAllGlobals()
})

it.each([
  [0, 'PLATFORM', null, null, false],
  [0, 'PLATFORM_TENANT', '7', null, true],
  [1, 'TENANT', '7', 'TENANT_ADMIN', true],
  [1, 'TENANT', '7', 'TENANT_OWNER', false],
  [2, 'TENANT', '7', 'MEMBER', false]
])('alert subscription: role=%s context=%s tenant=%s member=%s', (role, contextType, tenantId, tenantRole, allowed) => {
  const opened = vi.fn()
  vi.stubGlobal('WebSocket', class {
    constructor() { opened() }
    close() {}
  })
  localStorage.setItem('token', 'test-only')
  localStorage.setItem('tenantContext', JSON.stringify({ contextType, tenantId, tenantRole }))
  wrapper = mount({ setup: useAlertSocket, template: '<div />' })
  wrapper.vm.connect(role)
  expect(opened).toHaveBeenCalledTimes(allowed ? 1 : 0)
  // A retry must re-check the current workspace, even if the previous socket was allowed.
  localStorage.setItem('tenantContext', JSON.stringify({ contextType: 'PLATFORM' }))
  wrapper.vm.retry()
  expect(opened).toHaveBeenCalledTimes(allowed ? 1 : 0)
})
