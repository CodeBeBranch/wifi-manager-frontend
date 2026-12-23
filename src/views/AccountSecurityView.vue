<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { KeyRound, X } from 'lucide-vue-next'
import {
  getSocialIdentities,
  requestMyAccountPurge,
  unbindSocialIdentity
} from '@/api/account'
import { getOAuthProviders, startOAuthBind } from '@/api/auth'
import {
  getOAuthProvider,
  mergeOAuthAvailability
} from '@/config/oauth'
import { getApiErrorMessage } from '@/utils/apiError'
import { getStoredRole, getToken, parseTokenPayload } from '@/utils/session'
import { ROLE_SUPER_ADMIN, normalizeRole } from '@/utils/access'
import { requestActionDialog } from '@/composables/useActionDialog'

const identities = ref([])
const loading = ref(false)
const loadError = ref('')
const message = ref('')
const messageType = ref('success')
const bindLoadingProvider = ref('')
const oauthProviders = ref(mergeOAuthAvailability([]))
const unbindTarget = ref(null)
const unbinding = ref(false)
const modalMessage = ref('')
const purgeSubmitting = ref(false)

let viewActive = true

const userId = computed(() => parseTokenPayload()?.sub || '')
const canRequestPurge = computed(() => normalizeRole(getStoredRole()) !== ROLE_SUPER_ADMIN)

const busy = computed(() => (
  loading.value
  || Boolean(bindLoadingProvider.value)
  || unbinding.value
  || purgeSubmitting.value
))

const boundProviders = computed(() => new Set(
  identities.value.map((item) => String(item.provider || '').toLowerCase())
))

function isProviderBound(provider) {
  return boundProviders.value.has(provider)
}

const availableProviders = computed(() => oauthProviders.value.filter(provider => !isProviderBound(provider.code)))

function providerLabel(provider) {
  return getOAuthProvider(provider)?.label || provider || '未知来源'
}

function identityName(identity) {
  return identity.displayName
    || identity.providerUsername
    || '未提供昵称'
}

function formatTime(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ')
}

function showMessage(text, type = 'error') {
  message.value = text
  messageType.value = type
}

async function loadIdentities() {
  if (busy.value) return

  if (!userId.value) {
    loadError.value = '当前登录凭证缺少用户 ID，请重新登录'
    identities.value = []
    return
  }

  loading.value = true
  loadError.value = ''
  message.value = ''

  try {
    const { data } = await getSocialIdentities(userId.value)

    if (data?.code !== 200 || !Array.isArray(data.data)) {
      identities.value = []
      loadError.value = data?.message || '社交身份加载失败'
      return
    }

    identities.value = data.data
  } catch (error) {
    identities.value = []
    loadError.value = getApiErrorMessage(error, '社交身份加载失败')
  } finally {
    loading.value = false
  }
}

async function loadOAuthProviders() {
  try {
    const { data } = await getOAuthProviders()
    oauthProviders.value = data?.code === 200
      ? mergeOAuthAvailability(data.data)
      : mergeOAuthAvailability([])
  } catch {
    oauthProviders.value = mergeOAuthAvailability([])
  }
}

async function startBinding(provider) {
  if (
    busy.value
    || loadError.value
    || isProviderBound(provider.code)
    || !provider.configured
  ) {
    return
  }

  const tokenAtStart = getToken()

  if (!tokenAtStart || !userId.value) {
    showMessage('登录状态无效，请重新登录')
    return
  }

  bindLoadingProvider.value = provider.code
  message.value = ''
  let redirecting = false

  try {
    const returnUri =
      `${window.location.origin}/oauth-complete/${provider.code}`

    const { data } = await startOAuthBind(
      provider.code,
      returnUri
    )

    if (!viewActive) return

    const authorizationUrl = data?.data?.authorizationUrl

    if (data?.code !== 200 || !authorizationUrl) {
      showMessage(
        data?.message || `${provider.label} 绑定暂不可用`
      )
      return
    }

    // 请求过程中如果其他标签页切换了账号，禁止继续绑定。
    if (getToken() !== tokenAtStart) {
      showMessage('登录账号已经发生变化，请刷新后重新操作')
      return
    }

    window.location.assign(authorizationUrl)
    redirecting = true
  } catch (error) {
    if (!viewActive) return

    showMessage(
      getApiErrorMessage(
        error,
        `${provider.label} 身份绑定发起失败`
      )
    )
  } finally {
    if (viewActive && !redirecting) {
      bindLoadingProvider.value = ''
    }
  }
}

function openUnbind(identity) {
  if (busy.value) return

  modalMessage.value = ''
  unbindTarget.value = identity
}

function closeUnbind() {
  if (unbinding.value) return

  modalMessage.value = ''
  unbindTarget.value = null
}

async function confirmUnbind() {
  const identity = unbindTarget.value

  if (
    unbinding.value
    || !identity?.identityId
    || !userId.value
  ) {
    return
  }

  unbinding.value = true
  modalMessage.value = ''

  try {
    const { data } = await unbindSocialIdentity(
      userId.value,
      identity.identityId
    )

    if (data?.code !== 200) {
      modalMessage.value = data?.message || '社交身份解绑失败'
      return
    }

    identities.value = identities.value.filter(
      (item) => item.identityId !== identity.identityId
    )

    unbindTarget.value = null
    showMessage(
      data.message || `${providerLabel(identity.provider)} 身份解绑成功`,
      'success'
    )
  } catch (error) {
    modalMessage.value = getApiErrorMessage(
      error,
      '社交身份解绑失败'
    )
  } finally {
    unbinding.value = false
  }
}

