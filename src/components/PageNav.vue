<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import {useRouter} from 'vue-router'
import {t} from '../lang'
import defaultAvatar from '../assets/image/avatar.svg'
import {AppConfig} from '../config'


const route = useRouter()
const doFeedback = () => {
    window.$mapi.app.windowOpen('feedback')
}


const activeTab = computed(() => {
    switch (route.currentRoute.value.path) {
        case '/home':
            return 'home'
        case '/device':
            return 'device'
        case '/ai':
            return 'ai'
        case '/task':
            return 'task'
        case '/setting':
            return 'setting'
    }
})


</script>

<template>
    <div class="flex flex-col h-full border-r border-gray-200 dark:border-gray-800">
        
        <div class="flex-grow min-h-0 overflow-y-auto">
            <div class="flex min-h-full flex-col">
                <div class="flex-grow mt-2">
                    <a
                        class="page-nav-item block text-center py-3"
                        :class="activeTab === 'device' ? 'active' : ''"
                        @click="$router.push('/device')"
                        href="javascript:;"
                    >
                        <div class="flex justify-center">
                            <i-lucide-smartphone class="text-xl" />
                        </div>
                        <div class="text-sm">{{ $t('nav.device') }}</div>
                    </a>
                    <a
                        class="page-nav-item block text-center py-3"
                        :class="activeTab === 'ai' ? 'active' : ''"
                        @click="$router.push('/ai')"
                        href="javascript:;"
                    >
                        <div class="flex justify-center">
                            <i-lucide-bot class="text-xl" />
                        </div>
                        <div class="text-sm">{{ $t('nav.ai') }}</div>
                    </a>
                    <a
                        class="page-nav-item block text-center py-3"
                        :class="activeTab === 'task' ? 'active' : ''"
                        @click="$router.push('/task')"
                        href="javascript:;"
                    >
                        <div class="flex justify-center">
                            <i-lucide-workflow class="text-xl" />
                        </div>
                        <div class="text-sm">{{ $t('nav.task') }}</div>
                    </a>
                    <a
                        class="page-nav-item block text-center py-3"
                        :class="activeTab === 'setting' ? 'active' : ''"
                        @click="$router.push('/setting')"
                        href="javascript:;"
                    >
                        <div class="flex justify-center">
                            <i-lucide-settings class="text-xl" />
                        </div>
                        <div class="text-sm">{{ $t('nav.setting') }}</div>
                    </a>
                </div>
                <div v-if="!!AppConfig.feedbackUrl" class="flex-shrink-0 pb-2">
                    <a
                        data-testid="nav-feedback-entry"
                        class="page-nav-item block text-center py-3"
                        @click="doFeedback"
                        href="javascript:;"
                    >
                        <div class="flex justify-center">
                            <i-lucide-headset class="text-xl" aria-hidden="true" />
                        </div>
                        <div class="whitespace-nowrap text-[13px] leading-5">{{ $t('nav.feedback') }}</div>
                    </a>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped></style>
