<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Layers, Menu, X } from 'lucide-vue-next'
import AccountMenu from '@/components/app/AccountMenu.vue'
import { logout } from '@/api/auth'
import { getApiErrorMessage } from '@/utils/apiError'
import { getHomePath } from '@/utils/access'
import { authDestination } from '@/utils/navigation'
import { getSessionSnapshot, isTokenExpired, onSessionChange } from '@/utils/session'
import '@/views/marketplace/portal.css'

const route = useRoute()
const router = useRouter()
const drawer = ref(null)
const signingOut = ref(false)
const signOutError = ref('')
const session = ref(getSessionSnapshot())
const loggedIn = computed(() => Boolean(session.value.token && !isTokenExpired(session.value.token)))
const workspace = computed(() => getHomePath(session.value.role, session.value.context))
const workspaceName = computed(() => session.value.context?.contextType === 'PLATFORM' ? '平台管理' : '租户工作台')
const links = [
  ['/', '首页'], ['/products', '平台自营'], ['/market', '服务市场'], ['/partner', '服务商入驻']
]
async function signOut() {
  if (signingOut.value) return
  signingOut.value = true
  signOutError.value = ''
  try {
    await logout()
    await router.replace('/login')
  } catch (error) {
    signOutError.value = getApiErrorMessage(error, '退出失败，请重试')
  } finally {
    signingOut.value = false
  }
}

watch(() => route.fullPath, () => {
  drawer.value?.close()
  signOutError.value = ''
})
const stop = onSessionChange(() => { session.value = getSessionSnapshot() })
onUnmounted(stop)
</script>

<template>
  <div class="market-layout" :class="{ 'in-console': route.meta.buyerConsole || route.meta.accountCenter }">
    <header class="cloudbar">
      <div class="shell">
        <button class="menu-trigger" aria-label="打开导航" @click="drawer.showModal()"><Menu :size="21" /></button>
        <RouterLink class="mark" to="/"><Layers :size="29" />多服务订购平台</RouterLink>
        <nav class="portal-main-nav" aria-label="主导航">
          <RouterLink v-for="[path, label] in links" :key="path" :to="path">{{ label }}</RouterLink>
        </nav>
        <div class="utilities">
          <RouterLink to="/console" :class="{ 'console-active': route.meta.buyerConsole }">控制台</RouterLink>
          <RouterLink v-if="loggedIn && workspace !== '/app/account/profile'" class="workspace" :to="workspace">{{ workspaceName }}</RouterLink>
          <slot v-if="loggedIn" name="account">
            <AccountMenu :key="route.path" account-only
              :display-name="session.nickname || session.username" :username="session.username"
              :avatar="session.avatar" :busy="signingOut" @logout="signOut" />
          </slot>
          <template v-else>
            <RouterLink :to="authDestination('login', route.fullPath)">登录</RouterLink>
            <RouterLink class="account register" :to="authDestination('register', route.fullPath)">免费注册</RouterLink>
          </template>
        </div>
      </div>
    </header>
    <dialog ref="drawer" class="portal-drawer" aria-label="网站导航" @click.self="drawer.close()">
      <nav @click="drawer.close()">
        <button aria-label="关闭导航"><X :size="22" /></button>
        <RouterLink v-for="[path, label] in links" :key="path" :to="path">{{ label }}</RouterLink>
        <RouterLink v-if="loggedIn && workspace !== '/app/account/profile'" :to="workspace">{{ workspaceName }}</RouterLink>
        <RouterLink v-if="!loggedIn" :to="authDestination('register', route.fullPath)">免费注册</RouterLink>
      </nav>
    </dialog>
    <p v-if="signOutError" class="sign-out-error" role="alert">{{ signOutError }}</p>
    <main><slot><RouterView /></slot></main>
  </div>
</template>
