<script setup lang="ts">
import {DeviceRecord} from '../../types/Device'
import DeviceAppManagerDialog from './DeviceAppManagerDialog.vue'
import DeviceAppInstallDialog from './DeviceAppInstallDialog.vue'
import {onBeforeUnmount, onMounted, ref} from 'vue'
import {testActionSet, testActionUnset} from '../../utils/test'

const appManagerDialog = ref<InstanceType<typeof DeviceAppManagerDialog> | null>(null)
const appInstallDialog = ref<InstanceType<typeof DeviceAppInstallDialog> | null>(null)
const props = defineProps<{
    device: DeviceRecord
}>()

onMounted(() => {
    testActionSet('device.appManager.show', () => appManagerDialog.value?.show(props.device))
    testActionSet('device.appInstall.show', () => appInstallDialog.value?.show(props.device))
})

onBeforeUnmount(() => {
    testActionUnset('device.appManager.show')
    testActionUnset('device.appInstall.show')
})
</script>

<template>
    <a-tooltip :content="$t('device.appManagement')">
        <a-dropdown trigger="hover">
            <a-button class="!h-10 !w-10 !p-0">
                <template #icon>
                    <i-mdi-android class="text-[18px]" />
                </template>
            </a-button>
            <template #content>
                <a-doption @click="appManagerDialog?.show(props.device)">{{ $t('device.manageApps') }} </a-doption>
                <a-doption @click="appInstallDialog?.show(props.device)">{{ $t('device.installApp') }} </a-doption>
            </template>
        </a-dropdown>
    </a-tooltip>
    <DeviceAppManagerDialog ref="appManagerDialog" />
    <DeviceAppInstallDialog ref="appInstallDialog" />
</template>

<style scoped></style>
