<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import ClueBook from '@/components/clue-book/ClueBook.vue'
import ClueCard from '@/components/clue-book/ClueCard.vue'
import ChoiceList from '@/components/dialogue/ChoiceList.vue'
import DialogueBox from '@/components/dialogue/DialogueBox.vue'
import MessageComposer from '@/components/dialogue/MessageComposer.vue'
import RestoreBoard from '@/components/restore-board/RestoreBoard.vue'
import CharacterSprite from '@/components/scene/CharacterSprite.vue'
import GuestSprite from '@/components/scene/GuestSprite.vue'
import SceneBackdrop from '@/components/scene/SceneBackdrop.vue'
import UmbrellaEvidence from '@/components/scene/UmbrellaEvidence.vue'
import SceneIntro from '@/components/scene/SceneIntro.vue'
import StageNarration from '@/components/scene/StageNarration.vue'
import BackButton from '@/components/ui/BackButton.vue'
import { getCluesByScene } from '@/systems/content/clueCatalog'
import type {
  ActionNode,
  CheckpointNode,
  ChoiceNode,
  ClueNode,
  ComposerNode,
  DialogueNode,
  EndingNode,
  MemoryNode,
  NarrationNode,
  RestoreNode,
} from '@/systems/narrative/sceneLoader'
import { getScene } from '@/systems/narrative/sceneLoader'
import { useGameStore } from '@/stores/game'
import { useAudioStore } from '@/stores/audio'
import { useSettingsStore } from '@/stores/settings'

const props = defineProps<{
  context:
    | 'office'
    | 'workbench'
    | 'investigation'
    | 'memory'
    | 'restore'
    | 'recommit'
    | 'message'
}>()

const game = useGameStore()
const audio = useAudioStore()
const settings = useSettingsStore()
const route = useRoute()
const router = useRouter()

const LAYER_LABELS: Record<string, string> = {
  reality: '现实层',
  mind: '心意层',
  memory: '记忆层',
  restore: '还原层',
}

const layerLabel = computed(() => LAYER_LABELS[game.currentLayer] ?? '现实层')
const meta = computed(() => game.scene?.meta ?? null)

// 舞台指示（narration stage）独立居中呈现，不进入底部对话框
const stageNarrationNode = computed<NarrationNode | null>(() => {
  const node = game.node
  return node && node.type === 'narration' && node.variant === 'stage' ? node : null
})

const dialogueNode = computed<DialogueNode | NarrationNode | MemoryNode | null>(() => {
  const node = game.node
  if (!node) {
    return null
  }
  if (node.type === 'dialogue' || node.type === 'memory') {
    return node
  }
  return node.type === 'narration' && node.variant !== 'stage' ? node : null
})

const clueNode = computed<ClueNode | null>(() =>
  game.node?.type === 'clue' ? game.node : null,
)

const choiceNode = computed<ChoiceNode | ActionNode | null>(() => {
  const node = game.node
  return node && (node.type === 'choice' || node.type === 'action') ? node : null
})

const checkpointNode = computed<CheckpointNode | null>(() =>
  game.node?.type === 'checkpoint' ? game.node : null,
)

const restoreNode = computed<RestoreNode | null>(() =>
  game.node?.type === 'restore' ? game.node : null,
)

const composerNode = computed<ComposerNode | null>(() =>
  game.node?.type === 'composer' ? game.node : null,
)

const endingNode = computed<EndingNode | null>(() =>
  game.node?.type === 'ending' ? game.node : null,
)

const clueHighlight = computed(() => clueNode.value?.clue_id ?? null)

// 阿倾以拟人形象贯穿全案：剧本设定"只有主理人看得见它"，玩家视角即主理人视角，
// 因此事务所、心意层、林家、电话、南站还原与第六场均应显示拟人立绘（现实层中他人看不见）。
const showSprite = computed(() => !game.finished && Boolean(game.sceneId))

// 说话人联动：阿倾说话时立绘提亮聚焦
const aqingSpeaking = computed(() => {
  const node = game.node
  return node?.type === 'dialogue' && node.speaker === '阿倾'
})

