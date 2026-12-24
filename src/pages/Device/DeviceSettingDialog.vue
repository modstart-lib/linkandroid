<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref} from 'vue'
import {testActionSet, testActionUnset} from '../../utils/test'
import SettingItemYesNo from '../../components/common/SettingItemYesNo.vue'
import {t} from '../../lang'
import {useDeviceStore} from '../../store/modules/device'
import {DeviceRecord, EnumDeviceType} from '../../types/Device'
import {Dialog} from '../../lib/dialog'
import {mapError} from '../../lib/error'
import {parseIPPort} from '../../lib/linkandroid'
import {hasInvalidWindowSetting} from '../../lib/mirrorArgs'

const deviceStore = useDeviceStore()
const visible = ref(false)
const formData = ref({
    trayShow: 'no',
    autoMirror: '',
    dimWhenMirror: '',
    alwaysTop: '',
    mirrorSound: '',
    previewImage: '',
    videoBitRate: '',
    maxFps: '',
    scrcpyArgs: '',
    panelShow: '',
    powerSaveBlock: '',
    windowBorderless: '',
    keyboardMode: '',
    windowWidth: '',
    windowHeight: '',
    windowX: '',
    windowY: '',
    host: '',
    port: '',
})

const keyboardModeOptions = computed(() => [
    {label: t('device.keyboardModeDefault'), value: ''},
    {label: t('device.keyboardModeSdk'), value: 'sdk'},
    {label: t('device.keyboardModeUhid'), value: 'uhid'},
    {label: t('device.keyboardModeAoa'), value: 'aoa'},
    {label: t('device.keyboardModeDisabled'), value: 'disabled'},
])

const bitratePresets = ['2M', '4M', '6M', '8M', '10M', '12M', '16M', '20M', '40M', '50M']
const fpsPresets = ['30', '60', '90', '120', '144', '240']

const videoBitRateOptions = computed(() => {
    const current = formData.value.videoBitRate
    const presets = bitratePresets.map((v) => ({label: v, value: v}))
    if (current && !bitratePresets.includes(current)) {
        presets.unshift({label: `${current} (${t('common.custom')})`, value: current})
    }
    return [{label: t('device.emptyConfigPlaceholder'), value: ''}, ...presets]
})

const maxFpsOptions = computed(() => {
    const current = formData.value.maxFps
    const presets = fpsPresets.map((v) => ({label: v, value: v}))
    if (current && !fpsPresets.includes(current)) {
        presets.unshift({label: `${current} (${t('common.custom')})`, value: current})
    }
    return [{label: t('device.emptyConfigPlaceholder'), value: ''}, ...presets]
})
const device = ref<DeviceRecord | null>(null)
const infoColumns = [
    {
        title: t('device.fieldName'),
        dataIndex: 'name',
        width: 200,
    },
    {
        title: t('device.fieldValue'),
        dataIndex: 'value',
    },
]

const deviceDataInfo = computed(() => {
    return Object.entries(device.value?.raw || {}).map(([name, value]) => {
        return {name, value}
    })
})
const show = (record: DeviceRecord) => {
    device.value = record
    formData.value.autoMirror = record.setting?.autoMirror || ''
    formData.value.trayShow = record.setting?.trayShow === 'yes' ? 'yes' : 'no'
    formData.value.dimWhenMirror = record.setting?.dimWhenMirror || ''
    formData.value.alwaysTop = record.setting?.alwaysTop || ''
    formData.value.mirrorSound = record.setting?.mirrorSound || ''
    formData.value.previewImage = record.setting?.previewImage || ''
    formData.value.videoBitRate = record.setting?.videoBitRate || ''
    formData.value.maxFps = record.setting?.maxFps || ''
    formData.value.scrcpyArgs = record.setting?.scrcpyArgs || ''
    formData.value.panelShow = record.setting?.panelShow || ''
    formData.value.powerSaveBlock = record.setting?.powerSaveBlock || ''
    formData.value.windowBorderless = record.setting?.windowBorderless || ''
    formData.value.keyboardMode = record.setting?.keyboardMode || ''
    formData.value.windowWidth = record.setting?.windowWidth || ''
    formData.value.windowHeight = record.setting?.windowHeight || ''
    formData.value.windowX = record.setting?.windowX || ''
    formData.value.windowY = record.setting?.windowY || ''
    formData.value.port = record.type === EnumDeviceType.WIFI ? String(parseIPPort(record.id).port) : ''
    formData.value.host = record.type === EnumDeviceType.WIFI ? parseIPPort(record.id).ip : ''
    visible.value = true
}

