<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, Box, CalendarDays, ChevronLeft, ChevronRight, Clock3, CodeXml, SlidersHorizontal, Store, Wifi } from 'lucide-vue-next'
import { formatMoney } from '@/utils/billing'
import ProductCheckout from './ProductCheckout.vue'

const props = defineProps({
  items: { type: Array, required: true },
  pageSize: { type: Number, default: 8 },
  platform: Boolean
})
const categoryIcons = { api: CodeXml, hardware: Box, network: Wifi }
const planIcons = { 固定时长: Clock3, 按月订阅: CalendarDays, 自定义时长: SlidersHorizontal }
const route = useRoute()
const router = useRouter()
const grid = ref(null)
const pageCount = computed(() => Math.max(1, Math.ceil(props.items.length / props.pageSize)))
const page = computed(() => {
  const requested = Number(route.query.page)
  return Number.isInteger(requested) && requested > 0 ? Math.min(requested, pageCount.value) : 1
})
const pages = computed(() => {
  const count = Math.min(5, pageCount.value)
  const start = Math.max(1, Math.min(page.value - 2, pageCount.value - count + 1))
  return Array.from({ length: count }, (_, index) => start + index)
})
const visibleItems = computed(() => {
  const start = (page.value - 1) * props.pageSize
  return props.items.slice(start, start + props.pageSize)
})

function changePage(number) {
  if (number === page.value || number < 1 || number > pageCount.value) return
  router.replace({ query: { ...route.query, page: number === 1 ? undefined : number, product: undefined } })
}

watch(() => visibleItems.value[0]?.id, () => {
  grid.value.scrollLeft = 0
}, { flush: 'post' })
watch(page, () => {
  if (grid.value.getBoundingClientRect().top < 0) grid.value.scrollIntoView({ block: 'start' })
}, { flush: 'post' })

const selected = computed(() => props.items.find(item => String(item.id) === route.query.product))
const details = ref(null)
const variants = computed(() => {
  const item = selected.value
  if (!props.platform || item?.category !== 'network' || item.custom) return []
  return props.items.filter(row => row.category === item.category && row.plan === item.plan && row.seller === item.seller)
})

// 地址保留商品和筛选条件。登录返回只恢复详情，不自动提交订单。
watch([selected, details], ([item]) => {
  if (!item) details.value?.close()
  else if (!details.value?.open) details.value?.showModal()
}, { flush: 'post' })

function open(product) {
  router.push({ query: { ...route.query, product: String(product.id) } })
}
function close() {
  router.replace({ query: { ...route.query, product: undefined, amount: undefined } })
}
function chooseVariant(id) {
  router.replace({ query: { ...route.query, product: String(id) } })
}
</script>

<template>
  <div ref="grid" class="offers">
    <button v-for="item in visibleItems" :key="item.id" type="button" class="offer" :class="item.category"
            :aria-label="`查看详情：${item.name}`" @click="open(item)">
      <span class="offer-head">
        <span class="symbol"><component :is="planIcons[item.plan] || categoryIcons[item.category] || Box" :size="25" /></span>
        <strong>{{ item.name }}</strong>
      </span>
      <span v-if="!platform" class="seller"><Store :size="15" />{{ item.seller }}<span v-if="item.delivery">{{ item.delivery }}</span></span>
      <span class="brief">{{ item.description }}</span>
      <span class="offer-foot">
        <b v-if="item.price != null">{{ formatMoney(item.price) }}{{ item.custom ? ' 起' : '' }}</b>
        <small>{{ item.plan }}</small><span class="go">查看详情 <ArrowRight :size="17" /></span>
      </span>
    </button>
  </div>
  <nav v-if="pageCount > 1" class="offer-pages" aria-label="商品分页">
    <button type="button" aria-label="上一页" :disabled="page === 1" @click="changePage(page - 1)">
      <ChevronLeft :size="17" />
    </button>
    <button v-for="number in pages" :key="number" type="button" :aria-label="`第 ${number} 页`"
            :aria-current="number === page ? 'page' : undefined" @click="changePage(number)">
      {{ number }}
    </button>
    <button type="button" aria-label="下一页" :disabled="page === pageCount" @click="changePage(page + 1)">
      <ChevronRight :size="17" />
    </button>
  </nav>
  <dialog ref="details" class="product-dialog" aria-labelledby="product-title" @cancel.prevent="close">
    <ProductCheckout v-if="selected" :key="selected.id" :item="selected" :variants="variants"
                     @choose="chooseVariant" @close="close" />
  </dialog>
</template>