// 配角立绘：dialogue 节点的说话人为配角时在舞台左侧显示（小满按场景分童年/成年）
const guestSpeaker = computed(() => {
  const node = game.node
  return node?.type === 'dialogue' ? node.speaker : null
})

// 断伞证物：工作台检查解锁「新断骨与灰色颗粒」（clue_04）后展示
const showUmbrellaEvidence = computed(
  () => props.context === 'workbench' && game.clueIds.includes('clue_04'),
)

// 阿倾情绪差分：跟随其 dialogue 节点的 emotion 字段；非阿倾节点保持上一状态
const aqingEmotion = ref('笃定')

watch(
  () => game.node,
  (node) => {
    if (node?.type === 'dialogue' && node.speaker === '阿倾' && node.emotion) {
      aqingEmotion.value = node.emotion
    }
  },
)

// ---- 线索册折叠 ----
const clueBookCollapsed = computed(() => settings.clueBookCollapsed)

/** 折叠期间解锁的新线索数：把手按钮上显示未读徽标 */
const unreadClueCount = ref(0)

watch(
  () => game.clueIds.length,
  (count, previous) => {
    if (previous === undefined || count <= previous) {
      return
    }
    if (clueBookCollapsed.value) {
      unreadClueCount.value += count - previous
    }
  },
)

function toggleClueBook() {
  settings.toggleClueBook()
  if (!clueBookCollapsed.value) {
    unreadClueCount.value = 0
  }
}

const workbenchClues = computed(() =>
  props.context === 'workbench' ? getCluesByScene('scene_02_inspection') : [],
)

const INTERACTIVE_NODE_TYPES: ReadonlySet<string> = new Set([
  'choice',
  'action',
  'composer',
  'restore',
])

const cueLabel = computed(() => {
  // 选择/行动/拼句/还原等交互节点需要玩家专注操作，隐藏瞬时提示避免遮挡标题
  const node = game.node
  if (node && INTERACTIVE_NODE_TYPES.has(node.type)) {
    return null
  }
  const cue = game.lastCue
  if (!cue || !cueVisible.value) {
    return null
  }
  if (cue.kind === 'audio') {
    return { tag: '音效', text: cue.text ?? cue.cue }
  }
  return { tag: '灯光', text: cue.text ?? cue.layer }
})

// 音效/灯光提示为瞬时反馈，出现数秒后自动淡出，避免常驻遮挡界面
const cueVisible = ref(false)
let cueTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => game.lastCue,
  (cue) => {
    if (!cue) {
      return
    }
    cueVisible.value = true
    if (cueTimer) {
      clearTimeout(cueTimer)
    }
    cueTimer = setTimeout(() => {
      cueVisible.value = false
    }, 4500)
  },
)

const checkpointNextTitle = computed(() => {
  const node = checkpointNode.value
  if (!node) {
    return null
  }
  const nextSceneId = node.next_scene ?? game.scene?.next_scene
  if (!nextSceneId) {
    return null
  }
  return getScene(nextSceneId)?.title ?? nextSceneId
})

const checkpointActionLabel = computed(() =>
  checkpointNextTitle.value ? `进入${checkpointNextTitle.value}` : '完成本场检查',
)

let busy = false

const dialogueBoxRef = ref<InstanceType<typeof DialogueBox> | null>(null)

/** 两段式推进：打字未完先跳过打字，再真正推进 */
function tryAdvance() {
  if (dialogueBoxRef.value?.skipTyping()) {
    return
  }
  void handleAdvance()
}

async function handleAdvance() {
  if (busy || game.finished || !game.isAdvanceable) {
    return
  }
  busy = true
  try {
    await game.advance()
  } finally {
    busy = false
  }
}

async function handleSelect(optionId: string) {
  if (busy) {
    return
  }
  busy = true
  try {
    await game.choose(optionId)
  } finally {
    busy = false
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  ) {
    return
  }
  const target = event.target as HTMLElement | null
  const tag = target?.tagName
  if (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    tag === 'BUTTON' ||
    tag === 'A'
  ) {
    return
  }
  if (event.key === 'Enter' || event.key === ' ') {
    if (game.finished || !game.isAdvanceable) {
      return
    }
    event.preventDefault()
    tryAdvance()
  }
  if (event.key.toLowerCase() === 'c') {
    event.preventDefault()
    toggleClueBook()
  }
}