const doSubmit = async () => {
    if (!device.value) return
    if (device.value.type === EnumDeviceType.WIFI) {
        const host = formData.value.host.trim()
        const portStr = formData.value.port.trim()
        if (!host || !portStr) {
            Dialog.tipError(t('device.connectPortRequired'))
            return
        }
        const networkPort = parseInt(portStr)
        if (!Number.isInteger(networkPort) || networkPort < 1 || networkPort > 65535) {
            Dialog.tipError(t('device.connectPortRequired'))
            return
        }
    }
    if (hasInvalidWindowSetting(formData.value)) {
        Dialog.tipError(t('device.windowInvalid'))
        return
    }
    Dialog.loadingOn(t('device.connecting'))
    try {
        await deviceStore.updateSetting(device.value.id, {
            autoMirror: formData.value.autoMirror,
            trayShow: formData.value.trayShow,
            dimWhenMirror: formData.value.dimWhenMirror,
            alwaysTop: formData.value.alwaysTop,
            mirrorSound: formData.value.mirrorSound,
            previewImage: formData.value.previewImage,
            videoBitRate: formData.value.videoBitRate,
            maxFps: formData.value.maxFps,
            scrcpyArgs: formData.value.scrcpyArgs,
            panelShow: formData.value.panelShow,
            powerSaveBlock: formData.value.powerSaveBlock,
            windowBorderless: formData.value.windowBorderless,
            keyboardMode: formData.value.keyboardMode,
            windowWidth: formData.value.windowWidth,
            windowHeight: formData.value.windowHeight,
            windowX: formData.value.windowX,
            windowY: formData.value.windowY,
        })
        if (device.value.type === EnumDeviceType.WIFI) {
            await deviceStore.updateNetworkPort(
                device.value,
                formData.value.host.trim(),
                parseInt(formData.value.port.trim()),
            )
        }
        visible.value = false
    } catch (error) {
        Dialog.tipError(mapError(error))
    } finally {
        Dialog.loadingOff()
    }
}

const fillForm = (data: Partial<typeof formData.value>) => {
    formData.value = {...formData.value, ...data}
}

onMounted(() => {
    testActionSet('device.setting.show', (data: any) => {
        const deviceId = data?.deviceId
        const record = deviceId ? deviceStore.records.find((r) => r.id === deviceId) : deviceStore.records[0]
        if (record) show(record)
    })
    testActionSet('device.setting.fill', (data: any) => fillForm(data))
    testActionSet('device.setting.submit', () => doSubmit())
})

onUnmounted(() => {
    testActionUnset('device.setting.show')
    testActionUnset('device.setting.fill')
    testActionUnset('device.setting.submit')
})

defineExpose({
    show,
    fillForm,
    doSubmit,
})
</script>

