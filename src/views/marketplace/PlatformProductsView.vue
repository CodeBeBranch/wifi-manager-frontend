<script setup>
import MarketCatalogView from './MarketCatalogView.vue'
import { usePlatformProducts } from './usePlatformProducts'

const { items, loading, error, load } = usePlatformProducts()
</script>

<template>
  <MarketCatalogView platform :items="items" :loading="loading" :error="error" @retry="load" />
</template>
