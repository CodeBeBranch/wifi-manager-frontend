import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import MarketCatalogView from '@/views/marketplace/MarketCatalogView.vue'
import BuyerConsole from '@/layouts/BuyerConsole.vue'
import BuyerServices from '@/views/marketplace/BuyerServices.vue'
import BuyerOverview from '@/views/marketplace/BuyerOverview.vue'
import BuyerPayments from '@/views/marketplace/BuyerPayments.vue'
import MarketOrdersView from '@/views/marketplace/MarketOrdersView.vue'
import { getDemoBuyer, listDemoOrders, payDemoOrder } from '@/views/marketplace/demoOrders'

const session = vi.hoisted(() => ({ userId: '', tenant: null, listeners: new Set(), notify() { this.listeners.forEach(fn => fn()) } }))
vi.mock('@/utils/session', () => ({
  getToken: () => session.userId ? 'component-test-session' : '',
  parseTokenPayload: () => session.userId ? { sub: session.userId, role: 2 } : null,
  getContextRequestSnapshot: () => ({ epoch: 1 }),
  isContextEpochCurrent: epoch => epoch === 1,
  setSession: auth => {
    session.tenant = auth.context
    session.notify()
  },
  isTokenExpired: () => false,
  getStoredRole: () => 2,
  getStoredUsername: () => '测试用户',
  getStoredTenantContext: () => session.tenant,
  onSessionChange: callback => {
    session.listeners.add(callback)
    return () => session.listeners.delete(callback)
  }
}))

vi.mock('@/api/entitlements', () => ({
  getMyEntitlement: async () => ({ data: { code: 200, data: { status: 1, mode: 'DURATION', remainingSeconds: 3600 } } })
}))
vi.mock('@/api/tenants', () => {
  const org = { tenantId: '42', tenantCode: 'acme', tenantName: '测试组织', status: 'ACTIVE' }
  const success = data => Promise.resolve({ data: { code: 200, data } })
  return {
    getMyTenants: () => success([org, { ...org, tenantId: '43', status: 'DISABLED' }]),
    switchTenantContext: id => id === org.tenantId
      ? success({ token: 'test', context: { ...org, contextType: 'TENANT' } })
      : Promise.reject(new Error('unknown organization')),
    returnPersonalContext: () => success({ token: 'test', context: { contextType: 'PERSONAL' } })
  }
})

// This item exists only in the component tests, never in the actual catalog.
const item = {
  id: 'test-service',
  name: '测试服务',
  price: 2990,
  category: 'api',
  seller: '测试提供方',
  plan: '按月订阅',
  description: '测试订单流程'
}

let wrapper
let router

async function renderMarket(items = [], path = '/market') {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/market', name: 'market-catalog', component: MarketCatalogView, props: { items } },
      { path: '/console', component: BuyerConsole, children: [
        { path: '', component: BuyerOverview },
        { path: '/market/orders', name: 'market-orders', component: MarketOrdersView },
        { path: '/market/services', component: BuyerServices },
        { path: '/market/payments', component: BuyerPayments }
      ] },
      { path: '/:section(.*)', component: { template: '<div />' } },
      { path: '/login', name: 'login', component: { template: '<div>登录</div>' } }
    ]
  })
  await router.push(path)
  wrapper = mount(RouterView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
}

async function openDetails() {
  await wrapper.get('.offer').trigger('click')
  await flushPromises()
  expect(wrapper.get('dialog').element.open).toBe(true)
}

