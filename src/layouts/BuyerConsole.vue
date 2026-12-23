<script setup>
import { computed, onUnmounted, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Activity, Boxes, ChartNoAxesCombined, ChevronDown, CreditCard, MapPin, ReceiptText, ShoppingBag, Undo2, Wifi } from 'lucide-vue-next'
import ActionConfirmDialog from '@/components/app/ActionConfirmDialog.vue'
import { getServiceIdentity } from '@/utils/serviceIdentity'
import { isTenantWorkspaceContext } from '@/utils/tenant'
import { onSessionChange } from '@/utils/session'
import { getMyEntitlement } from '@/api/entitlements'
import BuyerContext from '@/views/marketplace/BuyerContext.vue'
import { listDemoOrders } from '@/views/marketplace/demoOrders'
import '@/views/marketplace/console.css'

const route = useRoute()
const router = useRouter()
const pages = [
  ['/console', '概览', ChartNoAxesCombined], ['/market/orders', '我的订单', ReceiptText],
  ['/market/services', '已开通服务', Boxes], ['/market/payments', '支付记录', CreditCard]
]
const wifiLinks = [
  ['/console/connections', '我的连接', Activity], ['/app/entitlements', '上网权益', Wifi],
  ['/app/purchase', '购买上网时长', ShoppingBag], ['/app/orders', '历史订单', ReceiptText], ['/app/refunds', '售后与退款', Undo2]
]
const menuOpen = ref(false)
watch(() => route.fullPath, () => { menuOpen.value = false })
const buyer = ref(getServiceIdentity())
const switching = ref(false)
const orders = ref([])
const orderError = ref('')
const payments = computed(() => orders.value.flatMap(order => (order.payments || []).map(attempt => ({
  ...attempt, orderNo: order.orderNo, name: order.productName, price: order.price
}))).sort((a, b) => b.time.localeCompare(a.time)))
const wifi = ref(null)
const loading = ref(false)
const serviceError = ref('')
const tenant = computed(() => isTenantWorkspaceContext(buyer.value?.context))
let version = 0

function refreshOrders() {
  orderError.value = ''
  try {
    orders.value = listDemoOrders()
  } catch {
    orders.value = []
    orderError.value = '订单加载失败'
  }
}

async function refreshService() {
  const request = ++version
  wifi.value = null
  serviceError.value = ''
  loading.value = tenant.value && ['/console', '/market/services'].includes(route.path)
  if (!loading.value) return
  try {
    const { data } = await getMyEntitlement()
    if (request !== version) return
    if (data?.code !== 200) throw new Error()
    const entitlement = data.data
    if (Number(entitlement?.status) === 1 && (Number(entitlement.remainingSeconds) > 0 ||
      Date.parse(entitlement.subscriptionEndTime) > Date.now())) wifi.value = entitlement
  } catch {
    if (request === version) serviceError.value = '服务加载失败'
  } finally {
    if (request === version) loading.value = false
  }
}

watch(() => buyer.value?.scopeKey, () => {
  switching.value = false
  menuOpen.value = false
  refreshOrders()
}, { immediate: true })
watch([() => buyer.value?.scopeKey, () => route.path], refreshService, { immediate: true })
const stop = onSessionChange(() => {
  buyer.value = getServiceIdentity()
  if (buyer.value && route.meta.tenantBound && !tenant.value) router.replace('/console')
  if (!buyer.value) router.replace({ name: 'login', query: { redirect: route.fullPath } })
})
onUnmounted(() => { version++; stop() })
provide('buyerConsole', { buyer, switching, orders, orderError, payments, refreshOrders, wifi, loading, serviceError, refreshService })
</script>

<template>
  <div v-if="buyer" class="buyer-console">
    <aside class="console-sidebar" :class="{ expanded: menuOpen }" @keydown.esc="menuOpen = false">
      <button class="console-toggle" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
        服务控制台 <ChevronDown :size="17" />
      </button>
      <strong>服务控制台</strong>
      <nav aria-label="服务控制台" @click="menuOpen = false">
        <RouterLink v-for="[path,label,icon] in pages" :key="path" :to="path">
          <component :is="icon" :size="17" />{{ label }}
        </RouterLink>
      </nav>
      <nav aria-label="位置服务" @click="menuOpen = false">
        <RouterLink to="/console/location"><MapPin :size="17" />GPS 定位</RouterLink>
      </nav>
      <nav v-if="tenant" aria-label="Wi-Fi 服务" class="wifi-links" @click="menuOpen = false">
        <small>Wi-Fi 服务</small>
        <RouterLink v-for="[path,label,icon] in wifiLinks" :key="path" :to="path">
          <component :is="icon" :size="17" />{{ label }}
        </RouterLink>
      </nav>
    </aside>
    <div class="console-content">
      <header class="console-title">
        <h1>{{ route.meta.title }}</h1>
        <BuyerContext compact :key="buyer.scopeKey" :buyer="buyer" @busy="switching = $event" />
      </header>
      <template v-if="!route.meta.tenantBound || tenant">
        <ActionConfirmDialog v-if="route.name === 'console-connections'" :key="buyer.scopeKey" />
        <RouterView :key="buyer.scopeKey" />
      </template>
    </div>
  </div>
</template>
