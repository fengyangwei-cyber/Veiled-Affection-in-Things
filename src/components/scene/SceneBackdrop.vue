<script setup lang="ts">
import { ref, watch } from 'vue'
import bgOfficeMind from '@assets/images/bg/bg_office_night_mind.webp'
import bgOfficeReality from '@assets/images/bg/bg_office_night.webp'

const props = defineProps<{ layer: string }>()

// reality -> 暖黄夜景；mind/memory/restore -> 冷蓝心意层（记忆层专属背景待补，暂用心意层）
const realityActive = ref(props.layer === 'reality')

// 层切换瞬间的过曝闪效：现实层暖白闪、心意层冷蓝闪
const flash = ref<'' | 'reality' | 'mind'>('')
let flashTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => props.layer,
  (layer) => {
    realityActive.value = layer === 'reality'
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      return
    }
    flash.value = layer === 'reality' ? 'reality' : 'mind'
    if (flashTimer) {
      clearTimeout(flashTimer)
    }
    flashTimer = setTimeout(() => {
      flash.value = ''
    }, 320)
  },
)
</script>

<template>
  <div class="scene-backdrop" aria-hidden="true">
    <img
      class="scene-backdrop__img"
      :class="{ 'scene-backdrop__img--active': realityActive }"
      :src="bgOfficeReality"
      alt=""
      draggable="false"
    />
    <img
      class="scene-backdrop__img"
      :class="{ 'scene-backdrop__img--active': !realityActive }"
      :src="bgOfficeMind"
      alt=""
      draggable="false"
    />
    <div class="scene-backdrop__vignette"></div>
    <div class="scene-backdrop__flash" :class="`scene-backdrop__flash--${flash}`"></div>
  </div>
</template>

<style scoped>
.scene-backdrop {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.scene-backdrop__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity 0.9s ease;
}

.scene-backdrop__img--active {
  opacity: 1;
}

.scene-backdrop__vignette {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to bottom,
    rgb(0 0 0 / 48%) 0%,
    rgb(0 0 0 / 16%) 24%,
    transparent 44%,
    rgb(0 0 0 / 16%) 68%,
    rgb(0 0 0 / 46%) 100%
  );
}

.scene-backdrop__flash {
  position: absolute;
  inset: 0;
  opacity: 0;
}

.scene-backdrop__flash--reality {
  background: rgb(255 244 214 / 38%);
  animation: backdrop-flash 0.32s ease-out;
}

.scene-backdrop__flash--mind {
  background: rgb(150 185 255 / 34%);
  animation: backdrop-flash 0.32s ease-out;
}

@keyframes backdrop-flash {
  0% {
    opacity: 1;
  }

  100% {
    opacity: 0;
  }
}
</style>