<template>
    <a-modal v-model:visible="visible" width="min(640px, 95vw)" title-align="start">
        <template #title>
            <i-lucide-smartphone />
            {{ $t('device.settingsFor') }} {{ device?.id }}
        </template>
        <template #footer>
            <a-button type="primary" @click="doSubmit">
                {{ $t('common.save') }}
            </a-button>
        </template>
        <div v-if="visible" class="-mx-5 -my-6">
            <div class="p-5" style="max-height: calc(100vh - 15rem); overflow-y: auto">
                <div>
                    <div class="font-bold text-xl mb-3">
                        {{ $t('device.title') }}
                    </div>
                    <div v-if="device?.type === EnumDeviceType.WIFI" class="flex mb-3">
                        <div class="flex-grow">
                            <div>{{ $t('device.ipAddress') }}</div>
                            <div class="text-gray-400 text-xs">{{ $t('device.wirelessIpChangeHint') }}</div>
                        </div>
                        <div>
                            <a-input v-model="formData.host" style="width: 16rem" />
                        </div>
                    </div>
                    <div v-if="device?.type === EnumDeviceType.WIFI" class="flex mb-3">
                        <div class="flex-grow">
                            <div>{{ $t('device.port') }}</div>
                            <div class="text-gray-400 text-xs">{{ $t('device.wirelessPortChangeHint') }}</div>
                        </div>
                        <div>
                            <a-input v-model="formData.port" style="width: 16rem" />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">{{ $t('device.autoMirror') }}</div>
                        <div class="">
                            <SettingItemYesNoDefault v-model="formData.autoMirror" />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">
                            <div>{{ $t('device.trayShow') }}</div>
                            <div class="text-gray-400 text-xs">{{ $t('device.trayShowHint') }}</div>
                        </div>
                        <div class="">
                            <SettingItemYesNo v-model="formData.trayShow" />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">{{ $t('device.dimWhenMirror') }}</div>
                        <div class="">
                            <SettingItemYesNoDefault v-model="formData.dimWhenMirror" />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">{{ $t('device.alwaysTop') }}</div>
                        <div class="">
                            <SettingItemYesNoDefault v-model="formData.alwaysTop" />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">{{ $t('device.mirrorSound') }}</div>
                        <div class="">
                            <SettingItemYesNoDefault v-model="formData.mirrorSound" />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">{{ $t('device.previewImage') }}</div>
                        <div class="">
                            <SettingItemYesNoDefault v-model="formData.previewImage" />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">{{ $t('device.panelShow') }}</div>
                        <div class="">
                            <SettingItemYesNoDefault v-model="formData.panelShow" />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">{{ $t('device.powerSaveBlock') }}</div>
                        <div class="">
                            <SettingItemYesNoDefault v-model="formData.powerSaveBlock" />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">{{ $t('device.windowBorderless') }}</div>
                        <div class="">
                            <SettingItemYesNoDefault v-model="formData.windowBorderless" />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">
                            <div>{{ $t('device.keyboardMode') }}</div>
                            <div class="text-gray-400 text-xs">{{ $t('device.keyboardModeHint') }}</div>
                        </div>
                        <div class="">
                            <a-select
                                v-model="formData.keyboardMode"
                                style="width: 16rem"
                                size="small"
                                :options="keyboardModeOptions"
                            />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">
                            <div>{{ $t('device.windowSize') }}</div>
                            <div class="text-gray-400 text-xs">{{ $t('device.windowSizeHint') }}</div>
                        </div>
                        <div class="flex gap-2" style="width: 16rem">
                            <a-input
                                v-model="formData.windowWidth"
                                size="small"
                                class="flex-1 min-w-0"
                                :placeholder="$t('device.windowAutoPlaceholder')"
                                :aria-label="$t('device.windowWidthLabel')"
                            >
                                <template #prefix>{{ $t('device.windowWidthShort') }}</template>
                            </a-input>
                            <a-input
                                v-model="formData.windowHeight"
                                size="small"
                                class="flex-1 min-w-0"
                                :placeholder="$t('device.windowAutoPlaceholder')"
                                :aria-label="$t('device.windowHeightLabel')"
                            >
                                <template #prefix>{{ $t('device.windowHeightShort') }}</template>
                            </a-input>
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">
                            <div>{{ $t('device.windowPosition') }}</div>
                            <div class="text-gray-400 text-xs">{{ $t('device.windowPositionHint') }}</div>
                        </div>
                        <div class="flex gap-2" style="width: 16rem">
                            <a-input
                                v-model="formData.windowX"
                                size="small"
                                class="flex-1 min-w-0"
                                :placeholder="$t('device.windowAutoPlaceholder')"
                                :aria-label="$t('device.windowXLabel')"
                            >
                                <template #prefix>X</template>
                            </a-input>
                            <a-input
                                v-model="formData.windowY"
                                size="small"
                                class="flex-1 min-w-0"
                                :placeholder="$t('device.windowAutoPlaceholder')"
                                :aria-label="$t('device.windowYLabel')"
                            >
                                <template #prefix>Y</template>
                            </a-input>
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">
                            <div>{{ $t('device.videoBitRate') }}</div>
                            <div class="text-gray-400 text-xs">{{ $t('device.videoBitRateHint') }}</div>
                        </div>
                        <div class="">
                            <a-select
                                v-model="formData.videoBitRate"
                                style="width: 16rem"
                                size="small"
                                allow-search
                                allow-create
                                :options="videoBitRateOptions"
                                :placeholder="$t('device.emptyConfigPlaceholder')"
                            />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">
                            <div>{{ $t('device.maxFps') }}</div>
                            <div class="text-gray-400 text-xs">{{ $t('device.maxFpsHint') }}</div>
                        </div>
                        <div class="">
                            <a-select
                                v-model="formData.maxFps"
                                style="width: 16rem"
                                size="small"
                                allow-search
                                allow-create
                                :options="maxFpsOptions"
                                :placeholder="$t('device.emptyConfigPlaceholder')"
                            />
                        </div>
                    </div>
                    <div class="flex mb-3">
                        <div class="flex-grow">
                            <div>{{ $t('device.customArgs') }}</div>
                            <div class="text-gray-400 text-xs">{{ $t('device.customArgsHint') }}</div>
                        </div>
                        <div class="">
                            <a-input
                                v-model="formData.scrcpyArgs"
                                size="small"
                                :placeholder="'--lock-video-orientation=0 --crop 720:1280:0:0'"
                            />
                        </div>
                    </div>
                    <div class="font-bold text-xl mb-3">
                        {{ $t('device.other') }}
                    </div>
                    <div class="w-full">
                        <a-table
                            :columns="infoColumns"
                            size="small"
                            width="100%"
                            :data="deviceDataInfo"
                            :pagination="false"
                        />
                    </div>
                </div>
            </div>
        </div>
    </a-modal>
</template>
