<script setup lang="ts">
/**
 * Unified page header: icon + title (+ optional summary) on the left, actions on the right.
 * Every top-level page uses this so titles, spacing and action placement stay identical.
 */
defineProps<{
    title: string
    subtitle?: string
}>()
</script>

<template>
    <div class="pb-header flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:px-6 md:py-4">
        <div class="flex min-w-0 flex-col">
            <div class="flex items-center gap-2 text-3xl font-bold max-md:text-2xl">
                <slot name="icon" />
                <span class="truncate">{{ title }}</span>
            </div>
            <div v-if="subtitle" class="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{{ subtitle }}</div>
        </div>
        <div v-if="$slots.actions" class="ml-auto flex shrink-0 items-center gap-2">
            <slot name="actions" />
        </div>
    </div>
</template>
