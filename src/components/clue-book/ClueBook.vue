<script setup lang="ts">
import { computed } from 'vue'
import { listClues } from '@/systems/content/clueCatalog'

const props = defineProps<{
  unlockedIds: readonly string[]
  highlightId?: string | null
}>()

const clues = listClues()
const unlockedSet = computed(() => new Set(props.unlockedIds))
const unlockedCount = computed(
  () => clues.filter((clue) => unlockedSet.value.has(clue.id)).length,
)
</script>

<template>
  <section class="clue-book" aria-label="线索册">
    <header class="clue-book__header">
      <h2 class="clue-book__title">线索册</h2>
      <p class="clue-book__count">已收录 {{ unlockedCount }} / {{ clues.length }}</p>
    </header>

    <ol class="clue-book__list">
      <li
        v-for="clue in clues"
        :key="clue.id"
        class="clue-item"
        :class="{
          'clue-item--locked': !unlockedSet.has(clue.id),
          'clue-item--highlight': highlightId === clue.id,
        }"
      >
        <template v-if="unlockedSet.has(clue.id)">
          <p class="clue-item__meta">线索 {{ clue.number }} · {{ clue.category }}</p>
          <h3 class="clue-item__name">{{ clue.name }}</h3>
          <p v-if="clue.quote" class="clue-item__quote">“{{ clue.quote }}”</p>
          <p class="clue-item__text">{{ clue.notebook_text }}</p>
          <p v-if="clue.recycle" class="clue-item__foot">回收位置：{{ clue.recycle }}</p>
        </template>
        <template v-else>
          <p class="clue-item__meta">线索 {{ clue.number }}</p>
          <h3 class="clue-item__name">仍有未听完的话</h3>
        </template>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.clue-book {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.clue-book__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
}

.clue-book__title {
  margin: 0;
  color: var(--scene-text);
  font-family: var(--font-sans);
  font-size: var(--font-size-lg);
  letter-spacing: 0.08em;
}

.clue-book__count {
  margin: 0;
  color: var(--scene-muted);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
}

.clue-book__list {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.clue-item {
  padding: var(--space-4);
  border: 1px solid var(--scene-border);
  border-left: 3px solid var(--scene-accent);
  border-radius: var(--radius-md);
  background: var(--scene-surface);
  color: var(--scene-text);
  transition:
    border-color 0.2s ease,
    opacity 0.2s ease;
}

.clue-item--locked {
  padding: var(--space-2) var(--space-3);
  border-style: dashed;
  border-left-style: dashed;
  border-left-color: var(--scene-border);
  background: transparent;
  color: var(--scene-muted);
}

.clue-item--locked .clue-item__name {
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  font-weight: 400;
}

.clue-item--highlight {
  animation: clue-highlight 0.9s ease;
}

.clue-item__meta {
  margin: 0 0 var(--space-1);
  color: var(--scene-accent);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
  letter-spacing: 0.06em;
}

.clue-item--locked .clue-item__meta {
  color: var(--scene-muted);
}

.clue-item__name {
  margin: 0;
  color: inherit;
  font-family: var(--font-serif);
  font-size: var(--font-size-md);
  font-weight: 600;
}

.clue-item__quote {
  margin: var(--space-2) 0 0;
  color: var(--scene-text);
  font-family: var(--font-serif);
  font-size: var(--font-size-sm);
}

.clue-item__text {
  margin: var(--space-2) 0 0;
  color: inherit;
  font-family: var(--font-serif);
  font-size: var(--font-size-sm);
  line-height: 1.8;
}

.clue-item__foot {
  margin: var(--space-2) 0 0;
  color: var(--scene-muted);
  font-family: var(--font-sans);
  font-size: var(--font-size-sm);
}

@keyframes clue-highlight {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--scene-accent) 45%, transparent);
  }

  100% {
    box-shadow: 0 0 0 12px transparent;
  }
}
</style>
