<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type {
  DialogueNode,
  MemoryNode,
  NarrationNode,
} from '@/systems/narrative/sceneLoader'

const props = defineProps<{
  node: DialogueNode | NarrationNode | MemoryNode
  /** 当前世界层，用于声音碎片等演出判定 */
  layer?: string
}>()

const emit = defineEmits<{
  advance: []
}>()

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
    return node.text ?? ''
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

watch(() => props.node, startTyping, { immediate: true })

onBeforeUnmount(clearTimer)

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
    @click="handleClick"
    @keydown.enter.prevent="handleClick"
    @keydown.space.prevent="handleClick"
  >
    <template v-if="node.type === 'dialogue' && !isFragment">
      <p class="dialogue-box__speaker" :class="speakerClass">{{ node.speaker }}</p>
      <p v-if="node.direction" class="dialogue-box__direction">◈ {{ node.direction }}</p>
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
      {{ typing ? '点击跳过' : '点击或按 Enter / 空格继续' }}
    </p>
  </div>
</template>

<style scoped>
.dialogue-box {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-height: 230px;
  padding: var(--space-6);
  border: 1px solid var(--scene-border);
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--scene-surface) 84%, transparent);
  backdrop-filter: blur(6px);
  color: var(--scene-text);
  box-shadow: var(--scene-card-shadow);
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

/* 说话人名牌：浮出对话框上沿 */
.dialogue-box__speaker {
  position: absolute;
  top: -16px;
  left: var(--space-5);
  display: inline-flex;
  align-items: center;
  padding: 2px var(--space-4);
  border: 1px solid var(--scene-border);
  border-radius: 999px;
  background: var(--scene-surface);
  color: var(--scene-text);
  font-family: var(--font-sans);
  font-size: var(--font-size-md);
  font-weight: 600;
  letter-spacing: 0.14em;
  box-shadow: 0 6px 16px rgb(33 33 33 / 12%);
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

/* 演出指示（原剧本 stage direction） */
.dialogue-box__direction {
  margin: var(--space-2) 0 calc(-1 * var(--space-2));
  color: var(--scene-muted);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  font-style: italic;
  letter-spacing: 0.02em;
}

.dialogue-box__text {
  margin: 0;
  font-family: var(--font-serif);
  font-size: var(--font-size-lg);
  line-height: 1.9;
  white-space: pre-wrap;
}

.dialogue-box__text--line {
  min-height: 96px;
  margin-top: var(--space-3);
  font-size: 22px;
  font-weight: 500;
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
}

.dialogue-box__prop-tag {
  position: absolute;
  top: -12px;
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
  padding-top: var(--space-3);
  color: var(--scene-muted);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  text-align: right;
}
</style>
