<script setup>
import { computed, inject, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Search } from 'lucide-vue-next'
import { formatMoney } from '@/utils/billing'
import { payDemoOrder } from './demoOrders'

const router = useRouter()
const route = useRoute()
const { buyer, orders, orderError, switching, refreshOrders } = inject('buyerConsole')
const message = ref('')
const search = ref('')
const modal = ref(null)
const selected = ref(null)
const payment = ref(false)
const result = ref('success')
const paymentError = ref('')
const statusLabels = { PENDING_PAYMENT: '待支付', PAID: '已支付，待交付' }
const status = computed({
  get: () => Object.hasOwn(statusLabels, route.query.status) ? route.query.status : '',
  set: value => router.replace({ query: { ...route.query, status: value || undefined } })
})
const matches = computed(() => {
  const q = search.value.trim().toLowerCase()
  return orders.value.filter(row => (!status.value || row.status === status.value) &&
    [row.orderNo, row.productName, row.seller, row.plan].some(text => text?.toLowerCase().includes(q)))
})
const page = ref(1)
const pages = computed(() => Math.ceil(matches.value.length / 8))
const rows = computed(() => matches.value.slice((page.value - 1) * 8, page.value * 8))
const dateTime = value => new Date(value).toLocaleString('zh-CN', { hour12: false })

function open(row, pay = false) {
  selected.value = row
  payment.value = pay
  result.value = 'success'
  paymentError.value = ''
  message.value = ''
  modal.value.showModal()
}
function submitPayment() {
  if (!selected.value || !payment.value || switching.value) return
  try {
    payDemoOrder(selected.value.orderNo, result.value, buyer.value?.scopeKey)
    message.value = result.value === 'success' ? '模拟支付成功，等待交付。' : '模拟支付失败，订单仍可重新支付。'
    payment.value = false
    modal.value.close()
    refreshOrders()
    page.value = Math.max(1, Math.min(page.value, pages.value))
    if (result.value === 'success' && status.value === 'PENDING_PAYMENT') status.value = ''
  } catch (cause) {
    paymentError.value = cause.message || '模拟支付未完成。'
  }
}
</script>

<template>
  <div class="market-orders">
    <section class="market-order-panel" aria-label="我的订单">
      <header class="tools">
        <strong>订单列表 <span>({{ matches.length }})</span></strong>
        <label class="search"><Search :size="17" /><input v-model="search" type="search" aria-label="查找订单" placeholder="订单号、商品或提供方" @input="page = 1" /></label>
        <select v-model="status" aria-label="订单状态" @change="page = 1">
          <option value="">全部状态</option><option v-for="(name, key) in statusLabels" :key="key" :value="key">{{ name }}</option>
        </select>
      </header>
      <p v-if="message" class="result" role="status">{{ message }}</p>
      <p v-if="orderError" role="alert">{{ orderError }}</p>
      <table v-else class="market-order-table" aria-label="订单列表">
        <thead><tr><th>订单号 / 下单时间</th><th>商品与规格</th><th>金额</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="row in rows" :key="row.orderNo">
            <td><span class="number">{{ row.orderNo }}</span><small>{{ dateTime(row.createdAt) }}</small></td>
            <th scope="row">{{ row.productName }}<small>{{ row.seller }} · {{ row.plan }}</small></th>
            <td class="price">{{ row.price == null ? '未记录' : formatMoney(row.price) }}</td>
            <td><span :class="row.status === 'PAID' ? 'paid' : 'market-order-pending'">{{ statusLabels[row.status] || '未知状态' }}</span></td>
            <td><div class="actions">
              <button type="button" :disabled="switching" @click="open(row)">订单详情</button>
              <button v-if="buyer?.canBuy && row.status === 'PENDING_PAYMENT' && row.price > 0" class="solid" type="button" :disabled="switching" @click="open(row, true)">模拟支付</button>
            </div></td>
          </tr>
          <tr v-if="!rows.length"><td colspan="5" class="market-order-empty">{{ orders.length ? '没有匹配的订单' : '暂无订单' }}</td></tr>
        </tbody>
      </table>
      <div v-if="pages > 1" class="order-pages">
        <button :disabled="page === 1" @click="page--">上一页</button>{{ page }} / {{ pages }}<button :disabled="page === pages" @click="page++">下一页</button>
      </div>
    </section>
    <dialog ref="modal" class="product-dialog" aria-labelledby="order-title" @close="selected = null">
      <template v-if="selected">
        <h2 id="order-title">{{ payment ? '模拟支付' : '订单详情' }}</h2>
        <p class="number">{{ selected.orderNo }}</p>
        <dl>
          <dt>购买主体</dt><dd>{{ selected.buyer }}</dd>
          <dt>商品</dt><dd>{{ selected.productName }}</dd>
          <dt>提供方</dt><dd>{{ selected.seller }}</dd>
          <dt>规格</dt><dd>{{ selected.plan }}<template v-if="selected.customSeconds"> · {{ selected.customSeconds / 3600 }} 小时</template></dd>
          <dt>金额</dt><dd>{{ selected.price == null ? '未记录' : formatMoney(selected.price) }}</dd>
          <dt>状态</dt><dd>{{ statusLabels[selected.status] }}</dd>
        </dl>
        <label v-if="payment">支付结果
          <select v-model="result" aria-label="支付结果"><option value="success">模拟成功</option><option value="failure">模拟失败</option></select>
        </label>
        <template v-else-if="selected.payments?.length">
          <strong>支付记录</strong>
          <p v-for="attempt in selected.payments" :key="attempt.id">{{ dateTime(attempt.time) }} · {{ attempt.result === 'success' ? '支付成功' : '支付失败' }}</p>
        </template>
        <p v-if="paymentError" role="alert">{{ paymentError }}</p>
        <div class="ctas">
          <button type="button" class="outline" @click="modal.close()">关闭</button>
          <button v-if="payment" type="button" class="solid" @click="submitPayment">确认支付结果</button>
        </div>
      </template>
    </dialog>
  </div>
