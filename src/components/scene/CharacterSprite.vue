<script setup lang="ts">
import charAqing from '@assets/images/char/char_aqing_default.webp'

const props = defineProps<{
  visible: boolean
  /** 该角色是否正在说话：说话时立绘提亮聚焦，否则轻微退后 */
  speaking?: boolean
}>()
</script>

<template>
  <Transition name="sprite">
    <img
      v-if="props.visible"
      class="character-sprite"
      :class="{ 'character-sprite--speaking': props.speaking }"
      :src="charAqing"
      alt="阿倾"
      draggable="false"
    />
  </Transition>
</template>

<style scoped>
.character-sprite {
  position: absolute;
  bottom: 0;
  right: var(--space-2);
  z-index: 0;
  height: min(58vh, 500px);
  max-height: none;
  pointer-events: none;
  user-select: none;
  filter: brightness(0.88) drop-shadow(0 18px 28px rgb(0 0 0 / 28%));
  opacity: 0.88;
  /* 剧本设定：身体始终微微向一侧倾斜，像被风吹歪又强行站稳的伞。
     入场先短暂"摆正"再歪回去，呼应第一场"倒着进门"。 */
  transform: rotate(-1.6deg);
  animation:
    sprite-enter 1.7s ease-out both,
    sprite-sway 5.2s ease-in-out 1.7s infinite;
  transition:
    filter 0.45s ease,
    opacity 0.45s ease;
}

.character-sprite--speaking {
  filter: brightness(1.06) drop-shadow(0 22px 34px rgb(0 0 0 / 36%));
  opacity: 1;
}

/* 入场：从门侧滑入，先站直，再歪回去 */
@keyframes sprite-enter {
  0% {
    opacity: 0;
    transform: translateX(72px) rotate(0.4deg);
  }

  55% {
    opacity: 1;
    transform: translateX(0) rotate(0.6deg);
  }

  100% {
    opacity: 0.88;
    transform: translateX(0) rotate(-1.6deg);
  }
}

@keyframes sprite-sway {
  0%,
  100% {
    transform: rotate(-1.6deg) translateY(0);
  }

  50% {
    transform: rotate(-2deg) translateY(-6px);
  }
}

.sprite-enter-active,
.sprite-leave-active {
  transition:
    opacity 0.5s ease,
    transform 0.5s ease;
}

.sprite-enter-from,
.sprite-leave-to {
  opacity: 0 !important;
  transform: rotate(-1.6deg) translateY(12px);
}

@media (prefers-reduced-motion: reduce) {
  .character-sprite {
    animation: none;
    transform: rotate(-1.6deg);
  }
}
</style>
