<script setup lang="ts">
import {computed, ref} from 'vue'
import InputInlineEditor from '../../components/common/InputInlineEditor.vue'
import {t} from '../../lang'
import {Dialog} from '../../lib/dialog'
import {mapError} from '../../lib/error'
import {parseIPPort} from '../../lib/linkandroid'
import {useDeviceStore} from '../../store/modules/device'
import {DeviceRecord, EnumDeviceStatus, EnumDeviceType} from '../../types/Device'
import DeviceActionApp from './DeviceActionApp.vue'
import DeviceActionConnect from './DeviceActionConnect.vue'
import DeviceActionDisconnect from './DeviceActionDisconnect.vue'
import DeviceActionDisplayReset from './DeviceActionDisplayReset.vue'
import DeviceActionMirror from './DeviceActionMirror.vue'
import DeviceActionMirrorApp from './DeviceActionMirrorApp.vue'
import DeviceActionMirrorCamera from './DeviceActionMirrorCamera.vue'
import DeviceActionMirrorOTG from './DeviceActionMirrorOTG.vue'
import DeviceActionRecord from './DeviceActionRecord.vue'
import DeviceActionScreenshot from './DeviceActionScreenshot.vue'
import DeviceActionWifiOff from './DeviceActionWifiOff.vue'
import DeviceActionWifiOn from './DeviceActionWifiOn.vue'
import DeviceStatus from './DeviceStatus.vue'
import DeviceType from './DeviceType.vue'

const props = defineProps<{
    record: DeviceRecord
    selected?: boolean
}>()

const emit = defineEmits<{
    (e: 'toggle'): void
    (e: 'setting'): void
    (e: 'file-manager'): void
    (e: 'adbShell'): void
    (e: 'camera'): void
    (e: 'mirror-app'): void
    (e: 'group-select'): void
}>()

const actionMirror = ref<InstanceType<typeof DeviceActionMirror> | null>(null)

const deviceStore = useDeviceStore()

const rIndex = computed(() => {
    return deviceStore.records.findIndex((r) => r.id === props.record.id)
})

const deviceIP = computed(() => {
    if (props.record.type !== EnumDeviceType.WIFI) return ''
    const parsed = parseIPPort(props.record.id)
    return parsed.ip
})

const deviceGroups = computed(() => {
    return deviceStore.groups.filter((g) => g.deviceIds.includes(props.record.id))
})

const isConnected = computed(() => props.record.status === EnumDeviceStatus.CONNECTED)
const isConnecting = computed(() => props.record.status === EnumDeviceStatus.WAIT_CONNECTING)

/** Only a connected device with preview enabled shows a live frame; stale frames are never shown. */
const hasPreview = computed(
    () => isConnected.value && !!props.record.screenshot && props.record.runtime?.previewImage === 'yes',
)

const previewPlaceholder = computed(() => {
    if (isConnecting.value) return {icon: 'cast', text: t('device.statusConnecting')}
    if (!isConnected.value) return {icon: 'offline', text: t('device.previewOffline')}
    return {icon: 'cast', text: t('device.previewOff')}
})

const doPreviewClick = () => {
    if (isConnected.value) actionMirror.value?.start()
}

const doDelete = async (device: DeviceRecord) => {
    Dialog.confirm(t('device.deleteConfirm')).then(async () => {
        Dialog.loadingOn(t('device.deleting'))
        try {
            await deviceStore.delete(device)
            Dialog.tipSuccess(t('device.deleteSuccess'))
        } catch (e) {
            Dialog.tipError(mapError(e))
        } finally {
            Dialog.loadingOff()
        }
    })
}

const onEditName = async (device: DeviceRecord, name: string) => {
    try {
        await deviceStore.edit(device, {name})
        Dialog.tipSuccess(t('device.editSuccess'))
    } catch (e) {
        Dialog.tipError(mapError(e))
    }
}
</script>

