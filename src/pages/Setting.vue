<script setup lang="ts">
import {nextTick, onBeforeUnmount, onMounted, ref} from 'vue'
import SettingAbout from '../components/Setting/SettingAbout.vue'
import SettingBasic from '../components/Setting/SettingBasic.vue'
import SettingCli from '../components/Setting/SettingCli.vue'
import SettingPython from '../components/Setting/SettingPython.vue'
import SettingShortcut from '../components/Setting/SettingShortcut.vue'
import {t} from '../lang'

import {testActionSet, testActionUnset} from '../utils/test'
import IconBot from '~icons/lucide/bot'
import IconCode from '~icons/lucide/code'
import IconKeyboard from '~icons/lucide/keyboard'
import IconPackage from '~icons/lucide/package'
import IconSettings from '~icons/lucide/settings'
import IconUser from '~icons/lucide/user'

const activeTab = ref('basic')

interface SettingTab {
    key: string
    labelKey: string
    icon: any
}

const tabs: SettingTab[] = [
    {key: 'basic', labelKey: 'page.setting.basic', icon: IconSettings},
    
    {key: 'python', labelKey: 'setting.python.tab', icon: IconPackage},
    {key: 'shortcut', labelKey: 'page.setting.shortcut', icon: IconKeyboard},
    {key: 'cli', labelKey: 'page.setting.cli', icon: IconCode},
    {key: 'about', labelKey: 'page.setting.about', icon: IconUser},
]

const doSelectTab = (key: string) => {
    activeTab.value = key
}

onMounted(() => {
    testActionSet('setting.ready', async () => {})
    testActionSet('setting.tab.basic', () => {
        activeTab.value = 'basic'
    })
    
    testActionSet('setting.tab.cli', () => {
        activeTab.value = 'cli'
    })
    testActionSet('setting.tab.python', () => {
        activeTab.value = 'python'
    })
    testActionSet('setting.tab.shortcut', () => {
        activeTab.value = 'shortcut'
    })
    testActionSet('setting.tab.about', () => {
        activeTab.value = 'about'
    })
    // 截图钩子：setting-about 截图前切到「关于」页签
    testActionSet('setting-about.prepare', async () => {
        activeTab.value = 'about'
        await nextTick()
    })
})

onBeforeUnmount(() => {
    testActionUnset('setting.ready')
    testActionUnset('setting.tab.basic')
    
    testActionUnset('setting.tab.cli')
    testActionUnset('setting.tab.python')
    testActionUnset('setting.tab.shortcut')
    testActionUnset('setting.tab.about')
    testActionUnset('setting-about.prepare')
})
</script>

<style lang="less" scoped>
.setting-tab {
    color: var(--color-text);
    transition:
        background-color 0.2s ease,
        color 0.2s ease;

    &:hover {
        background-color: rgba(0, 0, 0, 0.04);
    }
}

.tab-active {
    background-color: var(--color-bg-page-nav-active);
    color: var(--color-text-page-nav-active);

    &:hover {
        background-color: var(--color-bg-page-nav-active);
    }
}

[data-theme='dark'] {
    .setting-tab:hover {
        background-color: rgba(255, 255, 255, 0.06);
    }
}
</style>

<template>
    <div class="flex select-none">
        <div
            class="p-6 w-48 flex-shrink-0 border-r border-solid border-gray-100 dark:border-gray-800"
            role="tablist"
            aria-orientation="vertical"
        >
            <div
                v-for="tab in tabs"
                :key="tab.key"
                class="setting-tab p-2 rounded-lg mb-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--primary-6))]"
                :class="activeTab === tab.key ? 'tab-active' : ''"
                :data-testid="`setting-tab-${tab.key}`"
                role="tab"
                tabindex="0"
                :aria-selected="activeTab === tab.key"
                @click="doSelectTab(tab.key)"
                @keydown.enter.prevent="doSelectTab(tab.key)"
                @keydown.space.prevent="doSelectTab(tab.key)"
            >
                <div class="text-base flex items-center gap-2 whitespace-nowrap">
                    <component :is="tab.icon" aria-hidden="true" />
                    {{ t(tab.labelKey) }}
                </div>
            </div>
        </div>
        <div class="flex-grow overflow-y-auto" style="height: calc(100vh - var(--window-header-height))">
            <div v-show="activeTab === 'basic'">
                <div class="p-6">
                    <div class="text-3xl font-bold mb-6 flex items-center gap-2">
                        <i-lucide-settings class="text-3xl" />
                        <span>{{ t('page.setting.basic') }}</span>
                    </div>
                    <SettingBasic />
                </div>
            </div>
            
            <div v-show="activeTab === 'python'">
                <div class="p-6">
                    <div class="text-3xl font-bold mb-6 flex items-center gap-2">
                        <i-lucide-package class="text-3xl" />
                        <span>{{ t('setting.python.tab') }}</span>
                    </div>
                    <SettingPython />
                </div>
            </div>
            <div v-show="activeTab === 'shortcut'">
                <div class="p-6">
                    <div class="text-3xl font-bold mb-6 flex items-center gap-2">
                        <i-lucide-keyboard class="text-3xl" />
                        <span>{{ t('page.setting.shortcut') }}</span>
                    </div>
                    <SettingShortcut />
                </div>
            </div>
            <div v-show="activeTab === 'cli'">
                <div class="p-6">
                    <div class="text-3xl font-bold mb-6 flex items-center gap-2">
                        <i-lucide-code class="text-3xl" />
                        <span>{{ t('page.setting.cli') }}</span>
                    </div>
                    <SettingCli />
                </div>
            </div>
            <div v-show="activeTab === 'about'">
                <div class="p-6">
                    <div class="text-3xl font-bold mb-6 flex items-center gap-2">
                        <i-lucide-user class="text-3xl" />
                        <span>{{ t('page.setting.about') }}</span>
                    </div>
                    <SettingAbout />
                </div>
            </div>
        </div>
    </div>
</template>
