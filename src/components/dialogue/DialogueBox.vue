<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type {
  DialogueNode,
  MemoryNode,
  NarrationNode,
} from '@/systems/narrative/sceneLoader'
import {
  playVoiceover,
  setVoiceoverVolume,
  stopVoiceover,
} from '@/systems/audio/voiceoverPlayer'
import { useSettingsStore } from '@/stores/settings'

const props = defineProps<{
  node: DialogueNode | NarrationNode | MemoryNode
  /** 当前世界层，用于声音碎片等演出判定 */
  layer?: string
}>()

const emit = defineEmits<{
  advance: []
}>()

const settings = useSettingsStore()

const variant = computed(() => {
  if (props.node.type === 'dialogue') {
    return 'dialogue'
  }
  if (props.node.type === 'memory') {
    return 'memory'
  }
  return props.node.variant
})

/** 剧本标记为"声音碎片"的台词（direction 含"声音碎片"）：无名牌、歪斜、冷蓝 */
const isFragment = computed(() => {
  if (props.node.type !== 'dialogue') {
    return false
  }
  return Boolean(props.node.direction?.includes('声音碎片'))
})

const speakerClass = computed(() => {
  if (props.node.type !== 'dialogue') {
    return ''
  }
  if (props.node.displayName) return 'dialogue-box__speaker--guest'
  if (props.node.speaker === '阿倾') {
    return 'dialogue-box__speaker--aqing'
  }
  if (props.node.speaker === '主理人') {
    return 'dialogue-box__speaker--steward'
  }
  return 'dialogue-box__speaker--guest'
})

/** 需要打字机逐字呈现的文本；card（委托卡）多行直接整卡显示 */
const fullText = computed(() => {
  const node = props.node
  if (node.type === 'narration' && node.variant === 'card') {
    return ''
  }
  if (node.type === 'narration') {
    const lines = [node.text ?? '', ...(node.lines ?? [])].filter(Boolean)
    return lines.join('\n')
  }
  return node.text
})

const displayedText = ref('')
const typing = ref(false)
const TYPING_INTERVAL_MS = 28

let timer: ReturnType<typeof setInterval> | null = null

function clearTimer() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

function finishTyping() {
  clearTimer()
  displayedText.value = fullText.value
  typing.value = false
}

function startTyping() {
  clearTimer()
  const text = fullText.value
  if (!text) {
    displayedText.value = ''
    typing.value = false
    return
  }
  const reducedMotion =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reducedMotion) {
    displayedText.value = text
    typing.value = false
    return
  }
  displayedText.value = ''
  typing.value = true
  let index = 0
  timer = setInterval(() => {
    index += 1
    displayedText.value = text.slice(0, index)
    if (index >= text.length) {
      finishTyping()
    }
  }, TYPING_INTERVAL_MS)
}

/** 供父级（键盘/舞台点击）在两段式推进中调用：跳过打字 */
function skipTyping(): boolean {
  if (!typing.value) {
    return false
  }
  finishTyping()
  return true
}

defineExpose({ skipTyping })

watch(
  [() => props.node, fullText],
  ([node]) => {
    startTyping()
    stopVoiceover()
    if (
      node.type === 'dialogue' &&
      settings.voiceEnabled &&
      !settings.muted
    ) {
      playVoiceover(node.id, settings.voiceVolume)
    }
  },
  { immediate: true },
)

watch(
  () => [settings.voiceEnabled, settings.muted, settings.voiceVolume] as const,
  ([enabled, muted, volume]) => {
    if (!enabled || muted) {
      stopVoiceover()
    } else {
      setVoiceoverVolume(volume)
    }
  },
)

onBeforeUnmount(() => {
  clearTimer()
  stopVoiceover()
})

function handleClick() {
  if (typing.value) {
    finishTyping()
    return
  }
  emit('advance')
}
</script>