beforeEach(() => {
  session.userId = 'user-a'
  session.tenant = { contextType: 'PERSONAL' }
  session.listeners.clear()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('marketplace order creation', () => {
  it('keeps the catalog empty by default and displays no purchase action', async () => {
    await renderMarket()
    expect(wrapper.get('.catalog-empty').text()).toBe('暂无已上架的服务。')
    expect(wrapper.find('.offer').exists()).toBe(false)
    expect(listDemoOrders()).toEqual([])
  })

  it('preserves the catalog page through details and resets it after filtering', async () => {
    const offers = Array.from({ length: 9 }, (_, id) => ({ ...item, id, name: `服务 ${id}` }))
    await renderMarket(offers, '/market?kind=api')
    expect(wrapper.findAll('.offer')).toHaveLength(8)
    await wrapper.get('[aria-label="下一页"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.offer')).toHaveLength(1)
    await openDetails()
    expect(router.currentRoute.value.query).toMatchObject({ page: '2', product: '8', kind: 'api' })
    await wrapper.get('dialog .outline').trigger('click')
    await flushPromises()
    expect(wrapper.get('.offer').text()).toContain('服务 8')
    await wrapper.get('input[type=search]').setValue('服务 1')
    await flushPromises()
    expect(router.currentRoute.value.query.page).toBeUndefined()
    expect(wrapper.get('.offer').text()).toContain('服务 1')
    expect(wrapper.find('.offer-pages').exists()).toBe(false)
  })

  it('creates one pending order from the selected service and displays it after navigation and remount', async () => {
    await renderMarket([item])
    await openDetails()
    const submit = wrapper.get('.catalog-order-button')
    await Promise.all([submit.trigger('click'), submit.trigger('click')])
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/market/orders')
    const [order] = listDemoOrders()
    expect(listDemoOrders()).toHaveLength(1)
    expect(order).toMatchObject({ productId: item.id, productName: item.name, status: 'PENDING_PAYMENT' })
    expect(wrapper.get('.market-order-table').text()).toContain(order.orderNo)
    expect(wrapper.get('.market-order-table').text()).toContain('待支付')
    expect(wrapper.find('.market-service-empty').exists()).toBe(false)

    wrapper.unmount()
    wrapper = null
    await renderMarket([], '/market/orders')
    expect(wrapper.get('.market-order-table').text()).toContain(order.orderNo)

    session.tenant = { contextType: 'TENANT', tenantId: 'tenant-b', tenantCode: 'tenant-b' }
    session.notify()
    await flushPromises()
    expect(wrapper.get('.market-order-empty').text()).toBe('暂无订单')

    session.tenant = null
    session.userId = 'user-b'
    session.notify()
    await flushPromises()
    expect(wrapper.get('.market-order-table').text()).not.toContain(order.orderNo)
  })

  it('only offers active memberships and separates tenant orders after returning to personal', async () => {
    await renderMarket([item])
    await openDetails()
    await wrapper.get('.buyer-line button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.buyer-options button')).toHaveLength(1)
    await wrapper.get('.buyer-options button').trigger('click')
    await flushPromises()
    expect(wrapper.get('.buyer-line').text()).toContain('测试组织')
    await wrapper.get('.catalog-order-button').trigger('click')
    await flushPromises()
    expect(listDemoOrders()[0].buyer).toBe('测试组织')
    await router.push('/market/services')
    await flushPromises()
    expect(wrapper.get('.service-instance').text()).toContain('Wi-Fi')
    await router.push('/market/orders')
    await wrapper.get('.buyer-line button').trigger('click')
    await flushPromises()
    await wrapper.get('.buyer-options button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(session.tenant.contextType).toBe('PERSONAL')
    expect(wrapper.get('.market-order-empty').text()).toBe('暂无订单')
  })

  it('does not let a platform operator order on behalf of a managed tenant', async () => {
    session.tenant = { contextType: 'PLATFORM_TENANT', tenantCode: 'acme' }
    await renderMarket([item])
    await openDetails()
    expect(wrapper.get('.catalog-order-button').element.disabled).toBe(true)
    expect(wrapper.find('.buyer-line button').exists()).toBe(false)
  })

  it('quotes a custom amount and records a failed attempt before successful payment', async () => {
    await renderMarket([{ ...item, custom: true, price: 100, maxPrice: 10000, secondsPerCent: 180 }])
    await openDetails()
    for (const invalid of ['0.99', '100.01', '2.001', '1e1']) {
      await wrapper.get('.amount input').setValue(invalid)
      expect(wrapper.get('.catalog-order-button').element.disabled).toBe(true)
    }
    await wrapper.get('.amount input').setValue('10.50')
    await wrapper.get('.catalog-order-button').trigger('click')
    await flushPromises()
    const [order] = listDemoOrders()
    expect(order).toMatchObject({ price: 1050, customSeconds: 189000 })
    const key = getDemoBuyer().scopeKey
    await wrapper.get('.actions .solid').trigger('click')
    await wrapper.get('dialog select').setValue('failure')
    await wrapper.get('dialog .solid').trigger('click')
    await flushPromises()
    expect(listDemoOrders()[0].status).toBe('PENDING_PAYMENT')
    await wrapper.get('.actions .solid').trigger('click')
    await wrapper.get('dialog .solid').trigger('click')
    await flushPromises()
    expect(listDemoOrders()[0].status).toBe('PAID')
    expect(wrapper.find('.actions .solid').exists()).toBe(false)
    await router.push('/console')
    expect(wrapper.find('.market-order-table').exists()).toBe(false)
    await wrapper.get('.summary-links [aria-label=已开通服务]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.market-service-empty').text()).toContain('暂无已开通')
    await router.push('/market/payments')
    expect(wrapper.findAll('.service-instance')).toHaveLength(2)
    expect(() => payDemoOrder(order.orderNo, 'success', key)).toThrow()
    expect(listDemoOrders()[0].payments.map(p => p.result)).toEqual(['success', 'failure'])
    session.userId = 'user-b'
    expect(() => payDemoOrder(order.orderNo, 'success', key)).toThrow('购买主体')
  })

  it('sends an anonymous buyer to login without creating an order', async () => {
    session.userId = ''
    await renderMarket([item])
    await openDetails()
    await wrapper.get('.catalog-order-button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/market?product=test-service')
    session.userId = 'user-a'
    await router.push(router.currentRoute.value.query.redirect)
    await flushPromises()
    expect(wrapper.get('dialog').element.open).toBe(true)
    expect(wrapper.get('dialog').text()).toContain(item.name)
    expect(listDemoOrders()).toEqual([])
  })
})