function formatTime(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  return date.toLocaleString('zh-CN', {
    hour12: false,
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

// ---- 演出状态机：黑场过渡、幕间字幕、骤停闪、音频联动 ----
const blackout = ref(false)
const introVisible = ref(false)
const cutoffFlash = ref(false)

let introTimer: ReturnType<typeof setTimeout> | null = null
let blackoutTimer: ReturnType<typeof setTimeout> | null = null
let cutoffTimer: ReturnType<typeof setTimeout> | null = null

// ---- 存档 toast：UI 层自行控制显示时长，不依赖 store 内部定时器 ----
const toastVisible = ref(false)
let toastTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => game.notice,
  (value) => {
    if (!value) {
      toastVisible.value = false
      return
    }
    toastVisible.value = true
    if (toastTimer) {
      clearTimeout(toastTimer)
    }
    toastTimer = setTimeout(() => {
      toastVisible.value = false
    }, 3200)
  },
)

watch(
  () => game.sceneId,
  (sceneId, oldSceneId) => {
    if (!sceneId) {
      return
    }
    // 场景切换后回到页面顶部，避免上一屏的滚动位置造成 header 被截
    window.scrollTo(0, 0)
    // 双层世界听觉：现实层雨声贴近，心意层雨声变远
    audio.ensureStarted()
    audio.startRain()
    audio.setRainDistant(game.currentLayer !== 'reality')

    // 场景切换：先亮出幕间字幕，再释放灯光渐暗的黑场
    introVisible.value = true
    if (introTimer) {
      clearTimeout(introTimer)
    }
    introTimer = setTimeout(() => {
      introVisible.value = false
    }, 2600)
    if (oldSceneId) {
      if (blackoutTimer) {
        clearTimeout(blackoutTimer)
      }
      blackoutTimer = setTimeout(() => {
        blackout.value = false
      }, 600)
    }
  },
)

watch(
  () => game.currentLayer,
  (layer) => {
    audio.setRainDistant(layer !== 'reality')
  },
)

watch(
  () => game.lastCue,
  (cue) => {
    if (!cue) {
      return
    }
    if (cue.kind === 'visual' && cue.effect === 'light_fade_out') {
      blackout.value = true
    }
    if (cue.kind === 'audio') {
      // 声音是证据的一部分：audio 节点统一走合成音效映射（含环境抽空特判）
      audio.triggerAudioCue(cue.cue)
    }
  },
)

watch(
  () => game.node,
  (node) => {
    if (node?.type === 'narration' && node.effect === 'sound_cutoff') {
      cutoffFlash.value = true
      if (cutoffTimer) {
        clearTimeout(cutoffTimer)
      }
      cutoffTimer = setTimeout(() => {
        cutoffFlash.value = false
      }, 420)
    }
  },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  if (introTimer) clearTimeout(introTimer)
  if (blackoutTimer) clearTimeout(blackoutTimer)
  if (cutoffTimer) clearTimeout(cutoffTimer)
  if (toastTimer) clearTimeout(toastTimer)
  if (cueTimer) clearTimeout(cueTimer)
  audio.stopAll()
})

watch(
  () => game.screenRoute,
  async (target) => {
    if (!game.sceneId) {
      return
    }
    if (target !== route.path) {
      await router.replace(target)
    }
  },
)

onMounted(async () => {
  window.addEventListener('keydown', handleKeydown)
  if (!game.sceneId) {
    const restored = await game.continueGame()
    if (!restored) {
      await router.replace('/')
      return
    }
  }
  if (game.screenRoute !== route.path) {
    await router.replace(game.screenRoute)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div
    class="scene-player"
    :class="`scene-player--${context}`"
    :data-layer="game.currentLayer"
  >
    <SceneBackdrop :layer="game.currentLayer" :scene-id="game.sceneId" />
    <SceneIntro
      :show="introVisible"
      :time="game.scene?.meta.time"
      :location="game.scene?.meta.location"
    />
    <div class="scene-blackout" :class="{ 'scene-blackout--active': blackout }" aria-hidden="true"></div>
    <div
      class="scene-blackout scene-blackout--flash"
      :class="{ 'scene-blackout--active': cutoffFlash }"
      aria-hidden="true"
    ></div>

    <header class="scene-player__header">
      <div class="scene-player__heading">
        <p class="scene-player__eyebrow">
          <template v-if="meta">{{ meta.time }} · {{ meta.location }}</template>
          <template v-else>万物告白事务所</template>
        </p>
        <h1 class="scene-player__title">{{ game.scene?.title ?? '加载中…' }}</h1>
      </div>
      <div class="scene-player__controls">
        <button
          type="button"
          class="mute-button book-toggle"
          :aria-expanded="!clueBookCollapsed"
          title="线索册（C）"
          @click="toggleClueBook"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
          <span>线索册</span>
          <span v-if="clueBookCollapsed && unreadClueCount > 0" class="book-toggle__badge">
            {{ unreadClueCount }}
          </span>
        </button>
        <button
          type="button"
          class="mute-button"
          :class="{ 'mute-button--muted': audio.muted }"
          :aria-label="audio.muted ? '取消静音' : '一键静音'"
          @click="audio.setMuted(!audio.muted)"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M11 5L6 9H2v6h4l5 4z" />
            <template v-if="!audio.muted">
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </template>
            <template v-else>
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </template>
          </svg>
        </button>
        <BackButton />
        <span class="layer-badge">{{ layerLabel }}</span>
      </div>
    </header>

    <div
      v-if="context === 'workbench' && game.scene"
      class="workbench-progress"
      aria-label="检查进度"
    >
      <span class="workbench-progress__label">检查进度</span>
      <ul class="workbench-progress__list">
        <li
          v-for="clue in workbenchClues"
          :key="clue.id"
          class="progress-pip"
          :class="{ 'progress-pip--done': game.clueIds.includes(clue.id) }"
        >
          <span class="progress-pip__dot" aria-hidden="true"></span>
          <span>{{ clue.name }}</span>
        </li>
      </ul>
    </div>

    <p v-if="!game.scene" class="scene-player__loading">正在读取存档……</p>

    <div v-else class="scene-player__layout">
      <section class="stage" @click="tryAdvance">
        <UmbrellaEvidence :visible="showUmbrellaEvidence" />
        <GuestSprite :scene-id="game.sceneId" :speaker="guestSpeaker" />
        <CharacterSprite
          :visible="showSprite"
          :speaking="aqingSpeaking"
          :emotion="aqingEmotion"
        />

        <div v-if="cueLabel" class="stage__cue">
          <span class="stage__cue-tag">{{ cueLabel.tag }}</span>
          <span class="stage__cue-text">{{ cueLabel.text }}</span>
        </div>

        <section v-if="game.finished" class="finish-card">
          <p class="finish-card__eyebrow">P0 垂直切片</p>
          <h2 class="finish-card__title">第二场 初次检查 · 结束</h2>
          <p class="finish-card__text">
            第一、二场已跑通：加载场景 → 推进节点 → 选择分支 → 写入状态 → checkpoint 自动存档 → 恢复。
          </p>
          <p class="finish-card__text">
            本次共收录 {{ game.clueDefinitions.length }} 条线索<template
              v-if="game.variables.attitude"
            >，主理人态度记录为“{{ game.variables.attitude }}”</template>。
          </p>
          <div class="finish-card__actions">
            <RouterLink class="primary-button" to="/">回到标题页</RouterLink>
          </div>
        </section>

        <template v-else>
          <StageNarration
            v-if="stageNarrationNode"
            :node="stageNarrationNode"
            @advance="tryAdvance"
          />

          <DialogueBox
            v-else-if="dialogueNode"
            ref="dialogueBoxRef"
            :node="dialogueNode"
            :layer="game.currentLayer"
            @advance="tryAdvance"
          />

          <ClueCard
            v-else-if="clueNode"
            :clue-id="clueNode.clue_id"
            :title="clueNode.title"
            :description="clueNode.description"
            @advance="handleAdvance"
          />

          <ChoiceList
            v-else-if="choiceNode"
            :prompt="choiceNode.prompt"
            :hint="choiceNode.hint"
            :options="game.availableOptions"
            :statuses="game.optionStatuses"
            :layout="choiceNode.type === 'choice' ? choiceNode.layout : 'list'"
            @select="handleSelect"
          />

          <RestoreBoard
            v-else-if="restoreNode"
            :key="restoreNode.id"
            :node="restoreNode"
          />

          <MessageComposer
            v-else-if="composerNode"
            :key="composerNode.id"
            :prompt="composerNode.prompt"
            :hint="composerNode.hint"
          />

          <section v-else-if="endingNode" class="checkpoint-card">
            <p class="checkpoint-card__eyebrow">结局已判定</p>
            <h2 class="checkpoint-card__title">结局卡已生成</h2>
            <p class="checkpoint-card__text">
              主理人的最终行动已经写入，结局判定完成。
            </p>
            <RouterLink class="primary-button" to="/ending">查看结局</RouterLink>
          </section>

          <section v-else-if="checkpointNode" class="checkpoint-card">
            <p class="checkpoint-card__eyebrow">自动存档</p>
            <h2 class="checkpoint-card__title">{{ checkpointNode.label }}</h2>
            <p class="checkpoint-card__text">
              进度已写入本地存档，可在标题页选择“继续游戏”恢复。
            </p>
            <p v-if="game.lastSavedAt" class="checkpoint-card__time">
              保存时间：{{ formatTime(game.lastSavedAt) }}
            </p>
            <button type="button" class="primary-button" @click="handleAdvance">
              {{ checkpointActionLabel }}
            </button>
          </section>

          <section v-else class="checkpoint-card">
            <p class="checkpoint-card__eyebrow">节点</p>
            <h2 class="checkpoint-card__title">{{ game.node?.type }}</h2>
            <p class="checkpoint-card__text">此节点类型的界面待后续场景接入。</p>
            <button type="button" class="primary-button" @click="handleAdvance">
              继续
            </button>
          </section>
        </template>
      </section>

      <div
        class="scene-player__book"
        :class="{ 'scene-player__book--collapsed': clueBookCollapsed }"
      >
        <aside class="scene-player__aside">
          <ClueBook :unlocked-ids="game.clueIds" :highlight-id="clueHighlight" />
        </aside>
      </div>
    </div>

    <Transition name="toast">
      <button
        v-if="game.notice && toastVisible"
        type="button"
        class="scene-toast"
        @click="game.dismissNotice()"
      >
        {{ game.notice }}
      </button>
    </Transition>
  </div>
</template>

<style scoped>
.scene-player {
  --scene-bg: var(--color-reality-bg);
  --scene-text: var(--color-reality-text);
  --scene-muted: var(--color-text-secondary);
  --scene-border: var(--color-reality-border);
  --scene-surface: #fffdf8;
  --scene-accent: var(--color-accent);
  --scene-guest: var(--color-success);
  --scene-button-text: #fff;
  --scene-card-shadow: 0 14px 36px rgb(33 33 33 / 8%);

  min-height: 100vh;
  padding: var(--space-5) clamp(var(--space-4), 4vw, var(--space-7)) var(--space-7);
  background:
    radial-gradient(
      circle at 12% 0%,
      color-mix(in srgb, var(--scene-accent) 10%, transparent) 0%,
      transparent 42%
    ),
    var(--scene-bg);
  color: var(--scene-text);
  transition:
    background-color 0.5s ease,
    color 0.5s ease;
}

.scene-player[data-layer='mind'],
.scene-player[data-layer='memory'],
.scene-player[data-layer='restore'] {
  --scene-bg: var(--color-mind-bg);
  --scene-text: var(--color-mind-text);
  --scene-muted: color-mix(in srgb, var(--color-mind-text) 68%, transparent);
  --scene-border: color-mix(in srgb, var(--color-mind-text) 26%, transparent);
  --scene-surface: color-mix(in srgb, var(--color-mind-text) 8%, var(--color-mind-bg));
  --scene-accent: color-mix(in srgb, var(--color-accent) 35%, var(--color-mind-text));
  --scene-guest: color-mix(in srgb, var(--color-success) 55%, var(--color-mind-text));
  --scene-button-text: var(--color-mind-bg);
  --scene-card-shadow: 0 18px 40px rgb(0 0 0 / 30%);
}

.scene-player__header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  max-width: var(--page-max-width);
  margin: 0 auto;
  padding: var(--space-2) var(--space-4);
  border: 1px solid rgb(255 255 255 / 12%);
  border-radius: var(--radius-lg);
  background: rgb(10 13 20 / 55%);
  backdrop-filter: blur(8px);
  /* 玻璃吸顶栏固定浅色文字环境，不随世界层变量变化 */
  --scene-text: #e8e6de;
  --scene-muted: rgb(232 230 222 / 62%);
  --scene-accent: #8fb3e0;
  color: var(--scene-text);
}

.scene-player__eyebrow {
  margin: 0 0 var(--space-1);
  color: var(--scene-muted);
  filter: drop-shadow(0 1px 10px rgb(0 0 0 / 60%));
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  letter-spacing: 0.04em;
}

.scene-player__title {
  margin: 0;
  filter: drop-shadow(0 2px 14px rgb(0 0 0 / 62%));
  font-family: var(--font-serif);
  font-size: clamp(24px, 3vw, var(--font-size-xl));
  letter-spacing: 0.05em;
}

.scene-player__controls {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-3);
}

.layer-badge {
  padding: var(--space-1) var(--space-3);
  border: 1px solid rgb(255 255 255 / 24%);
  border-radius: 999px;
  background: rgb(10 13 20 / 46%);
  backdrop-filter: blur(6px);
  color: #e8e6de;
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  white-space: nowrap;
}

.mute-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid rgb(255 255 255 / 24%);
  border-radius: var(--radius-md);
  background: rgb(10 13 20 / 46%);
  backdrop-filter: blur(6px);
  color: #e8e6de;
  cursor: pointer;
  transition: border-color 0.2s ease;
}

.mute-button:hover {
  border-color: var(--scene-accent);
}

.mute-button--muted {
  color: rgb(232 230 222 / 55%);
}

/* 选项延迟浮现：台词结束后才出现，不与正文抢焦点 */
.stage :deep(.choice-list) {
  animation: choice-rise 0.5s ease 0.35s both;
}

@keyframes choice-rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 灯光渐暗黑场 / 声音骤停闪黑 */
.scene-blackout {
  position: fixed;
  inset: 0;
  z-index: 30;
  background: #05060a;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.85s ease;
}

.scene-blackout--flash {
  z-index: 35;
  transition: opacity 0.16s ease;
}

.scene-blackout--active {
  opacity: 1;
}

.workbench-progress {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  max-width: var(--page-max-width);
  margin: var(--space-4) auto 0;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--scene-border);
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--scene-surface) 70%, transparent);
}