async function requestAccountPurge() {
  if (busy.value || !userId.value) return
  const result = await requestActionDialog({
    title: '申请彻底删除账号',
    message: '该申请将进入敏感操作审批。通过后账号及相关数据会被彻底删除，无法恢复。',
    confirmLabel: '提交删除申请',
    inputLabel: '申请原因',
    inputPlaceholder: '请说明删除原因',
    inputRequired: true,
    tone: 'danger'
  })
  if (!result.confirmed) return

  purgeSubmitting.value = true
  try {
    const { data } = await requestMyAccountPurge(userId.value, { reason: result.value })
    if (data?.code !== 200) throw new Error(data?.message || '删除申请提交失败')
    showMessage(data.message || '账号删除申请已提交', 'success')
  } catch (error) {
    showMessage(error instanceof Error && !error.response
      ? error.message
      : getApiErrorMessage(error, '删除申请提交失败'))
  } finally {
    purgeSubmitting.value = false
  }
}

onMounted(() => {
  loadIdentities()
  loadOAuthProviders()
})

onBeforeUnmount(() => {
  viewActive = false
})
</script>

<template>
  <section class="account-stack">
    <p v-if="message" :class="['alert', messageType]" aria-live="polite">{{ message }}</p>
    <section class="account-block">
      <header class="account-section-head"><h2>登录安全</h2></header>
      <div class="account-row password-row">
        <span>登录密码</span>
        <RouterLink class="account-btn text" to="/app/account/change-password"><KeyRound :size="16" />修改密码</RouterLink>
      </div>
    </section>
    <section class="account-block">
      <header class="account-section-head">
        <h2>第三方账号</h2>
        <button type="button" class="account-btn text" :disabled="busy" @click="loadIdentities">{{ loading ? '刷新中…' : '刷新' }}</button>
      </header>
      <p v-if="loadError" class="alert error" role="alert">{{ loadError }}</p>
      <template v-else-if="!loading">
        <div v-for="identity in identities" :key="identity.identityId" class="account-row bound-id">
          <span>{{ providerLabel(identity.provider) }}</span>
          <div>
            <strong>{{ identityName(identity) }}</strong>
            <p v-if="identity.email">{{ identity.email }}{{ identity.emailVerified ? '（已验证）' : '' }}</p>
            <p>绑定时间 {{ formatTime(identity.bindTime) }} · 最近登录 {{ formatTime(identity.lastLoginTime) }}</p>
          </div>
          <button class="account-btn remove" type="button" :disabled="busy" @click="openUnbind(identity)">解绑</button>
        </div>
        <div v-for="provider in availableProviders" :key="provider.code" class="account-row">
          <span class="provider-label"><img :src="provider.logo" alt="" />{{ provider.label }}</span>
          <span>未绑定</span>
          <button type="button" class="account-btn text" :disabled="busy || !provider.configured" @click="startBinding(provider)">
            {{ bindLoadingProvider === provider.code ? '跳转中…' : provider.configured ? '绑定' : '暂未开放' }}
          </button>
        </div>
      </template>
    </section>
    <section v-if="canRequestPurge" class="account-block account-danger">
      <div><h2>删除账号</h2><p>审批通过后，账号及相关数据将被永久删除。</p></div>
      <button class="account-btn remove" type="button" :disabled="busy" @click="requestAccountPurge">{{ purgeSubmitting ? '提交中…' : '申请删除' }}</button>
    </section>

    <div
      v-if="unbindTarget"
      class="modal-backdrop"
      @click.self="closeUnbind"
    >
      <section
        class="modal-panel glass-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="unbind-title"
      >
        <header class="modal-header">
          <h3 id="unbind-title">确认解绑社交身份</h3>

          <button
            type="button"
            class="account-btn text"
            title="关闭"
            aria-label="关闭"
            :disabled="unbinding"
            @click="closeUnbind"
          >
            <X :size="20" />
          </button>
        </header>

        <p>
          即将解绑
          <strong>{{ providerLabel(unbindTarget.provider) }}</strong>
          身份“{{ identityName(unbindTarget) }}”。
        </p>

        <p>
          如果当前账号没有邮箱、手机号或其他登录身份，后端会拒绝解绑最后一个社交身份。
        </p>

        <p
          v-if="modalMessage"
          class="alert error modal-alert"
          aria-live="polite"
        >
          {{ modalMessage }}
        </p>

        <div class="action-cell">
          <button
            type="button"
            class="account-btn"
            :disabled="unbinding"
            @click="closeUnbind"
          >
            取消
          </button>

          <button
            type="button"
            class="account-btn remove"
            :disabled="unbinding"
            @click="confirmUnbind"
          >
            {{ unbinding ? '解绑中...' : '确认解绑' }}
          </button>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.password-row .account-btn { flex: none; }
.provider-label { display: flex; gap: 9px; align-items: center; white-space: nowrap; }
@media(max-width: 640px) {
  .account-row .provider-label { flex-basis: 82px; gap: 6px; }
}
.provider-label img { width: 20px; height: 20px; }
.bound-id p { color: var(--wm-muted); font-size: 13px; }
.modal-panel { background: white; color: var(--dark); border-color: var(--edge); }
.modal-panel p { color: var(--wm-text-soft); }
</style>
