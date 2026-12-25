import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import OfficePage from '@/app/views/OfficePage.vue'
import WorkbenchPage from '@/app/views/WorkbenchPage.vue'
import { routes } from '@/router'
import { clearLocalStorageSave } from '@/systems/save/saveManager'
import { useGameStore } from '@/stores/game'

beforeEach(() => {
  clearLocalStorageSave()
})

async function setupOffice() {
  const pinia = createPinia()
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/office')
  await router.isReady()
  const game = useGameStore(pinia)
  await game.startNewGame()

  const wrapper = mount(OfficePage, {
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { wrapper, router, game }
}

/**
 * 模拟玩家点击推进，直到 predicate 成立或步数耗尽。
 * 演出行为：对话框有打字机（第一击跳过打字、第二击推进），
 * 舞台指示与线索卡为单击推进。
 */
async function advanceUntil(
  wrapper: ReturnType<typeof mount>,
  predicate: () => boolean,
  maxSteps = 80,
): Promise<boolean> {
  for (let step = 0; step < maxSteps; step += 1) {
    if (predicate()) {
      return true
    }

    const box = wrapper.find('.dialogue-box')
    if (box.exists()) {
      await box.trigger('click')
      await flushPromises()
      // 打字机进行中（提示为"点击跳过"）时再击一次完成推进
      const hint = wrapper.find('.dialogue-box__hint')
      if (hint.exists() && hint.text().includes('跳过')) {
        await wrapper.find('.dialogue-box').trigger('click')
        await flushPromises()
      }
      continue
    }

    const narration = wrapper.find('.stage-narration')
    if (narration.exists()) {
      await narration.trigger('click')
      await flushPromises()
      continue
    }

    break
  }
  return predicate()
}

describe('/office 与 /workbench 界面接线', () => {
  it('/office 推进第一场：对话 → 选择 1-1 → 线索 0 → 线索册更新', async () => {
    const { wrapper, game } = await setupOffice()

    expect(wrapper.text()).toContain('第一场 雨夜来客')
    expect(wrapper.text()).toContain('店面不大')

    await advanceUntil(wrapper, () => wrapper.findAll('.choice-option').length > 0)

    expect(wrapper.findAll('.choice-option')).toHaveLength(2)
    const askMore = wrapper
      .findAll('.choice-option')
      .find((button) => button.text().includes('再聊聊'))
    expect(askMore).toBeDefined()
    await askMore!.trigger('click')
    await flushPromises()

    expect(game.variables.intervene).toBe('高')
    expect(game.node?.id).toBe('scene_01_arrival.inquiry_01')

    await advanceUntil(wrapper, () => wrapper.find('.clue-card').exists())

    expect(wrapper.find('.clue-card').text()).toContain('委托背景')
    expect(game.clueIds).toContain('clue_00')
    expect(wrapper.text()).toContain('已收录 1 / 19')
  })

  it('/workbench 展示第二场检查进度与四条线索入口', async () => {
    const pinia = createPinia()
    const router = createRouter({ history: createMemoryHistory(), routes })
    const game = useGameStore(pinia)
    await game.startNewGame()

    for (let step = 0; step < 120; step += 1) {
      if (game.node?.id === 'scene_02_inspection.inspection_hub') {
        break
      }
      if (game.node?.type === 'choice') {
        await game.choose(game.availableOptions[0]!.id)
      } else {
        await game.advance()
      }
    }
    expect(game.node?.id).toBe('scene_02_inspection.inspection_hub')

    await router.push('/workbench')
    await router.isReady()
    const wrapper = mount(WorkbenchPage, {
      global: { plugins: [pinia, router] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('第二场 初次检查')
    expect(wrapper.text()).toContain('检查进度')
    expect(wrapper.findAll('.progress-pip')).toHaveLength(5)
    expect(wrapper.findAll('.progress-pip--done')).toHaveLength(0)
    expect(wrapper.findAll('.choice-option')).toHaveLength(4)
    // 四条基础线索未检查前，"残缺声音"入口尚未出现
    expect(wrapper.text()).not.toContain('戴上手套，握住断骨，听听看')

    const repairButton = wrapper
      .findAll('.choice-option')
      .find((button) => button.text().includes('检查伞骨'))
    expect(repairButton).toBeDefined()
    await repairButton!.trigger('click')
    await flushPromises()

    await advanceUntil(wrapper, () => wrapper.find('.clue-card').exists())

    expect(wrapper.find('.clue-card').text()).toContain('七处修理痕迹')
    expect(game.clueIds).toContain('clue_01')
    expect(wrapper.findAll('.progress-pip--done')).toHaveLength(1)
    expect(wrapper.text()).toContain('已收录 1 / 19')
  })
})
