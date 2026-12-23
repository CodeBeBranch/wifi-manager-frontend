<script setup>
import { computed, inject } from 'vue'
import { ArrowUpRight, Boxes, Clock3, CodeXml, KeyRound, MapPin, PackageCheck, ReceiptText, Box, UserRound, Wifi } from 'lucide-vue-next'
import { getNavigationGroups } from '@/config/navigation'
import { isTenantWorkspaceContext } from '@/utils/tenant'

const { buyer, orders, orderError, wifi, loading, serviceError } = inject('buyerConsole')
const summary = computed(() => [
  ['我的订单', orderError.value ? '—' : orders.value.length, '/market/orders', ReceiptText],
  ['待支付', orderError.value ? '—' : orders.value.filter(row => row.status === 'PENDING_PAYMENT').length, '/market/orders?status=PENDING_PAYMENT', Clock3],
  ['待交付', orderError.value ? '—' : orders.value.filter(row => row.status === 'PAID').length, '/market/orders?status=PAID', PackageCheck],
  ['已开通服务', loading.value || serviceError.value ? '—' : Number(Boolean(wifi.value)), '/market/services', Boxes]
])
const tenant = computed(() => isTenantWorkspaceContext(buyer.value.context))
const workspace = computed(() => getNavigationGroups(buyer.value.role, buyer.value.context)
  .filter(group => group.key !== 'personal')
  .flatMap(group => group.items))
</script>

<template>
  <div class="console-overview">
    <div class="summary-links">
      <RouterLink v-for="[label, value, path, icon] in summary" :key="label" :to="path" :aria-label="label">
        <span><component :is="icon" :size="18" />{{ label }}</span>
        <b>{{ value }}</b><ArrowUpRight class="jump" :size="17" />
      </RouterLink>
    </div>
    <section class="console-panel">
      <h2>常用服务</h2>
      <div class="feature-links">
        <RouterLink to="/console/location"><MapPin />GPS 定位</RouterLink>
        <RouterLink v-if="tenant" to="/console/connections"><Wifi />我的连接</RouterLink>
        <RouterLink v-else to="/products?kind=network"><Wifi />网络服务</RouterLink>
        <RouterLink to="/market?kind=api"><CodeXml />接口服务</RouterLink>
        <RouterLink to="/market?kind=hardware"><Box />配套硬件</RouterLink>
      </div>
    </section>
    <section v-if="workspace.length" class="console-panel">
      <h2>{{ tenant ? '租户工作台' : '平台管理' }}</h2>
      <div class="feature-links">
        <RouterLink v-for="item in workspace" :key="item.to" :to="item.to"><component :is="item.icon" />{{ item.label }}</RouterLink>
      </div>
    </section>
    <section class="console-panel">
      <h2>账号管理</h2>
      <div class="feature-links">
        <RouterLink to="/app/account/profile"><UserRound />我的资料</RouterLink>
        <RouterLink to="/app/account/security"><KeyRound />账号安全</RouterLink>
      </div>
    </section>
  </div>
</template>
