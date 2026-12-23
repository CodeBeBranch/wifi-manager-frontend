<script setup>
import { inject } from 'vue'
import { Boxes, RefreshCw, Wifi } from 'lucide-vue-next'
import { entitlementModeLabel, formatDateTime, formatDuration } from '@/utils/billing'

const { wifi, loading, serviceError, refreshService } = inject('buyerConsole')
</script>

<template>
  <section class="console-panel">
    <header class="service-toolbar">
      <h2>服务实例</h2>
      <button v-if="wifi || serviceError" :disabled="loading" @click="refreshService"><RefreshCw :size="15" />刷新</button>
    </header>
    <p v-if="loading" class="console-empty" role="status">加载中…</p>
    <p v-else-if="serviceError" class="console-empty" role="alert">{{ serviceError }}</p>
    <article v-else-if="wifi" class="service-instance">
      <strong><Wifi :size="20" />Wi-Fi 网络</strong><span>{{ entitlementModeLabel(wifi.mode) }}</span>
      <span v-if="wifi.mode === 'SUBSCRIPTION'">到期 {{ formatDateTime(wifi.subscriptionEndTime) }}</span>
      <span v-else>剩余 {{ formatDuration(wifi.remainingSeconds) }}</span>
      <RouterLink to="/app/entitlements">查看权益</RouterLink>
    </article>
    <div v-else class="console-empty market-service-empty"><Boxes :size="32" />暂无已开通服务</div>
  </section>
</template>
