<script setup>
import { computed } from 'vue'
import { ArrowRight, Wifi, CodeXml, Box, MapPin } from 'lucide-vue-next'
import ProductGrid from './ProductGrid.vue'
import { usePlatformProducts } from './usePlatformProducts'

const { items, loading, error, load } = usePlatformProducts()
// 各种订购方式优先展示一款，其余套餐按目录顺序继续分页。
const featured = computed(() => {
  const plans = new Set()
  const first = []
  const rest = []
  for (const item of items.value) {
    if (plans.has(item.plan)) rest.push(item)
    else first.push(item)
    plans.add(item.plan)
  }
  return first.concat(rest)
})
const shortcuts = [
  [Wifi, '网络服务', 'Wi-Fi 时长与按月订阅', '/products?kind=network'],
  [CodeXml, '接口服务', '服务商 API', '/market?kind=api'],
  [Box, '配套硬件', '网络设备与配件', '/market?kind=hardware'],
  [MapPin, 'GPS 定位', '当前位置与轨迹', '/console/location']
]
</script>

<template>
  <div class="cloud-home">
    <section class="splash">
      <div class="shell">
        <img src="./network.svg" alt="" />
        <div class="pitch">
          <div class="eyebrow">云服务与设备接入</div>
          <h1>从网络接入到 <em>API 调用</em></h1>
          <div class="ctas">
            <RouterLink class="solid" to="/products">浏览自营产品 <ArrowRight :size="17" /></RouterLink>
            <RouterLink class="outline" to="/market">逛服务市场 <ArrowRight :size="17" /></RouterLink>
          </div>
        </div>
      </div>
    </section>
    <nav class="shortcuts" aria-label="按需求浏览">
      <div class="shell">
        <RouterLink v-for="[icon, title, text, path] in shortcuts" :key="path" :to="path">
          <component :is="icon" :size="29" />
          <span><strong>{{ title }}</strong><small>{{ text }}</small></span>
          <ArrowRight :size="17" />
        </RouterLink>
      </div>
    </nav>
    <section class="shell showcase">
      <div class="heading">
        <h2>平台自营</h2>
        <RouterLink to="/products">查看全部 <ArrowRight :size="17" /></RouterLink>
      </div>
      <p v-if="loading" role="status" class="none">正在加载自营产品…</p>
      <p v-else-if="error" role="alert" class="none">{{ error }}<button @click="load">重新加载</button></p>
      <ProductGrid v-else-if="featured.length" :items="featured" :page-size="4" platform />
      <p v-else class="none">暂无已上架的自营产品。</p>
    </section>
    <section class="shell showcase">
      <div class="heading">
        <h2>服务市场</h2>
        <RouterLink to="/market">查看全部 <ArrowRight :size="17" /></RouterLink>
      </div>
      <p class="none">暂无服务商商品上架。</p>
    </section>
  </div>
</template>
