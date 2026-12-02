<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref} from 'vue'
import {t} from '../../lang'
import {Dialog} from '../../lib/dialog'
import {sleep, TimeUtil} from '../../lib/util'
import {DeviceRecord, EnumDeviceStatus} from '../../types/Device'

const visible = ref(false)
const device = ref({} as DeviceRecord)
const recordData = ref({
    status: 'idle',
    format: 'mp4',
    devicePath: '',
    localTempDir: '',
    localTempMp4Path: null,
    resultPath: {
        mp4: '',
        gif: '',
    },
    startTimeInMs: 0,
    endTimeInMs: 0,
    duration: 0,
    timeLimit: 180,
    limitReached: false,
    mp4Param: {},
    gifParam: {
        fps: 10,
    },
    errorMessage: '',
    fallbackUsed: false,
} as {
    status: 'idle' | 'recording' | 'converting' | 'done' | 'fail'
    format: 'mp4' | 'gif'
    devicePath: string | null
    localTempDir: string | null
    localTempMp4Path: string | null
    resultPath: {
        mp4: string | null
        gif: string | null
    }
    startTimeInMs: number
    endTimeInMs: number
    duration: number
    timeLimit: number
    limitReached: boolean
    mp4Param: {}
    gifParam: {
        fps: number
    }
    errorMessage: string
    fallbackUsed: boolean
})
const recordTime = computed(() => {
    return TimeUtil.secondsToTime(recordData.value.duration)
})
const recordTimeLimit = computed(() => {
    return TimeUtil.secondsToTime(recordData.value.timeLimit)
})
const show = (d: DeviceRecord) => {
    if (EnumDeviceStatus.CONNECTED !== d.status) {
        Dialog.tipError(t('device.notConnected'))
        return
    }
    device.value = d
    recordData.value.status = 'idle'
    recordData.value.format = 'mp4'
    recordData.value.duration = 0
    recordData.value.limitReached = false
    recordData.value.errorMessage = ''
    visible.value = true
}

let recordController: any = null

const doRecordStart = async () => {
    recordData.value.status = 'recording'
    recordData.value.startTimeInMs = Date.now()
    recordData.value.endTimeInMs = 0
    recordData.value.duration = 0
    recordData.value.limitReached = false
    recordData.value.devicePath = null
    recordData.value.localTempDir = null
    recordData.value.localTempMp4Path = null
    recordData.value.resultPath.mp4 = null
    recordData.value.resultPath.gif = null
    recordData.value.errorMessage = ''
    recordData.value.fallbackUsed = false
    // console.log('doRecordStart.start')
    // 降级录制的文件直接写在这个目录里，关闭弹窗时一并清理
    recordData.value.localTempDir = await $mapi.file.tempDir()
    recordController = await $mapi.adb.screenrecord(device.value.id, {
        localDir: recordData.value.localTempDir,
        progress: (type: string, data: any) => {
            if (type === 'success') {
                recordData.value.limitReached = !!data?.limitReached
                if (recordData.value.limitReached) {
                    $mapi.app.toast(t('device.recordLimitReached', {time: recordTimeLimit.value}))
                }
                doRecordProcess().then()
            } else if (type === 'restart') {
                // 手机自带的录屏命令不可用，已改用内置录制：文件写在电脑上，计时重新开始
                recordData.value.devicePath = null
                recordData.value.errorMessage = ''
                recordData.value.fallbackUsed = true
                recordData.value.startTimeInMs = Date.now()
                recordData.value.duration = 0
            } else if (type === 'error') {
                recordData.value.status = 'fail'
                recordData.value.errorMessage = data?.message || ''
            }
        },
    })
    recordData.value.devicePath = recordController.devicePath
    recordData.value.timeLimit = recordController.timeLimit || recordData.value.timeLimit
    recordData.value.errorMessage = recordController.errorMessage || ''
    // console.log('doRecordStart.end', recordController)
}

const doRecordStop = async () => {
    // console.log('doRecordStart.stop', recordController)
    if (recordController) {
        recordController.stop()
    }
}

