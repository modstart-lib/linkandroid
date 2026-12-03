<script setup lang="ts">
import {DeviceRecord} from '../../types/Device'
import DeviceRecordDialog from './DeviceRecordDialog.vue'
import {onBeforeUnmount, onMounted, ref} from 'vue'
import {testActionSet, testActionUnset} from '../../utils/test'

const recordDialog = ref<InstanceType<typeof DeviceRecordDialog>>()
const props = defineProps<{
    device: DeviceRecord
}>()

onMounted(() => {
    testActionSet('device.record.show', () => recordDialog.value?.show(props.device))
    testActionSet('device.record.fill', (data: any) => recordDialog.value?.testFill(data))
})

onBeforeUnmount(() => {
    testActionUnset('device.record.show')
    testActionUnset('device.record.fill')
})
</script>

<template>
    <a-tooltip :content="$t('device.record')">
        <a-button class="!h-10 !w-10 !p-0" @click="recordDialog?.show(props.device)">
            <template #icon>
                <i-mdi-video class="text-[18px] text-gray-400" />
            </template>
        </a-button>
    </a-tooltip>
    <DeviceRecordDialog ref="recordDialog" />
</template>

<style scoped></style>