.workbench-progress__label {
  color: var(--scene-muted);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  letter-spacing: 0.08em;
}

.workbench-progress__list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
}

.progress-pip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--scene-muted);
}

.progress-pip__dot {
  width: 8px;
  height: 8px;
  border: 1px solid var(--scene-border);
  border-radius: 50%;
  background: transparent;
}

.progress-pip--done {
  color: var(--scene-text);
}

.progress-pip--done .progress-pip__dot {
  border-color: var(--scene-accent);
  background: var(--scene-accent);
}

.scene-player__loading {
  position: relative;
  z-index: 1;
  max-width: var(--page-max-width);
  margin: var(--space-7) auto;
  color: var(--scene-muted);
  font-family: var(--font-sans);
  text-align: center;
}

.scene-player__layout {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: var(--space-5);
  align-items: start;
  max-width: var(--page-max-width);
  margin: var(--space-5) auto 0;
}

/* 线索册折叠容器：宽度过渡，折叠后舞台占满整行 */
.scene-player__book {
  width: 330px;
  overflow: hidden;
  transition: width 0.45s ease;
}

.scene-player__book--collapsed {
  width: 0;
}

.book-toggle {
  position: relative;
  width: auto;
  gap: 6px;
  padding: 0 12px;
}

.book-toggle__badge {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--color-warning);
  color: #fff;
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}