const doRecordProcess = async () => {
    recordData.value.status = 'converting'
    await sleep(1000)
    if (!recordData.value.localTempDir) {
        recordData.value.localTempDir = await $mapi.file.tempDir()
    }
    let localTempMp4Path = recordData.value.localTempDir + '/record.mp4'
    if ('scrcpy' === recordController?.mode && recordController?.localPath) {
        // 内置录制直接写在电脑上：跳过「从手机拉回」与「删手机文件」
        localTempMp4Path = recordController.localPath
    } else {
        await $mapi.adb.filePull(device.value.id, recordData.value.devicePath as string, localTempMp4Path)
        await $mapi.adb.fileDelete(device.value.id, recordData.value.devicePath as string)
    }
    recordData.value.localTempMp4Path = localTempMp4Path
    const resultPath = recordData.value.localTempDir + '/result.' + recordData.value.format
    try {
        switch (recordData.value.format) {
            case 'mp4':
                await $mapi.app.spawnBinary('ffmpeg', ['-i', localTempMp4Path, '-vcodec', 'libx264', resultPath])
                break
            case 'gif':
                await $mapi.app.spawnBinary('ffmpeg', [
                    '-i',
                    localTempMp4Path,
                    '-vf',
                    `fps=${recordData.value.gifParam.fps}`,
                    '-c:v',
                    'gif',
                    resultPath,
                ])
                break
            default:
                recordData.value.status = 'fail'
                return
        }
    } catch (e) {
        recordData.value.status = 'fail'
        return
    }
    if (!(await $mapi.file.exists(resultPath))) {
        recordData.value.status = 'fail'
        return
    }
    recordData.value.resultPath[recordData.value.format] = resultPath
    recordData.value.status = 'done'
}

const doRecordDownload = async () => {
    let path = await $mapi.file.openSave({
        defaultPath: t('device.record') + '_' + TimeUtil.datetimeString(),
    })
    if (!path) {
        return
    }
    const formatRegx = new RegExp(`\.${recordData.value.format}$`)
    if (!formatRegx.test(path)) {
        path += '.' + recordData.value.format
    }
    if (await $mapi.file.exists(path)) {
        await $mapi.file.deletes(path)
    }
    let fromPath = recordData.value.resultPath[recordData.value.format] as string
    await $mapi.file.copy(fromPath, path)
    Dialog.tipSuccess(t('device.downloadSuccess'))
}

const doClose = async () => {
    // 录制失败时还没有临时目录，删除这一步出错也不能挡住关闭
    const localTempDir = recordData.value.localTempDir
    if (localTempDir) {
        try {
            await $mapi.file.deletes(localTempDir)
        } catch (e) {
            console.warn('record.close.cleanup.fail', e)
        }
    }
    visible.value = false
}

let durationRefreshTimer: any = null
onMounted(() => {
    durationRefreshTimer = setInterval(() => {
        if (recordData.value.status === 'recording') {
            recordData.value.endTimeInMs = Date.now()
            recordData.value.duration = Math.floor(
                (recordData.value.endTimeInMs - recordData.value.startTimeInMs) / 1000,
            )
        }
    }, 1000)
})
onBeforeUnmount(() => {
    clearInterval(durationRefreshTimer)
})

const testFill = (data: any) => {
    visible.value = true
    Object.assign(recordData.value, data || {})
}

defineExpose({
    show,
    testFill,
})
</script>

