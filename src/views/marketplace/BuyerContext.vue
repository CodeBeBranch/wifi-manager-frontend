<script setup>
import { ref } from 'vue'
import { Building2, UserRound } from 'lucide-vue-next'
import { getMyTenants, returnPersonalContext, switchTenantContext } from '@/api/tenants'
import { getContextRequestSnapshot, isContextEpochCurrent, setSession } from '@/utils/session'
import { ROLE_USER } from '@/utils/access'
import { getServiceIdentity } from '@/utils/serviceIdentity'

const props = defineProps({ compact: Boolean, buyer: { type: Object, required: true } })
const emit = defineEmits(['busy'])
const tenants = ref([])
const expanded = ref(false)
const busy = ref(false)
const error = ref('')

async function run(action, loadList = false) {
  if (busy.value || props.buyer.scopeKey !== getServiceIdentity()?.scopeKey) return
  const { epoch } = getContextRequestSnapshot()
  busy.value = true
  emit('busy', true)
  error.value = ''
  try {
    const { data } = await action()
    if (!isContextEpochCurrent(epoch)) return
    if (data?.code !== 200) throw new Error()
    if (loadList) {
      if (!Array.isArray(data.data)) throw new Error()
      tenants.value = data.data.filter(row => (row.status || row.tenantStatus) === 'ACTIVE'
        && String(row.tenantId) !== String(props.buyer.context?.tenantId))
      expanded.value = true
    } else {
      const auth = data.data
      if (!auth?.token || !auth.context) throw new Error()
      expanded.value = false
      setSession(auth, {}, 'context')
    }
  } catch {
    if (isContextEpochCurrent(epoch)) error.value = '无法加载或切换购买主体，请重试。'
  } finally {
    busy.value = false
    emit('busy', false)
  }
}
</script>

<template>
  <div class="buyer-box">
    <div class="buyer-line">
      <component :is="buyer.context?.tenantCode ? Building2 : UserRound" :size="17" />
      <span v-if="!compact">购买主体</span><strong>{{ compact || buyer.canBuy ? buyer.label : '管理身份不可订购' }}</strong>
      <button v-if="buyer.canBuy" type="button" :disabled="busy" :aria-expanded="expanded"
              @click="expanded ? expanded = false : run(getMyTenants, true)">{{ busy ? '处理中…' : expanded ? '收起' : '切换' }}</button>
    </div>
    <div v-if="expanded" class="buyer-options">
      <button v-if="buyer.context?.contextType === 'TENANT' && Number(buyer.role) === ROLE_USER"
              type="button" :disabled="busy" @click="run(returnPersonalContext)">切回个人空间</button>
      <button v-for="row in tenants" :key="row.tenantId" type="button" :disabled="busy"
              @click="run(() => switchTenantContext(row.tenantId))">{{ row.name || row.tenantName || row.tenantCode }}</button>
      <small v-if="!tenants.length">暂无其他可用组织</small>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.buyer-box { min-width: 0; overflow-wrap: anywhere; }
.buyer-line { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
.buyer-line span, .buyer-options small { color: #556882; }
.buyer-box button { background: none; color: var(--blue); border: none; padding: 4px; box-shadow: none; }
.buyer-box button:hover { text-decoration: underline; }
.buyer-options { display: grid; justify-items: start; gap: 6px; max-height: 160px; overflow: auto; padding-top: 10px; }
.buyer-box [role=alert] { color: #ae2121; }
</style>