.stage {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: var(--space-4);
  min-height: calc(100vh - 150px);
}

.stage > :not(.character-sprite) {
  position: relative;
  z-index: 1;
}

.stage__cue {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  z-index: 2;
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border: 1px solid rgb(255 255 255 / 16%);
  border-left: 2px solid var(--scene-accent);
  border-radius: var(--radius-md);
  background: rgb(10 13 20 / 52%);
  backdrop-filter: blur(6px);
  color: #e6e2d6;
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
}

.stage__cue-tag {
  flex-shrink: 0;
  color: var(--scene-accent);
  letter-spacing: 0.16em;
}

.scene-player__aside {
  position: sticky;
  top: var(--space-5);
  max-height: calc(100vh - var(--space-7));
  overflow-y: auto;
  padding: var(--space-4);
  border: 1px solid rgb(255 255 255 / 14%);
  border-radius: var(--radius-lg);
  background: rgb(10 13 20 / 46%);
  backdrop-filter: blur(8px);
  /* 档案玻璃板：线索册固定为浅色文字环境，不再随层变量变化 */
  --scene-text: #e8e6de;
  --scene-muted: rgb(232 230 222 / 62%);
  --scene-border: rgb(232 230 222 / 20%);
  --scene-surface: rgb(22 27 38 / 58%);
  --scene-accent: #8fb3e0;
  padding-right: var(--space-2);
}

