import { generateClientRequestId } from '@/utils/clientRequestId'
import { getServiceIdentity } from '@/utils/serviceIdentity'

export function getDemoBuyer() {
  const identity = getServiceIdentity()
  return identity && { ...identity, storageKey: `market-demo-orders:${identity.scopeKey}` }
}

export function listDemoOrders(buyer = getDemoBuyer()) {
  if (!buyer) return []

  const orders = JSON.parse(sessionStorage.getItem(buyer.storageKey) || '[]')
  if (!Array.isArray(orders)) throw new Error('本地模拟订单记录无法读取。')
  return orders
}

// 以分保存金额；自定义输入拒绝指数、小数超过两位和范围外的金额。
export function quotePrice(item, yuan) {
  if (!item.custom) return Number.isSafeInteger(item.price) && item.price > 0 ? item.price : null
  if (!/^\d+(?:\.\d{1,2})?$/.test(yuan)) return null
  const [whole, fraction = ''] = yuan.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(cents) && cents >= item.price && cents <= item.maxPrice ? cents : null
}

export function createDemoOrder(item, yuan, expectedBuyer) {
  const buyer = getDemoBuyer()
  if (!buyer) throw new Error('请先登录后再创建订单。')
  if (!item?.id || !item.name || !item.seller || !item.plan) {
    throw new Error('服务信息不完整，暂时无法创建订单。')
  }

  if (!buyer.canBuy || buyer.storageKey !== expectedBuyer) throw new Error('请重新确认购买主体。')
  const price = quotePrice(item, yuan)
  if (price === null) throw new Error('请核对商品金额。')
  const order = {
    orderNo: `DEMO-${generateClientRequestId()}`,
    productId: item.id,
    productName: item.name,
    seller: item.seller,
    plan: item.plan,
    category: item.category,
    price,
    delivery: item.delivery,
    customSeconds: item.custom ? price * item.secondsPerCent : undefined,
    payments: [],
    buyer: buyer.label,
    status: 'PENDING_PAYMENT',
    createdAt: new Date().toISOString()
  }
  sessionStorage.setItem(buyer.storageKey, JSON.stringify([order, ...listDemoOrders(buyer)]))
  return order
}

// 仅记录当前标签页的交易结果；支付成功不等于服务已开通。
export function payDemoOrder(orderNo, result, expectedBuyer) {
  const buyer = getDemoBuyer()
  if (!buyer?.canBuy || buyer.scopeKey !== expectedBuyer) throw new Error('购买主体已变更，请重新确认。')
  const orders = listDemoOrders(buyer)
  const order = orders.find(row => row.orderNo === orderNo)
  if (!order || order.status !== 'PENDING_PAYMENT') throw new Error('该订单已处理或不存在。')
  if (!Number.isSafeInteger(order.price) || order.price <= 0) throw new Error('该订单缺少金额，请重新订购。')
  if (!['success', 'failure'].includes(result)) throw new Error('请选择支付结果。')

  order.payments.unshift({ id: generateClientRequestId(), result, time: new Date().toISOString() })
  if (result === 'success') order.status = 'PAID'
  sessionStorage.setItem(buyer.storageKey, JSON.stringify(orders))
  return order
}
