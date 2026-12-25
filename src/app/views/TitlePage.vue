<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import SettingsModal from '@/components/ui/SettingsModal.vue'
import { useGameStore } from '@/stores/game'

const game = useGameStore()
const router = useRouter()
const busy = ref(false)
const showSettings = ref(false)

onMounted(() => {
  game.refreshSaveInfo()
})

async function handleStart() {
  if (busy.value) {
    return
  }
  busy.value = true
  try {
    await game.startNewGame()
    await router.push(game.screenRoute)
  } finally {
    busy.value = false
  }
}

async function handleContinue() {
  if (busy.value || !game.hasSave) {
    return
  }
  busy.value = true
  try {
    const restored = await game.continueGame()
    if (restored) {
      await router.push(game.screenRoute)
    }
  } finally {
    busy.value = false
  }
}

function formatSavedAt(iso: string | null) {
  if (!iso) {
    return ''
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return date.toLocaleString('zh-CN', {
    hour12: false,
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}
</script>

<template>
  <main class="title-page">
    <div class="title-page__inner">
      <p class="title-page__case">第一案</p>
      <h1 class="title-page__name">万物告白事务所</h1>
      <p class="title-page__subtitle">《偏向你的伞》</p>
      <p class="title-page__tagline">
        同一句“不用来接我”，在不同时间里可能是完全不同的需要。
      </p>

      <nav class="title-page__menu" aria-label="主菜单">
        <button
          class="menu-button menu-button--primary"
          type="button"
          :disabled="busy"
          @click="handleStart"
        >
          开始游戏
        </button>
        <button
          class="menu-button"
          type="button"
          :disabled="busy || !game.hasSave"
          @click="handleContinue"
        >
          {{
            game.hasSave && game.savedAt
              ? `继续游戏 · ${formatSavedAt(game.savedAt)}`
              : '继续游戏 · 暂无存档'
          }}
        </button>
        <RouterLink class="menu-button" to="/archive">结局图鉴</RouterLink>
        <button class="menu-button" type="button" @click="showSettings = true">设置</button>
      </nav>

      <p class="title-page__note">
        第一案《偏向你的伞》全流程可游玩 · 六场四结局 · 部分场景美术与音效制作中
      </p>
    </div>

    <SettingsModal :open="showSettings" @close="showSettings = false" />
  </main>
</template>

<style scoped>
.title-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: var(--space-6) var(--space-4);
  background:
    radial-gradient(circle at 50% 0%, rgb(255 250 240 / 90%) 0%, transparent 60%),
    var(--color-reality-bg);
}

.title-page__inner {
  width: min(560px, 100%);
  padding: var(--space-7) var(--space-6);
  text-align: center;
  border: 1px solid var(--color-reality-border);
  border-radius: var(--radius-lg);
  background: rgb(255 255 255 / 55%);
}

.title-page__case {
  margin: 0 0 var(--space-2);
  color: var(--color-accent);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  letter-spacing: 0.3em;
}

.title-page__name {
  margin: 0;
  font-family: var(--font-serif);
  font-size: clamp(32px, 6vw, var(--font-size-2xl));
  font-weight: 600;
  letter-spacing: 0.08em;
}

.title-page__subtitle {
  margin: var(--space-2) 0 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-lg);
}

.title-page__tagline {
  max-width: 26em;
  margin: var(--space-5) auto 0;
  color: var(--color-text-secondary);
}

.title-page__menu {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-3);
  margin-top: var(--space-6);
}

.menu-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 0 var(--space-5);
  border: 1px solid var(--color-reality-border);
  border-radius: var(--radius-md);
  background: #fffdf8;
  color: var(--color-reality-text);
  font-family: var(--font-sans);
  font-size: var(--font-size-md);
  text-decoration: none;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    filter 0.2s ease;
}

.menu-button:hover:not(:disabled) {
  border-color: var(--color-accent);
}

.menu-button:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}

.menu-button--primary {
  border-color: var(--color-accent);
  background: var(--color-accent);
  color: #fff;
}

.menu-button--primary:hover:not(:disabled) {
  border-color: var(--color-accent);
  filter: brightness(0.92);
}

.menu-button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.title-page__note {
  margin: var(--space-5) 0 0;
  color: var(--color-text-secondary);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
}
</style>
