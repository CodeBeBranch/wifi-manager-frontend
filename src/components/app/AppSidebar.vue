<script setup>
import { computed } from 'vue'
import { Home, Layers, ReceiptText, X } from 'lucide-vue-next'
import { getNavigationGroups } from '@/config/navigation'
import { ROLE_USER } from '@/utils/access'
import { isPersonalContext, isPlatformContext } from '@/utils/tenant'

const props = defineProps({
  role: {
    type: Number,
    default: ROLE_USER
  },
  open: {
    type: Boolean,
    default: false
  },
  context: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['close'])

const groups = computed(() => getNavigationGroups(props.role, props.context))
</script>

<template>
  <aside :class="['app-sidebar', { open }]">
    <header class="app-sidebar-brand">
      <Layers :size="24" aria-hidden="true" />
      <div>
        <span>多服务订购平台</span>
        <strong>{{ isPlatformContext(context) ? '平台管理' : isPersonalContext(context) ? '个人中心' : '租户工作台' }}</strong>
      </div>

      <button
        class="icon-button app-sidebar-close"
        type="button"
        title="关闭导航"
        aria-label="关闭导航"
        @click="emit('close')"
      >
        <X :size="20" />
      </button>
    </header>

    <nav class="app-navigation" aria-label="主导航">
      <section v-for="group in groups" :key="group.key" class="app-nav-group">
        <h3>{{ group.label }}</h3>

        <RouterLink
          v-for="item in group.items"
          :key="item.to"
          :to="item.to"
          active-class="active"
          @click="emit('close')"
        >
          <component :is="item.icon" :size="18" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </section>
      <section class="app-nav-group">
        <h3>服务门户</h3>
        <RouterLink to="/" @click="emit('close')"><Home :size="18" />服务首页</RouterLink>
        <RouterLink v-if="isPersonalContext(context) || context?.contextType === 'TENANT'" to="/console" @click="emit('close')">
          <ReceiptText :size="18" />服务控制台
        </RouterLink>
      </section>
    </nav>
  </aside>
</template>