<template>
  <div
    class="dialogue-box"
    :class="[
      `dialogue-box--${variant}`,
      { 'dialogue-box--card': variant === 'card', 'dialogue-box--fragment': isFragment },
    ]"
    role="button"
    tabindex="0"
    @click.stop="handleClick"
    @keydown.enter.prevent="!$event.repeat && handleClick()"
    @keydown.space.prevent="!$event.repeat && handleClick()"
  >
    <template v-if="node.type === 'dialogue' && !isFragment">
      <p class="dialogue-box__speaker" :class="speakerClass">{{ node.displayName ?? node.speaker }}</p>
      <p v-if="node.direction" class="dialogue-box__direction">{{ node.direction }}</p>
      <p class="dialogue-box__text dialogue-box__text--line">{{ displayedText }}</p>
    </template>

    <template v-else-if="node.type === 'dialogue' && isFragment">
      <p class="dialogue-box__speaker dialogue-box__speaker--fragment">声音碎片 · {{ node.speaker }}</p>
      <p class="dialogue-box__text dialogue-box__text--fragment">{{ displayedText }}</p>
    </template>

    <template v-else-if="node.type === 'narration' && node.variant === 'card'">
      <p class="dialogue-box__card-title">{{ node.title }}</p>
      <ul class="dialogue-box__card-lines">
        <li v-for="(line, index) in node.lines ?? []" :key="index">{{ line }}</li>
      </ul>
      <p v-if="node.text" class="dialogue-box__text">{{ node.text }}</p>
    </template>

    <template v-else-if="node.type === 'narration' && node.variant === 'prop'">
      <span class="dialogue-box__prop-tag" aria-hidden="true">证物</span>
      <p v-if="node.title" class="dialogue-box__speaker dialogue-box__speaker--steward">{{ node.title }}</p>
      <p class="dialogue-box__text dialogue-box__text--prop">{{ displayedText }}</p>
    </template>

    <template v-else-if="node.type !== 'dialogue'">
      <p v-if="node.title" class="dialogue-box__speaker dialogue-box__speaker--steward">
        {{ node.title }}
      </p>
      <p class="dialogue-box__text">{{ displayedText }}</p>
    </template>

    <p class="dialogue-box__hint">
      <span class="dialogue-box__keys">Enter / 空格 · </span>{{ typing ? '点击跳过逐字显示' : '点击继续  ›' }}
    </p>
  </div>
</template>

<style scoped>
.dialogue-box {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 9px;
  flex: none;
  overflow-wrap: anywhere;
  min-height: 172px;
  padding: var(--space-5) clamp(var(--space-5), 3vw, var(--space-7)) var(--space-4);
  border: 1px solid rgb(255 255 255 / 13%);
  border-top-color: rgb(255 255 255 / 20%);
  border-radius: var(--radius-lg);
  background:
    linear-gradient(180deg, rgb(23 30 46 / 84%) 0%, rgb(13 17 27 / 86%) 100%);
  backdrop-filter: blur(14px) saturate(1.08);
  color: var(--scene-text);
  box-shadow:
    0 24px 60px rgb(0 0 0 / 52%),
    inset 0 1px 0 rgb(255 255 255 / 7%);
  cursor: pointer;
  outline: none;
  transition:
    border-color 0.2s ease,
    transform 0.2s ease;
}

.dialogue-box:hover {
  border-color: var(--scene-accent);
}

.dialogue-box:focus-visible {
  outline: 2px solid var(--scene-accent);
  outline-offset: 3px;
}

/* 说话人名牌：随文字自然排版，长名字可换行 */
.dialogue-box__speaker {
  margin: 0;
  align-self: flex-start;
  max-width: 100%;
  line-height: 1.45;
  display: inline-flex;
  align-items: center;
  padding: 3px var(--space-4);
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: 999px;
  background: rgb(12 16 26 / 94%);
  color: var(--scene-text);
  font-family: var(--font-sans);
  font-size: var(--font-size-md);
  font-weight: 600;
  letter-spacing: 0.14em;
  box-shadow: 0 8px 22px rgb(0 0 0 / 45%);
  backdrop-filter: blur(8px);
}

