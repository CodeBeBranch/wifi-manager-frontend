<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { X } from 'lucide-vue-next'
import { formatMoney } from '@/utils/billing'
import { authDestination } from '@/utils/navigation'
import { onSessionChange } from '@/utils/session'
import { createDemoOrder, getDemoBuyer, quotePrice } from './demoOrders'
import BuyerContext from './BuyerContext.vue'

const props = defineProps({ item: { type: Object, required: true }, variants: { type: Array, required: true } })
defineEmits(['choose', 'close'])
const route = useRoute()
const router = useRouter()
const pending = ref(false)
const switching = ref(false)
const error = ref('')
const buyer = ref(getDemoBuyer())
const amount = ref(typeof route.query.amount === 'string' ? route.query.amount : String(props.item.price / 100))
const price = computed(() => quotePrice(props.item, amount.value))
const stop = onSessionChange(() => {
  buyer.value = getDemoBuyer()
  error.value = ''
})
onUnmounted(stop)

async function order() {
  if (pending.value || switching.value || price.value == null) return
  if (!buyer.value || !getDemoBuyer()) {
    const target = props.item.custom
      ? router.resolve({ query: { ...route.query, amount: amount.value } }).fullPath
      : route.fullPath
    return router.push(authDestination('login', target))
  }
  pending.value = true
  try {
    createDemoOrder(props.item, amount.value, buyer.value.storageKey)
    await router.push({ name: 'market-orders' })
  } catch (cause) {
    error.value = cause.message || '模拟订单创建失败，请重试。'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="checkout">
    <header>
      <h2 id="product-title">{{ item.name }}</h2>
      <button type="button" class="dismiss" aria-label="关闭商品详情" @click="$emit('close')"><X :size="21" /></button>
    </header>
    <p>{{ item.description }}</p>
    <dl>
      <dt>提供方</dt><dd>{{ item.seller }}</dd>
      <dt>订购方式</dt><dd>{{ item.plan }}</dd>
      <template v-if="item.delivery"><dt>交付方式</dt><dd>{{ item.delivery }}</dd></template>
    </dl>
    <fieldset v-if="variants.length > 1">
      <legend>选择规格</legend>
      <div class="choices">
        <button v-for="option in variants" :key="option.id" type="button" :aria-pressed="option.id === item.id"
                :disabled="switching" @click="$emit('choose', option.id)">{{ option.name }} <b>{{ formatMoney(option.price) }}</b></button>
      </div>
    </fieldset>
    <label v-if="item.custom" class="amount">订购金额（元）
      <input v-model.trim="amount" inputmode="decimal" maxlength="12" :aria-invalid="price == null" />
      <small v-if="price != null">预计可用 {{ price * item.secondsPerCent / 3600 }} 小时</small>
      <small v-else role="alert">请输入 {{ formatMoney(item.price) }} 至 {{ formatMoney(item.maxPrice) }}，最多两位小数。</small>
    </label>
    <BuyerContext v-if="buyer" :key="buyer.storageKey" :buyer="buyer" @busy="switching = $event" />
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="ctas">
      <strong>{{ price == null ? '金额待确认' : formatMoney(price) }}</strong>
      <button type="button" class="outline" @click="$emit('close')">关闭</button>
      <button type="button" class="solid catalog-order-button" :disabled="pending || switching || price == null || buyer?.canBuy === false" @click="order">
        {{ pending ? '正在创建…' : buyer ? '创建模拟订单' : '登录后订购' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.checkout header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.dismiss { color: #62728a; padding: 4px; background: none; border: none; display: flex; }
fieldset { margin: 0 0 20px; padding: 0; border: none; min-width: 0; }
legend { margin-bottom: 10px; padding: 0; font-weight: 600; }
.choices { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.choices button, .amount input { border-radius: 5px; padding: 10px 12px; border: 1px solid var(--edge); color: inherit; background: white; text-align: left; }
.choices b { display: block; margin-top: 5px; }
.choices button:is([aria-pressed=true],:hover) { border-color: var(--blue); background: #f1f6ff; color: var(--blue); }
.amount { display: grid; gap: 7px; margin-bottom: 18px; }
.ctas { flex-wrap: wrap; border-top: 1px solid var(--edge); padding-top: 20px; }
.ctas strong { margin-right: auto; font-size: 21px; color: #c74416; }
@media(max-width: 480px) {
  .ctas strong { width: 100%; }
  .choices button { font-size: 13px; padding: 8px; }
}
</style>