</template>
<style scoped>
.tools, .actions, .order-pages, .search { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
small, .market-order-empty { color: #586c86; }
.market-order-panel { border: 1px solid var(--edge); background: white; border-radius: 7px; min-width: 0; overflow: hidden; }
.tools { padding: 22px 24px; }
.tools strong { margin-right: auto; font-size: 16px; }
.tools strong span { font-weight: 400; color: #667890; }
h2 { font-size: 20px; }
.search, select { background: white; color: var(--dark); border: 1px solid #cdd9e9; border-radius: 5px; padding: 8px 12px; height: 38px; }
.search { color: #586c86; gap: 8px; flex-wrap: nowrap; }
.search input { width: 218px; padding: 0; border: 0; color: var(--dark); background: transparent; font-size: 14px; min-width: 0; }
.market-order-table { width: 100%; min-width: 0; border-collapse: collapse; }
.market-order-table :is(th, td) { padding: 20px 24px; text-align: left; border-bottom: 1px solid #e8eef6; color: var(--dark); font-size: 14px; white-space: normal; }
.market-order-table thead th { background: #f4f7fb; font-weight: 500; color: #526781; padding-block: 13px; }
.market-order-table tbody th { background: none; }
.market-order-table tr:last-child > * { border: none; }
.market-order-table small { display: block; font-size: 13px; margin-top: 6px; font-weight: 400; }
.number { font-size: 13px; overflow-wrap: anywhere; }
.price { font-weight: 600; }
.market-order-pending, .paid { color: #92590b; background: #fff5dc; border-radius: 4px; padding: 5px 9px; font-size: 13px; white-space: nowrap; }
.paid { color: #086f66; background: #e1f6f1; }
.actions button, .order-pages button { padding: 8px 12px; border-radius: 4px; border: 1px solid var(--blue); }
.actions button:not(.solid), .order-pages button { color: var(--blue); background: white; border-color: #bdcff1; }
.order-pages { justify-content: flex-end; padding: 16px; }
.market-order-table td.market-order-empty { text-align: center; color: #627793; padding: 38px 18px; }
.result, .market-order-panel [role=alert] { color: #224f99; padding: 10px 24px; background: #edf5ff; }
.market-order-panel [role=alert] { color: #ae2121; }
.product-dialog select { margin-left: 20px; }
.product-dialog dd { overflow-wrap: anywhere; }
@media(max-width: 1360px) {
  .market-order-table :is(th, td) { padding-inline: 12px; }
  .number { display: block; max-width: 240px; }
}
@media(max-width: 1100px) {
  .market-order-table, tbody { display: block; }
  .market-order-table thead { display: none; }
  .market-order-table tr { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 16px; padding: 20px; border-top: 1px solid var(--edge); }
  .market-order-table tbody :is(th,td) { padding: 0; border: 0; align-self: center; }
  .market-order-table td:first-child, .market-order-table td:last-child { grid-column: 1 / -1; }
  .market-order-table td:nth-child(4) { grid-row: 3; }
  .market-order-table td:last-child:not(.market-order-empty) { grid-column: 2; grid-row: 3; justify-self: end; }
  .market-order-table .number { max-width: none; }
  .actions { gap: 6px; }
  .actions button { padding: 7px; font-size: 13px; }
  .tools { padding: 18px; }
  .tools strong { width: 100%; }
  .search { flex: 1 1 165px; min-width: 0; }
  .search input { width: 100%; }
  .tools select { max-width: 100%; }
  .market-order-table .number { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
  .market-order-table .price { text-align: right; }
}
@media(max-width: 520px) {
  .tools { gap: 8px; padding: 16px; }
  .tools select { width: 104px; padding-inline: 6px; }
  .search { flex: 1 1 0; padding: 8px; }
  .market-order-table tr { padding: 16px; }
}
</style>
