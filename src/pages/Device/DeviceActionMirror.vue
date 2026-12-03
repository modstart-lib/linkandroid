<script setup lang="ts">
import {DeviceRecord} from '../../types/Device'
import {useDeviceStore} from '../../store/modules/device'
import {Dialog} from '../../lib/dialog'
import {t} from '../../lang'

const props = defineProps<{
    device: DeviceRecord
}>()

const deviceStore = useDeviceStore()

const doMirror = async () => {
    await deviceStore.doMirror(props.device)
}
const start = () => {
    // 进程已经结束的残留控制器不算在投屏，会自动清掉并重新拉起
    if (deviceStore.isMirroring(props.device)) {
        Dialog.tipError(t('device.alreadyMirroring'))
        return
    }
    doMirror().then()
}
defineExpose({
    start,
})
</script>

<template>
    <a-tooltip :content="$t('device.mirrorToComputer')">
        <a-button
            class="!h-10 !w-10 !p-0"
            :type="deviceStore.isMirroring(device) ? 'primary' : undefined"
            @click="doMirror()"
        >
            <template #icon>
                <i-mdi-cast class="text-[18px]" :class="deviceStore.isMirroring(device) ? '' : 'text-gray-400'" />
            </template>
        </a-button>
    </a-tooltip>
</template>

<style scoped></style>
