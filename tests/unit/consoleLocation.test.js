import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MyLocationView from '@/views/MyLocationView.vue'
import { getLocationConsent, getMyLocations, reportMyLocation } from '@/api/location'
import { getMySessions } from '@/api/sessions'
import { setSession } from '@/utils/session'
import { createUnsignedTestToken } from '../fixtures/session'

vi.mock('@/api/location', () => ({
  getLocationConsent: vi.fn(), getMyLocations: vi.fn(), reportMyLocation: vi.fn()
}))
vi.mock('@/api/sessions', () => ({ getMySessions: vi.fn() }))

const ok = data => ({ data: { code: 200, data } })
const position = { coords: { latitude: 31, longitude: 121, accuracy: 12 } }
const locate = vi.fn()
let wrapper
function enter(tenantCode = '') {
  setSession({ token: createUnsignedTestToken({ sub: '51', role: 2, exp: 4102444800,
    contextType: tenantCode ? 'TENANT' : 'PERSONAL', tenantCode }) })
}
async function render(initialSession = '') {
  wrapper = mount(MyLocationView, {
    props: { initialSession }, global: { stubs: { LocationMap: true } }
  })
  await flushPromises()
}
beforeEach(() => {
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: locate } })
  getLocationConsent.mockResolvedValue(ok({ enabled: 1 }))
  getMyLocations.mockResolvedValue(ok({ records: [], total: 0 }))
  getMySessions.mockResolvedValue(ok({ records: [{ sessionId: 10, status: 1 }, { sessionId: 20, status: 1 }] }))
  reportMyLocation.mockResolvedValue(ok(null))
  locate.mockImplementation(resolve => resolve(position))
})
afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('GPS in the service console', () => {
  it('uses local positioning only on request and never accesses tenant APIs in personal space', async () => {
    enter()
    await render('10')
    expect(locate).not.toHaveBeenCalled()
    await wrapper.get('.gps-current button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('精度 12 米')
    for (const api of [getLocationConsent, getMySessions, getMyLocations, reportMyLocation]) {
      expect(api).not.toHaveBeenCalled()
    }
  })

  it('reports only for the chosen active connection after an explicit click', async () => {
    enter('a')
    await render('20')
    expect(wrapper.get('select').element.value).toBe('20')
    expect(locate).not.toHaveBeenCalled()
    await wrapper.get('.location-report-actions button').trigger('click')
    await flushPromises()
    expect(reportMyLocation).toHaveBeenCalledWith(20, expect.objectContaining(position.coords))
  })

  it('does not substitute another connection for a stale link', async () => {
    enter('a')
    await render('99')
    expect(wrapper.get('select').element.value).toBe('')
    expect(wrapper.get('.location-report-actions button').element.disabled).toBe(true)
  })

  it('drops a pending location fix when switching organizations', async () => {
    enter('a')
    await render('10')
    let finish
    locate.mockImplementationOnce(resolve => { finish = resolve })
    await wrapper.get('.location-report-actions button').trigger('click')
    enter('b')
    finish(position)
    await flushPromises()
    expect(reportMyLocation).not.toHaveBeenCalled()
  })
})
