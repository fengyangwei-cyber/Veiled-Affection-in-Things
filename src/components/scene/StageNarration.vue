<script setup lang="ts">
import { computed } from 'vue'
import type { NarrationNode } from '@/systems/narrative/sceneLoader'

const props = defineProps<{
  node: NarrationNode
}>()

const emit = defineEmits<{
  advance: []
}>()

/** sound_cutoff：骤停演出——文字先正常浮现，随后抖动失真 */
const cutoff = computed(() => props.node.effect === 'sound_cutoff')
</script>

<template>
  <div
    class="stage-narration"
    :class="{ 'stage-narration--cutoff': cutoff }"
    role="button"
    tabindex="0"
    @click="emit('advance')"
    @keydown.enter.prevent="emit('advance')"
    @keydown.space.prevent="emit('advance')"
  >
    <p class="stage-narration__text">{{ node.text }}</p>
  </div>
</template>

<style scoped>
.stage-narration {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  padding: var(--space-7);
  cursor: pointer;
  outline: none;
  animation: narration-in 0.9s ease both;
}

.stage-narration:focus-visible {
  outline: 2px dashed var(--scene-border);
  outline-offset: -8px;
}

.stage-narration__text {
  max-width: 34em;
  margin: 0;
  padding: var(--space-6) var(--space-7);
  border-radius: var(--radius-lg);
  background: radial-gradient(
    ellipse at center,
    rgb(5 8 14 / 62%) 0%,
    rgb(5 8 14 / 34%) 52%,
    transparent 78%
  );
  color: #ece7da;
  font-family: var(--font-serif);
  font-size: var(--font-size-lg);
  font-style: italic;
  line-height: 2.1;
  letter-spacing: 0.06em;
  text-align: center;
  text-shadow: 0 2px 18px rgb(0 0 0 / 65%);
}

/* 声音骤停：浮现后骤然抖动、失真 */
.stage-narration--cutoff .stage-narration__text {
  animation:
    narration-in 0.9s ease both,
    narration-cutoff 0.5s ease-in 1.15s both;
}

@keyframes narration-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes narration-cutoff {
  0% {
    opacity: 1;
    transform: translateY(0);
    filter: blur(0);
  }

  30% {
    opacity: 0.85;
    transform: translateY(2px) skewX(-2deg);
    filter: blur(1.5px);
  }

  60% {
    opacity: 0.6;
    transform: translateY(-1px) skewX(1.5deg);
    filter: blur(2.5px);
  }

  100% {
    opacity: 0.9;
    transform: translateY(0) skewX(0deg);
    filter: blur(0);
  }
}
</style>
