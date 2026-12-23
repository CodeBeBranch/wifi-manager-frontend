<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { Camera, PencilLine, RefreshCw } from 'lucide-vue-next'
import { getMyProfile, updateMyProfile, uploadMyAvatar } from '@/api/account'
import { resolveAvatarUrl, validateAvatarFile } from '@/utils/avatar'
import { getContextRequestSnapshot, isContextEpochCurrent, parseTokenPayload } from '@/utils/session'
import { getApiErrorMessage } from '@/utils/apiError'

const emit = defineEmits(['profile-loaded'])
const userId = parseTokenPayload()?.sub
const profile = ref(null)
const nickname = ref('')
const editing = ref(false)
const nicknameInput = ref(null)
const fileInput = ref(null)
const pending = ref('')
const error = ref('')
const message = ref('')
const initials = computed(() => Array.from(profile.value?.nickname || profile.value?.username || 'U')[0].toUpperCase())

async function request(action, fallback, run, onSuccess) {
  if (pending.value) return
  error.value = ''
  message.value = ''
  if (!userId || String(parseTokenPayload()?.sub) !== String(userId)) {
    error.value = '登录状态已变更，请刷新页面'
    return
  }
  pending.value = action
  const { epoch } = getContextRequestSnapshot()
  try {
    const { data } = await run()
    if (!isContextEpochCurrent(epoch)) return
    if (data?.code !== 200 || !data.data) throw new Error(data?.message || fallback)
    onSuccess(data.data)
    emit('profile-loaded', profile.value)
  } catch (cause) {
    if (isContextEpochCurrent(epoch)) {
      error.value = cause instanceof Error && !cause.response ? cause.message : getApiErrorMessage(cause, fallback)
    }
  } finally {
    pending.value = ''
  }
}

function loadData() {
  return request('load', '个人资料加载失败', () => getMyProfile(userId), data => {
    profile.value = data
  })
}

async function editNickname() {
  nickname.value = profile.value.nickname || ''
  editing.value = true
  error.value = message.value = ''
  await nextTick()
  nicknameInput.value?.focus()
}

function cancelEdit() {
  if (pending.value) return
  editing.value = false
  error.value = ''
}

function saveProfile() {
  const value = nickname.value.trim()
  if (!value || value.length > 64) {
    error.value = !value ? '昵称不能为空' : '昵称不能超过 64 个字符'
    return
  }
  return request('save', '昵称保存失败', () => updateMyProfile(userId, { nickname: value }), data => {
    Object.assign(profile.value, data)
    editing.value = false
    message.value = '昵称已保存'
  })
}

function chooseAvatar(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  return request('avatar', '头像上传失败', () => {
    validateAvatarFile(file)
    return uploadMyAvatar(userId, file)
  }, data => {
    if (!data.url) throw new Error('头像上传结果缺少访问地址')
    profile.value.avatar = data.url
    message.value = '头像已更新'
  })
}

onMounted(loadData)
</script>

<template>
  <div class="account-stack">
    <p v-if="error" class="alert error" role="alert">{{ error }}</p>
    <p v-else-if="message" class="alert success" role="status">{{ message }}</p>
    <section class="account-block">
      <header class="account-section-head">
        <h2>基本信息</h2>
        <button class="account-btn text" :disabled="!!pending || editing" @click="loadData">
          <RefreshCw :size="15" />{{ pending === 'load' ? '刷新中…' : '刷新' }}
        </button>
      </header>
      <template v-if="profile">
        <div class="account-row picture-row">
          <span>头像</span>
          <div class="portrait">
            <img v-if="profile.avatar" :src="resolveAvatarUrl(profile.avatar)" alt="当前头像" />
            <span v-else>{{ initials }}</span>
          </div>
          <input ref="fileInput" hidden type="file" aria-label="上传头像" accept="image/jpeg,image/png,image/gif,image/webp" :disabled="!!pending || editing" @change="chooseAvatar" />
          <button class="account-btn" :disabled="!!pending || editing" @click="fileInput.click()">
            <Camera :size="16" />{{ pending === 'avatar' ? '上传中…' : '更换头像' }}
          </button>
        </div>
        <div class="account-row"><span>用户名</span><strong>{{ profile.username }}</strong></div>
        <form v-if="editing" class="account-row nickname-editor" @submit.prevent="saveProfile" @keydown.esc="cancelEdit">
          <label for="nickname">昵称</label>
          <input id="nickname" ref="nicknameInput" v-model="nickname" maxlength="64" autocomplete="nickname" :disabled="!!pending" />
          <div class="edit-actions">
            <button type="submit" class="account-btn primary" :disabled="!!pending">{{ pending ? '保存中…' : '保存' }}</button>
            <button type="button" class="account-btn" :disabled="!!pending" @click="cancelEdit">取消</button>
          </div>
        </form>
        <div v-else class="account-row">
          <span>昵称</span><strong>{{ profile.nickname || '未设置' }}</strong>
          <button class="account-btn text" :disabled="!!pending" @click="editNickname"><PencilLine :size="15" />修改昵称</button>
        </div>
      </template>
    </section>
    <section v-if="profile" class="account-block">
      <header class="account-section-head"><h2>联系方式</h2></header>
      <div class="account-row"><span>绑定邮箱</span><strong>{{ profile.email || '未绑定' }}</strong></div>
      <div class="account-row"><span>绑定手机</span><strong>{{ profile.phone || '未绑定' }}</strong></div>
    </section>
  </div>
</template>

<style scoped>
.picture-row { padding-block: 22px; }
.portrait { display: flex; }
.portrait > * { width: 68px; height: 68px; border-radius: 50%; object-fit: cover; display: grid; place-items: center; background: #e6f0ff; color: var(--blue); font-size: 26px; font-weight: 600; }
.nickname-editor input { max-width: 420px; margin-right: auto; }
.edit-actions { display: flex; gap: 8px; }
@media(max-width: 640px) {
  .nickname-editor { flex-wrap: wrap; }
  .edit-actions { width: 100%; justify-content: flex-end; }
  .portrait > * { width: 52px; height: 52px; font-size: 21px; }
}
</style>
