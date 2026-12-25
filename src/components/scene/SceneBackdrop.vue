<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import bgOfficeMind from '@assets/images/bg/bg_office_night_mind.webp'
import bgOfficeReality from '@assets/images/bg/bg_office_night.webp'
import bgLinHome from '@assets/images/bg/bg_lin_home.webp'
import bgSchoolGate from '@assets/images/bg/bg_school_gate.webp'
import bgStationExit from '@assets/images/bg/bg_station_exit.webp'
import bgWorkbench from '@assets/images/bg/bg_workbench.webp'

const props = defineProps<{ layer: string; sceneId: string }>()

interface BackdropPair {
  reality: string
  other: string
}

// 场景 -> 背景（02 视觉规范：现实层暖调 / 心意层冷蓝；记忆层旧照片质感由 school_gate 承载）
const BACKDROP_TABLE: Record<string, BackdropPair> = {
  scene_01_arrival: { reality: bgOfficeReality, other: bgOfficeMind },
  scene_02_inspection: { reality: bgWorkbench, other: bgOfficeMind },
  scene_03_investigation: { reality: bgOfficeReality, other: bgOfficeMind },
  scene_03_investigation_a: { reality: bgSchoolGate, other: bgSchoolGate },
  scene_03_investigation_b: { reality: bgLinHome, other: bgOfficeMind },
  scene_03_investigation_c: { reality: bgOfficeReality, other: bgOfficeMind },
  scene_04_restore: { reality: bgStationExit, other: bgStationExit },
  scene_05_recommit: { reality: bgOfficeReality, other: bgOfficeMind },
  scene_06_intervention: { reality: bgOfficeReality, other: bgOfficeMind },
}

const DEFAULT_PAIR: BackdropPair = { reality: bgOfficeReality, other: bgOfficeMind }

const layerPair = computed(() => BACKDROP_TABLE[props.sceneId] ?? DEFAULT_PAIR)

function resolveSrc(pair: BackdropPair, layer: string): string {
  return layer === 'reality' ? pair.reality : pair.other
}

// 双槽交替：切换前先把新图写入非激活槽，再翻转激活态，保证任意背景变化都有 crossfade
const slots = ref([
  { src: resolveSrc(layerPair.value, props.layer), active: true },
  { src: resolveSrc(layerPair.value, props.layer), active: false },
])
let activeIndex = 0
let lastLayer = props.layer

// 层切换瞬间的过曝闪效：现实层暖白闪、心意层冷蓝闪
const flash = ref<'' | 'reality' | 'mind'>('')
let flashTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => `${props.sceneId}:${props.layer}`,
  () => {
    const next = resolveSrc(layerPair.value, props.layer)
    if (slots.value[activeIndex]!.src !== next) {
      const inactive = activeIndex === 0 ? 1 : 0
      slots.value[inactive]!.src = next
      slots.value[inactive]!.active = true
      slots.value[activeIndex]!.active = false
      activeIndex = inactive
    }
    const layerChanged = lastLayer !== props.layer
    lastLayer = props.layer
    if (!layerChanged) {
      return
    }
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      return
    }
    flash.value = props.layer === 'reality' ? 'reality' : 'mind'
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
      v-for="(slot, index) in slots"
      :key="index"
      class="scene-backdrop__img"
      :class="{ 'scene-backdrop__img--active': slot.active }"
      :src="slot.src"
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
