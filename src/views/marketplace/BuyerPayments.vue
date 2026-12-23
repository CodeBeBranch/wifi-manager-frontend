<script setup>
import { computed, inject, ref } from 'vue'
import { CreditCard } from 'lucide-vue-next'
import { formatMoney } from '@/utils/billing'

const { payments, orderError } = inject('buyerConsole')
const page = ref(1)
const visible = computed(() => payments.value.slice((page.value - 1) * 8, page.value * 8))
</script>

<template>
  <section class="console-panel">
    <h2>支付流水</h2>
    <p v-if="orderError" role="alert">{{ orderError }}</p>
    <div v-else-if="!payments.length" class="console-empty"><CreditCard :size="32" />暂无支付记录</div>
    <article v-for="row in visible" :key="row.id" class="service-instance">
      <div><strong>{{ row.name }}</strong><small>{{ row.orderNo }}</small></div>
      <time>{{ new Date(row.time).toLocaleString('zh-CN', { hour12: false }) }}</time>
      <b>{{ formatMoney(row.price) }}</b>
      <span :class="row.result === 'success' ? 'success-text' : 'failed-text'">{{ row.result === 'success' ? '支付成功' : '支付失败' }}</span>
    </article>
    <div v-if="payments.length > 8" class="service-toolbar">
      <button :disabled="page === 1" @click="page--">上一页</button>{{ page }} / {{ Math.ceil(payments.length / 8) }}
      <button :disabled="page * 8 >= payments.length" @click="page++">下一页</button>
    </div>
  </section>
</template>