<template>
    <div
        class="hover:shadow-lg bg-white dark:bg-gray-800 shadow border border-solid rounded-lg flex flex-col p-1 cursor-pointer"
        :class="
            selected
                ? 'border-[var(--color-primary)] ring-2 ring-[rgb(var(--primary-2))] dark:ring-[rgb(var(--primary-8))]'
                : 'border-gray-100 dark:border-gray-800'
        "
        @click="emit('toggle')"
    >
        <div class="group flex items-center gap-1 h-8 px-1">
            <i-lucide-check-circle v-if="selected" class="text-[var(--color-primary)] w-3.5 h-3.5 flex-shrink-0" />
            <i-lucide-circle v-else class="text-gray-300 w-3.5 h-3.5 flex-shrink-0" />
            <DeviceType :type="record.type" />
            <div class="flex-1 flex items-center gap-1 min-w-0">
                <span class="truncate text-sm font-medium leading-6">{{ record.name }}</span>
                <div class="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <InputInlineEditor :value="record.name" @change="onEditName(record, $event)">
                        <a class="text-gray-400 hover:text-gray-600" href="javascript:;">
                            <i-lucide-pencil />
                        </a>
                    </InputInlineEditor>
                </div>
            </div>
        </div>
        <div class="flex gap-3">
            <div class="flex-grow min-w-0">
                <div
                    @click.stop="doPreviewClick"
                    class="group/preview relative h-64 bg-gray-100 dark:bg-gray-700 rounded-lg flex items-center justify-center"
                    :class="isConnected ? 'cursor-pointer' : 'cursor-default'"
                    :title="isConnected ? $t('device.mirrorToComputer') : previewPlaceholder.text"
                >
                    <div
                        v-if="hasPreview"
                        class="relative overflow-hidden rounded-xl border-4 border-solid border-black bg-black shadow-lg"
                    >
                        <img :src="record.screenshot as string" class="block max-h-60 max-w-36" alt="" />
                        <div
                            class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-lg bg-black/50 text-[11px] text-white opacity-0 transition-opacity group-hover/preview:opacity-100"
                        >
                            <i-mdi-cast class="text-xl" aria-hidden="true" />
                            {{ $t('device.mirrorToComputer') }}
                        </div>
                    </div>
                    <div
                        v-else
                        class="flex h-60 w-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 px-2 text-gray-400 dark:border-gray-600 dark:text-gray-500"
                        :title="previewPlaceholder.text"
                    >
                        <i-mdi-cellphone-off v-if="previewPlaceholder.icon === 'offline'" class="text-3xl" />
                        <i-lucide-loader v-else-if="isConnecting" class="text-3xl" />
                        <i-lucide-cast v-else class="text-3xl" />
                        <span class="max-w-[6.5rem] text-center text-xs leading-4">{{ previewPlaceholder.text }}</span>
                    </div>
                </div>
            </div>
            <div class="flex-shrink-0 flex flex-col items-center justify-center gap-1 w-10" @click.stop>
                <div
                    class="flex flex-col gap-1"
                    :class="isConnected ? '' : 'pointer-events-none opacity-50'"
                    :inert="!isConnected || undefined"
                >
                    <DeviceActionMirror ref="actionMirror" :device="record" />
                    <DeviceActionApp :device="record" />
                    <a-tooltip :content="$t('device.fileManager')">
                        <a-button
                            class="!h-9 !w-9 !p-0"
                            :aria-label="$t('device.fileManager')"
                            @click="emit('file-manager')"
                        >
                            <template #icon>
                                <i-mdi-folder class="text-[18px] text-gray-400" />
                            </template>
                        </a-button>
                    </a-tooltip>
                    <DeviceActionScreenshot :device="record" />
                    <DeviceActionRecord :device="record" />
                </div>
                <a-tooltip :content="$t('device.moreActions')">
                    <a-dropdown trigger="hover" :popup-max-height="false">
                        <a-button class="!h-9 !w-9 !p-0" :aria-label="$t('device.moreActions')">
                            <template #icon>
                                <i-lucide-ellipsis class="text-[18px] text-gray-400" />
                            </template>
                        </a-button>
                        <template #content>
                            <DeviceActionDisconnect
                                v-if="
                                    record.type === EnumDeviceType.WIFI && record.status === EnumDeviceStatus.CONNECTED
                                "
                                :device="record"
                            />
                            <DeviceActionConnect
                                v-if="
                                    record.type === EnumDeviceType.WIFI &&
                                    record.status === EnumDeviceStatus.DISCONNECTED
                                "
                                :device="record"
                            />
                            <DeviceActionWifiOn v-if="record.type === EnumDeviceType.USB" :device="record" />
                            <DeviceActionWifiOff v-if="record.type === EnumDeviceType.WIFI" :device="record" />
                            <DeviceActionMirrorApp :device="record" @mirror-app="emit('mirror-app')" />
                            <DeviceActionMirrorCamera :device="record" @camera="emit('camera')" />
                            <DeviceActionMirrorOTG v-if="record.type === EnumDeviceType.USB" :device="record" />
                            <a-doption @click="emit('adbShell')">
                                <template #icon>
                                    <i-lucide-terminal />
                                </template>
                                {{ $t('device.commandLine') }}
                            </a-doption>
                            <a-doption v-if="rIndex > 0" @click="deviceStore.doTop(rIndex)">
                                <template #icon>
                                    <i-lucide-pin />
                                </template>
                                {{ $t('device.pinTop') }}
                            </a-doption>
                            <DeviceActionDisplayReset :device="record" />
                            <a-doption @click="emit('setting')">
                                <template #icon>
                                    <i-lucide-settings />
                                </template>
                                {{ $t('device.settings') }}
                            </a-doption>
                            <a-doption v-if="record.status === EnumDeviceStatus.DISCONNECTED" @click="doDelete(record)">
                                <template #icon>
                                    <i-lucide-trash-2 />
                                </template>
                                {{ $t('device.delete') }}
                            </a-doption>
                        </template>
                    </a-dropdown>
                </a-tooltip>
            </div>
        </div>
        <div class="flex items-center gap-2 px-1 h-7 mt-1 text-xs text-gray-400">
            <div class="flex-shrink-0">
                <DeviceStatus :status="record.status" />
            </div>
            <div v-if="record.type === EnumDeviceType.WIFI && deviceIP" class="flex flex-shrink-0 items-center gap-1">
                <i-mdi-ip-network class="w-3.5 h-3.5" aria-hidden="true" />
                <span class="whitespace-nowrap">{{ deviceIP }}</span>
            </div>
            <div
                class="flex min-w-0 items-center gap-1 cursor-pointer hover:text-primary"
                @click.stop="emit('group-select')"
            >
                <template v-if="deviceGroups.length > 0">
                    <div v-for="g in deviceGroups" :key="g.id" class="flex min-w-0 items-center gap-1">
                        <i-mdi-folder-outline class="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                        <span class="truncate whitespace-nowrap">{{ g.name }}</span>
                    </div>
                </template>
                <a-tooltip v-else :content="$t('device.ungrouped')">
                    <div class="flex min-w-0 items-center gap-1">
                        <i-mdi-folder-outline class="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                        <!-- 有 IP 的无线设备位置紧张，只留图标；USB 设备空间足够时给出文字 -->
                        <span v-if="!deviceIP" class="truncate whitespace-nowrap">{{ $t('device.ungrouped') }}</span>
                    </div>
                </a-tooltip>
            </div>
        </div>
    </div>
</template>
