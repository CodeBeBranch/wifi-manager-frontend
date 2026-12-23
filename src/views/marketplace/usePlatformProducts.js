import { onMounted, ref } from 'vue'
import { getProducts } from '@/api/entitlements'
import { formatMoney } from '@/utils/billing'

// 现有公开目录只有平台的网络产品；服务商商品有独立来源。
function toNetworkOffer(product) {
  const custom = product.customAmountAllowed
  const monthly = product.entitlementMode === 'SUBSCRIPTION'
  const plan = custom ? '自定义时长' : monthly ? '按月订阅' : '固定时长'
  const description = custom
    ? `按金额换算上网时长，可选 ${formatMoney(product.minAmountCents)} 至 ${formatMoney(product.maxAmountCents)}，每元可用 ${product.secondsPerCent * 100 / 3600} 小时。`
    : monthly
      ? `开通 ${product.grantMonths} 个月的 Wi-Fi 网络服务，适合持续使用网络的用户。`
      : `包含 ${product.grantSeconds / 3600} 小时的 Wi-Fi 上网时长，按实际连接时间使用。`
  return {
    id: product.productCode,
    name: product.name,
    seller: '平台自营',
    category: 'network',
    plan,
    description,
    price: custom ? product.minAmountCents : product.amountCents,
    custom,
    maxPrice: custom ? product.maxAmountCents : undefined,
    secondsPerCent: custom ? product.secondsPerCent : undefined
  }
}

export function usePlatformProducts() {
  const items = ref([])
  const loading = ref(true)
  const error = ref('')
  async function load() {
    loading.value = true
    error.value = ''
    try {
      const { data } = await getProducts()
      if (!Array.isArray(data?.data)) throw new Error('目录响应无效')
      items.value = data.data.map(toNetworkOffer)
    } catch {
      error.value = '自营产品暂时无法加载，请稍后重试。'
    } finally {
      loading.value = false
    }
  }
  onMounted(load)
  return { items, loading, error, load }
}