.checkpoint-card,
.finish-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-height: 300px;
  padding: var(--space-6);
  border: 1px solid var(--scene-border);
  border-radius: var(--radius-lg);
  background: var(--scene-surface);
  box-shadow: var(--scene-card-shadow);
}

.checkpoint-card__eyebrow,
.finish-card__eyebrow {
  margin: 0;
  color: var(--scene-accent);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  letter-spacing: 0.18em;
}

.checkpoint-card__title,
.finish-card__title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: var(--font-size-xl);
  letter-spacing: 0.04em;
}

.checkpoint-card__text,
.finish-card__text {
  margin: 0;
  color: var(--scene-text);
  font-family: var(--font-serif);
  font-size: var(--font-size-md);
  line-height: 1.9;
}

.checkpoint-card__time {
  margin: 0;
  color: var(--scene-muted);
  font-family: var(--font-mono);
  font-size: var(--font-size-sm);
}

.primary-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  min-height: 44px;
  margin-top: auto;
  padding: 0 var(--space-5);
  border: 1px solid var(--scene-accent);
  border-radius: var(--radius-md);
  background: var(--scene-accent);
  color: var(--scene-button-text);
  font-family: var(--font-sans);
  font-size: var(--font-size-md);
  text-decoration: none;
  transition:
    filter 0.2s ease,
    transform 0.2s ease;
}

.primary-button:hover {
  filter: brightness(0.94);
  transform: translateY(-1px);
}

.primary-button:focus-visible {
  outline: 2px solid var(--scene-accent);
  outline-offset: 3px;
}

.finish-card__actions {
  display: flex;
  gap: var(--space-3);
  margin-top: auto;
}

.scene-toast {
  position: fixed;
  right: var(--space-5);
  bottom: var(--space-5);
  z-index: 20;
  max-width: min(360px, calc(100vw - var(--space-6)));
  padding: var(--space-3) var(--space-4);
  border: 1px solid color-mix(in srgb, var(--color-mind-text) 22%, transparent);
  border-radius: var(--radius-md);
  background: var(--color-mind-bg);
  color: var(--color-mind-text);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  text-align: left;
  box-shadow: 0 10px 28px rgb(0 0 0 / 22%);
  cursor: pointer;
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.25s ease,
    transform 0.25s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 960px) {
  .scene-player__layout {
    grid-template-columns: 1fr;
  }

  .scene-player__book {
    width: 100%;
  }

  .scene-player__book--collapsed {
    width: 0;
  }

  .scene-player__aside {
    position: static;
    max-height: none;
    overflow: visible;
  }
}
</style>