.dialogue-box__speaker--aqing {
  border-color: var(--scene-accent);
  color: var(--scene-accent);
}

.dialogue-box__speaker--guest {
  border-color: var(--scene-guest);
  color: var(--scene-guest);
}

.dialogue-box__speaker--fragment {
  border-style: dashed;
  color: var(--scene-muted);
  font-weight: 400;
}

/* 演出指示（原剧本 stage direction）：弱化为细竖线旁的低声提示，不与台词抢层级 */
.dialogue-box__direction {
  margin: 0;
  padding-left: 10px;
  border-left: 2px solid color-mix(in srgb, var(--scene-accent) 42%, transparent);
  color: rgb(232 236 245 / 82%);
  font-family: var(--font-sans);
  font-size: 13px;
  line-height: 1.6;
  letter-spacing: 0.03em;
}

.dialogue-box__text {
  margin: 0;
  font-family: var(--font-serif);
  font-size: var(--font-size-lg);
  line-height: 1.9;
  white-space: pre-wrap;
}

.dialogue-box__text--line {
  min-height: 54px;
  margin-top: 2px;
  font-size: clamp(18px, 1.32vw, 20px);
  font-weight: 500;
  line-height: 1.85;
}

/* 声音碎片：歪斜、冷调、无实感 */
.dialogue-box--fragment {
  border-style: dashed;
  background: color-mix(in srgb, var(--scene-surface) 40%, transparent);
}

.dialogue-box__text--fragment {
  min-height: 96px;
  margin-top: var(--space-3);
  color: var(--scene-muted);
  font-size: 21px;
  font-style: italic;
  letter-spacing: 0.14em;
  transform: skewX(-1.6deg);
  animation: fragment-drift 4s ease-in-out infinite;
}

@keyframes fragment-drift {
  0%,
  100% {
    opacity: 0.82;
    transform: skewX(-1.6deg) translateY(0);
  }

  50% {
    opacity: 0.95;
    transform: skewX(-2.2deg) translateY(-3px);
  }
}

/* 证物特写 */
.dialogue-box--prop {
  border-style: dashed;
  padding-top: 46px;
}

.dialogue-box__prop-tag {
  position: absolute;
  top: 12px;
  right: var(--space-5);
  padding: 2px var(--space-3);
  border: 1px solid var(--scene-accent);
  border-radius: 999px;
  color: var(--scene-accent);
  font-family: var(--font-sans);
  font-size: 12px;
  letter-spacing: 0.3em;
}

.dialogue-box__text--prop {
  padding: var(--space-5) 0;
  color: var(--scene-text);
  font-size: var(--font-size-xl);
  letter-spacing: 0.08em;
  text-align: center;
}

/* 委托卡 */
.dialogue-box--card {
  border-style: solid;
  border-color: var(--scene-accent);
}

.dialogue-box__card-title {
  margin: 0;
  color: var(--scene-accent);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  letter-spacing: 0.18em;
}

.dialogue-box__card-lines {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-serif);
  font-size: var(--font-size-md);
}

.dialogue-box__card-lines li:last-child {
  font-weight: 600;
}

.dialogue-box__hint {
  margin: auto 0 0;
  padding-top: var(--space-2);
  color: rgb(232 236 245 / 70%);
  font-family: var(--font-sans);
  font-size: 12px;
  letter-spacing: 0.08em;
  text-align: right;
}

.dialogue-box__speaker--steward {
  color: #ffdfa6;
  border-color: rgb(255 213 147 / 50%);
}

@media (max-width: 600px), (max-height: 500px) {
  .dialogue-box {
    min-height: 0;
    padding: 14px 16px;
    gap: 7px;
  }
  .dialogue-box--prop { padding-top: 46px; }
  .dialogue-box__speaker { font-size: 15px; padding: 3px 12px; }
  .dialogue-box__text { min-height: 0; font-size: 17px; line-height: 1.7; }
  .dialogue-box__keys { display: none; }
  .dialogue-box__hint { padding-top: 0; }
}
</style>
