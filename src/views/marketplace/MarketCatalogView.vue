<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Search } from 'lucide-vue-next'
import ProductGrid from './ProductGrid.vue'

const props = defineProps({
  items: { type: Array, default: () => [] },
  platform: Boolean,
  loading: Boolean,
  error: { type: String, default: '' }
})
defineEmits(['retry'])
const route = useRoute()
const router = useRouter()
const results = ref(null)
const categories = { all: '全部', api: '接口服务', network: '网络服务', hardware: '配套硬件' }
const sellers = computed(() => [...new Set(props.items.map(item => item.seller))])
const deliveries = computed(() => [...new Set(props.items.map(item => item.delivery).filter(Boolean))])
const category = computed(() => Object.hasOwn(categories, route.query.kind) ? route.query.kind : 'all')
const keyword = computed(() => String(route.query.q || ''))

function filter(key, value) {
  router.replace({ query: { ...route.query, [key]: value || undefined, page: undefined, product: undefined } })
}
const filteredItems = computed(() => {
  const search = keyword.value.trim().toLowerCase()
  const { seller, delivery, sort } = route.query
  const rows = props.items.filter(item =>
    (category.value === 'all' || item.category === category.value)
    && (props.platform || !seller || item.seller === seller)
    && (props.platform || !delivery || item.delivery === delivery)
    && [item.name, item.seller, item.description, item.plan].some(value => value?.toLowerCase().includes(search))
  )
  if (sort === 'asc' || sort === 'desc') {
    rows.sort((a, b) => (a.price - b.price) * (sort === 'asc' ? 1 : -1))
  }
  return rows
})
</script>

<template>
  <div class="store" :class="platform ? 'products' : 'market'">
    <section class="store-banner">
      <div class="shell">
        <div>
          <h1>{{ platform ? '平台自营' : '服务市场' }}</h1>
        </div>
        <form id="search-form" role="search" @submit.prevent="results?.focus()">
          <Search :size="19" />
          <input type="search" aria-label="搜索商品" :value="keyword" @input="filter('q', $event.target.value)"
                 :placeholder="platform ? '搜索自营产品' : '搜索服务、硬件或服务商'" />
          <button>搜索</button>
        </form>
      </div>
    </section>
    <div class="shell">
      <div class="refine">
        <div id="categories" role="group" aria-label="产品分类">
          <button v-for="(label, id) in categories" :key="id" :aria-pressed="category === id"
                  @click="filter('kind', id === 'all' ? '' : id)">{{ label }}</button>
        </div>
        <div class="facets">
          <template v-if="!platform">
            <select aria-label="选择服务商" :value="route.query.seller || ''" @change="filter('seller', $event.target.value)">
              <option value="">全部服务商</option><option v-for="seller in sellers" :key="seller">{{ seller }}</option>
            </select>
            <select aria-label="选择交付方式" :value="route.query.delivery || ''" @change="filter('delivery', $event.target.value)">
              <option value="">全部交付方式</option><option v-for="mode in deliveries" :key="mode">{{ mode }}</option>
            </select>
          </template>
          <button @click="router.replace({ path: route.path })">重置筛选</button>
        </div>
      </div>
      <div class="result-bar">
        <span id="total" role="status">{{ loading ? '加载中…' : error ? '加载失败' : `共 ${filteredItems.length} 件商品` }}</span>
        <select aria-label="价格排序" :value="route.query.sort || ''" @change="filter('sort', $event.target.value)">
          <option value="">默认排序</option><option value="asc">价格从低到高</option><option value="desc">价格从高到低</option>
        </select>
      </div>
      <section ref="results" aria-label="商品列表" tabindex="-1">
        <p v-if="error" class="none" role="alert">{{ error }}<button @click="$emit('retry')">重新加载</button></p>
        <ProductGrid v-else-if="filteredItems.length" :items="filteredItems" :platform="platform" />
        <p v-else-if="!loading" class="none catalog-empty">{{ items.length ? '暂无匹配商品' : '暂无已上架的服务。' }}</p>
      </section>
    </div>
  </div>
</template>