<template>
    <a-modal
        v-model:visible="visible"
        width="min(640px, 95vw)"
        :closable="false"
        :mask-closable="false"
        :footer="false"
        :esc-to-close="false"
        title-align="start"
    >
        <template #title>
            <div class="flex items-center">
                <div class="mr-2">
                    {{ $t('device.record') }}
                </div>
            </div>
        </template>
        <div>
            <div class="px-2 relative">
                <a-form v-if="recordData.status === 'idle'" :model="recordData" layout="vertical">
                    <a-form-item>
                        <a-radio-group v-model="recordData.format" type="button">
                            <a-radio value="mp4">{{ $t('device.recordFormatMp4') }}</a-radio>
                            <a-radio value="gif">{{ $t('device.recordFormatGif') }}</a-radio>
                        </a-radio-group>
                    </a-form-item>
                    <a-form-item>
                        <a-input-number
                            v-model="recordData.gifParam.fps"
                            :min="1"
                            :max="30"
                            :step="1"
                            v-if="recordData.format === 'gif'"
                        >
                            <template #prefix>
                                {{ $t('device.recordFps') }}
                            </template>
                            <template #append>
                                {{ $t('device.recordFpsUnit') }}
                            </template>
                        </a-input-number>
                    </a-form-item>
                    <a-form-item>
                        <a-typography-text type="secondary" class="text-xs">
                            {{ $t('device.recordLimitTip', {time: recordTimeLimit}) }}
                        </a-typography-text>
                    </a-form-item>
                    <a-form-item>
                        <a-button type="primary" class="mr-1" @click="doRecordStart">
                            <template #icon>
                                <i-mdi-video class="text-white" />
                            </template>
                            {{ $t('device.startRecord') }}
                        </a-button>
                        <a-button @click="visible = false" class="mr-1">
                            {{ $t('common.close') }}
                        </a-button>
                    </a-form-item>
                </a-form>
                <a-form v-else :model="recordData" layout="vertical">
                    <a-form-item>
                        <div class="flex">
                            <div class="mr-2">
                                <a-tag color="orange" size="large" v-if="recordData.status === 'recording'">
                                    {{ $t('device.recording') }}
                                </a-tag>
                                <a-tag color="red" size="large" v-else-if="recordData.status === 'converting'">
                                    {{ $t('device.recordProcessing') }}
                                </a-tag>
                                <a-tag color="red" size="large" v-else-if="recordData.status === 'fail'">
                                    {{ $t('device.recordFailed') }}
                                </a-tag>
                                <a-typography-text
                                    v-if="recordData.status === 'fail' && recordData.errorMessage"
                                    type="danger"
                                    class="text-xs ml-2"
                                >
                                    {{ recordData.errorMessage }}
                                </a-typography-text>
                                <a-tag color="green" size="large" v-else-if="recordData.status === 'done'">
                                    {{ $t('device.recordSuccess') }}
                                </a-tag>
                            </div>
                            <div class="mr-2">
                                <a-tag size="large">
                                    {{ $t('device.recordFormat') }}
                                    {{ recordData.format.toUpperCase() }}
                                </a-tag>
                            </div>
                            <div class="mr-2">
                                <a-tag v-if="recordData.status === 'recording'" size="large">
                                    {{ $t('device.recorded', {time: recordTime}) }}
                                </a-tag>
                                <a-tag v-else-if="recordData.status === 'converting'" size="large">
                                    {{ $t('device.recordDuration', {time: recordTime}) }}
                                </a-tag>
                                <a-tag v-else-if="recordData.status === 'done'" size="large">
                                    {{ $t('device.recordDuration', {time: recordTime}) }}
                                </a-tag>
                                <a-tag v-else-if="recordData.status === 'fail'" size="large">
                                    {{ $t('device.recordDuration', {time: recordTime}) }}
                                </a-tag>
                            </div>
                            <div class="mr-2">
                                <a-typography-text v-if="recordData.limitReached" type="warning" class="text-xs">
                                    {{ $t('device.recordLimitReached', {time: recordTimeLimit}) }}
                                </a-typography-text>
                                <a-typography-text v-if="recordData.fallbackUsed" type="secondary" class="text-xs ml-2">
                                    {{ $t('device.recordFallback') }}
                                </a-typography-text>
                            </div>
                            <div class="flex-grow">&nbsp;</div>
                        </div>
                    </a-form-item>
                    <a-form-item>
                        <a-button
                            v-if="recordData.status === 'recording'"
                            type="primary"
                            class="mr-1"
                            @click="doRecordStop"
                        >
                            <template #icon>
                                <i-mdi-stop-circle class="text-white" />
                            </template>
                            {{ $t('device.stopRecord') }}
                        </a-button>
                        <a-button
                            v-if="['converting', 'fail', 'done'].includes(recordData.status)"
                            :disabled="['converting', 'fail'].includes(recordData.status)"
                            type="primary"
                            class="mr-1"
                            @click="doRecordDownload"
                        >
                            <template #icon>
                                <i-lucide-chevron-down />
                            </template>
                            {{ $t('device.downloadRecorded') }}
                        </a-button>
                        <a-button
                            @click="doClose"
                            :disabled="['recording', 'converting'].includes(recordData.status)"
                            class="mr-1"
                        >
                            {{ $t('common.close') }}
                        </a-button>
                    </a-form-item>
                </a-form>
            </div>
        </div>
    </a-modal>
</template>
