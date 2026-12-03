<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref} from 'vue'
import ListerTop from '../components/common/ListerTop.vue'
import PageHeader from '../components/PageHeader.vue'
import {t} from '../lang'
import {Dialog} from '../lib/dialog'
import {mapError} from '../lib/error'
import {TimeUtil} from '../lib/util'
import {useDeviceStore} from '../store/modules/device'

import {testActionSet, testActionUnset} from '../utils/test'
import TaskEditorDialog from './Task/TaskEditorDialog.vue'
import TaskRunDialog from './Task/TaskRunDialog.vue'
import TaskRunLogDialog from './Task/TaskRunLogDialog.vue'
import TaskHistoryDialog from './Task/TaskHistoryDialog.vue'
import {useTaskTransfer} from './Task/useTaskTransfer'


interface TaskRecord {
    id: number
    uuid?: string
    created_at: string
    updated_at: string
    name: string
    description: string
    code: string
    language: string
    run_mode?: string
    cron_expression?: string
    device_ids?: string
    run_on_all_devices?: number
    auto_repair?: number
    
}

const records = ref<TaskRecord[]>([])
const loading = ref(false)
const searchKeywords = ref('')

/** 页头摘要：任务总数，空列表时不显示 */
const taskSummary = computed(() => (records.value.length ? t('task.summary', {count: records.value.length}) : ''))


const editorDialog = ref<InstanceType<typeof TaskEditorDialog> | null>(null)
const runDialog = ref<InstanceType<typeof TaskRunDialog> | null>(null)
const runLogDialog = ref<InstanceType<typeof TaskRunLogDialog> | null>(null)
const historyDialog = ref<InstanceType<typeof TaskHistoryDialog> | null>(null)
const historyMap = ref<Record<string, {unread: number; total: number; latestAt: string; latestSource: string}>>({})
/** 每个任务最近一次运行的状态与时间，直接显示在卡片上 */
const runMap = ref<Record<number, {status: string; at: string}>>({})
const transfer = useTaskTransfer()

const deviceStore = useDeviceStore()


const filterRecords = computed(() => {
    const keywords = searchKeywords.value.toLowerCase()
    let list = records.value
    
    if (!keywords) return list
    return list.filter((r) => r.name.toLowerCase().includes(keywords))
})

const formatDateTime = (value: string) => {
    const time = value ? new Date(value).getTime() : NaN
    if (Number.isNaN(time)) return ''
    return TimeUtil.format(time, 'YYYY-MM-DD HH:mm')
}

const loadData = async () => {
    loading.value = true
    try {
        records.value = await window.$mapi.db.select(`SELECT * FROM task ORDER BY updated_at DESC`)
        historyMap.value = await window.$mapi.history.summaries().catch(() => ({}))
        await loadLatestRuns()
    } catch (e) {
        Dialog.tipError(mapError(e))
    } finally {
        loading.value = false
    }
}

/** 取每个任务最近一条运行记录，卡片上直接给出「上次运行」结果 */
const loadLatestRuns = async () => {
    try {
        const rows = await window.$mapi.db.select(
            `SELECT r.task_id, r.status, COALESCE(r.finished_at, r.started_at, r.updated_at) AS at
             FROM task_run r
             JOIN (SELECT task_id, MAX(id) AS mid FROM task_run GROUP BY task_id) t ON t.mid = r.id`,
        )
        const next: Record<number, {status: string; at: string}> = {}
        for (const row of rows || []) {
            next[Number(row.task_id)] = {status: String(row.status || ''), at: String(row.at || '')}
        }
        runMap.value = next
    } catch {
        runMap.value = {}
    }
}

const formatShortTime = (value: string) => {
    const time = value ? new Date(value).getTime() : NaN
    if (Number.isNaN(time)) return ''
    return TimeUtil.format(time, 'MM-DD HH:mm')
}

const runStatusClass = (status: string) => {
    if (status === 'success') return 'text-green-600 dark:text-green-400'
    if (status === 'failed') return 'text-red-500 dark:text-red-400'
    return 'text-amber-600 dark:text-amber-400'
}

const runStatusText = (status: string) => {
    if (status === 'success') return t('task.statusSuccess')
    if (status === 'failed') return t('task.statusFailed')
    if (status === 'running') return t('task.statusRunning')
    return t('task.statusPending')
}

const doRefresh = async () => {
    Dialog.loadingOn(t('common.refresh'))
    try {
        await loadData()
        
    } catch (e) {
        Dialog.tipError(mapError(e))
    } finally {
        Dialog.loadingOff()
    }
}



const doAdd = () => {
    editorDialog.value?.show()
}

const doEdit = (record: TaskRecord) => {
    editorDialog.value?.show(record)
}

const doShowHistory = (record: TaskRecord) => {
    if (!record.uuid) return
    historyDialog.value?.show({
        uuid: record.uuid,
        name: record.name,
    })
}

const onHistoryRestored = async () => {
    await loadData()
}

const doCopy = async (record: TaskRecord) => {
    editorDialog.value?.copy(record)
}

const doImport = async () => {
    const result = await transfer.doImport()
    if (result && result.imported.length > 0) {
        await refreshAll()
    }
}

const doExport = async (record: TaskRecord) => {
    await transfer.doExport(record)
}

const doExportAll = async () => {
    await transfer.doExportAll()
}

const deleteRecord = async (record: TaskRecord) => {
    try {
        await window.$mapi.project.remove(record.id)
        if (record.uuid) {
            await window.$mapi.history.remove(record.uuid).catch(() => {})
        }
        Dialog.tipSuccess(t('task.deleteSuccess'))
        await loadData()
    } catch (e) {
        Dialog.tipError(mapError(e))
    }
}

const doDelete = async (record: TaskRecord) => {
    Dialog.confirm(t('task.deleteConfirm', {name: record.name})).then(async () => {
        await deleteRecord(record)
    })
}

const doTestDelete = async (record: TaskRecord) => {
    await deleteRecord(record)
}

const doTestEnsureSeed = async () => {
    if (records.value.length > 0) {
        return
    }
    try {
        await window.$mapi.project.save({
            name: t('task.seedName'),
            description: t('task.seedDescription'),
            code: "import la\ndevice = la.device()\nprint('seed task ok')\nprint('device=' + device.serial())",
            language: 'python',
        })
        await loadData()
    } catch (e) {
        Dialog.tipError(mapError(e))
    }
}

const doOpenDir = async (record: TaskRecord) => {
    try {
        await window.$mapi.project.openDir(record.id)
    } catch (e) {
        Dialog.tipError(mapError(e))
    }
}



const refreshAll = async () => {
    await loadData()
    
}

const doTestRun = async () => {
    await doTestEnsureSeed()
    if (records.value.length > 0) {
        try {
            await doRun(records.value[0])
        } catch (e) {
            Dialog.tipError(mapError(e))
        }
    }
}

const doRun = async (record: TaskRecord) => {
    runLogDialog.value?.doRun(record)
}

const doShowRunRecord = (record: TaskRecord) => {
    runDialog.value?.show(record.id)
}

const doClearAllRunRecords = async () => {
    Dialog.confirm(t('task.clearAllRunRecordsAllConfirm')).then(async () => {
        try {
            await window.$mapi.db.delete('DELETE FROM task_run')
            Dialog.tipSuccess(t('task.runRecordsCleared'))
        } catch (e) {
            Dialog.tipError(mapError(e))
        }
    })
}

const doTestClearAllRunRecords = async () => {
    await window.$mapi.db.delete('DELETE FROM task_run')
}

// ── 测试辅助：创建定时任务 ──
const doTestSetupSchedule = async (cronExpression: string = '*/1 * * * *') => {
    await doTestEnsureSeed()
    if (records.value.length > 0) {
        const record = records.value[0]
        const now = new Date().toISOString()
        await window.$mapi.db.update(`UPDATE task SET run_mode = ?, cron_expression = ?, updated_at = ? WHERE id = ?`, [
            'scheduled',
            cronExpression,
            now,
            record.id,
        ])
        // 重置调度器触发状态
        await window.$mapi.task.resetTaskTrigger(record.id)
        await loadData()
    }
}

// ── 测试辅助：重置为手动模式 ──
const doTestResetToManual = async () => {
    if (records.value.length > 0) {
        const record = records.value[0]
        const now = new Date().toISOString()
        await window.$mapi.db.update(`UPDATE task SET run_mode = ?, cron_expression = ?, updated_at = ? WHERE id = ?`, [
            'manual',
            '',
            now,
            record.id,
        ])
        await loadData()
    }
}

onMounted(async () => {
    await loadData()
    
    testActionSet('task.refresh', () => doRefresh())
    testActionSet('task.latestRuns', () => runMap.value)
    testActionSet('task.add', () => doAdd())
    testActionSet('task.copy', () => {
        if (records.value.length > 0) doCopy(records.value[0])
    })
    testActionSet('task.exportTo', (payload: {id: number; path: string}) => transfer.exportTo(payload.id, payload.path))
    testActionSet('task.exportAllTo', (dir: string) => transfer.exportAllTo(dir))
    testActionSet('task.previewImport', (paths: string[]) => window.$mapi.project.previewImport(paths))
    testActionSet('task.importFrom', (payload: {paths: string[]; overwrite?: boolean}) =>
        transfer.importPaths(payload.paths, !!payload.overwrite),
    )
    testActionSet('task.importWithConfirm', (paths: string[]) => {
        // resolves immediately; the test clicks the overwrite confirm dialog and then checks the list
        transfer
            .doImportPaths(paths)
            .then(async (result) => {
                if (result && result.imported.length > 0) await refreshAll()
            })
            .catch(() => {})
        return true
    })
    testActionSet('task.edit', () => {
        if (records.value.length > 0) doEdit(records.value[0])
    })
    testActionSet('task.editById', (id: number) => {
        const record = records.value.find((item) => item.id === Number(id))
        if (record) doEdit(record)
    })
    testActionSet('task.delete', () => {
        if (records.value.length > 0) doTestDelete(records.value[0])
    })
    testActionSet('task.run', () => doTestRun())
    testActionSet('task.setupSchedule', (cronExpression?: string) => doTestSetupSchedule(cronExpression))
    testActionSet('task.resetToManual', () => doTestResetToManual())
    testActionSet('task.clearAllRunRecords', () => doTestClearAllRunRecords())
    testActionSet('task.ensureSeed', () => doTestEnsureSeed())
    
})

onUnmounted(() => {
    testActionUnset('task.refresh')
    testActionUnset('task.latestRuns')
    testActionUnset('task.add')
    testActionUnset('task.copy')
    testActionUnset('task.exportTo')
    testActionUnset('task.exportAllTo')
    testActionUnset('task.previewImport')
    testActionUnset('task.importFrom')
    testActionUnset('task.importWithConfirm')
    testActionUnset('task.edit')
    testActionUnset('task.editById')
    testActionUnset('task.delete')
    testActionUnset('task.run')
    testActionUnset('task.setupSchedule')
    testActionUnset('task.resetToManual')
    testActionUnset('task.clearAllRunRecords')
    testActionUnset('task.ensureSeed')
    
})
</script>

<template>
    <div class="pb-task-container min-h-[calc(100vh-4rem)] relative select-none">
        <PageHeader :title="$t('task.title')" :subtitle="taskSummary">
            <template #icon>
                <i-lucide-workflow />
            </template>
            
        </PageHeader>
        <div class="px-4 sm:px-6">
            <ListerTop v-if="records.length > 0" :loading="loading" @refresh="doRefresh">
                <a-input-search
                    v-model="searchKeywords"
                    :placeholder="$t('task.searchPlaceholder')"
                    class="w-48"
                    allow-clear
                />
                
                <template #actions>
                    <a-dropdown trigger="hover">
                        <a-button :aria-label="$t('common.more')" :title="$t('common.more')">
                            <template #icon><i-lucide-ellipsis /></template>
                        </a-button>
                        <template #content>
                            <a-doption @click="doClearAllRunRecords">
                                <template #icon><i-lucide-trash-2 /></template>
                                {{ $t('task.clearAllRunRecordsAll') }}
                            </a-doption>
                        </template>
                    </a-dropdown>
                    <a-button
                        type="secondary"
                        data-testid="task-import"
                        :aria-label="$t('task.import')"
                        :title="$t('task.importTitle')"
                        @click="doImport"
                    >
                        <template #icon><i-lucide-upload /></template>
                        {{ $t('task.import') }}
                    </a-button>
                    <a-button
                        type="secondary"
                        data-testid="task-export-all"
                        :aria-label="$t('task.exportAll')"
                        :title="$t('task.exportAllTip')"
                        @click="doExportAll"
                    >
                        <template #icon><i-lucide-download /></template>
                        {{ $t('task.exportAll') }}
                    </a-button>
                    <a-button type="primary" @click="doAdd">
                        <template #icon><i-lucide-plus /></template>
                        {{ $t('task.add') }}
                    </a-button>
                </template>
            </ListerTop>

            <!-- Empty state -->
            <div v-if="records.length === 0" class="py-32 text-center">
                <div class="mb-6 flex justify-center">
                    <i-lucide-workflow class="text-6xl text-gray-300" />
                </div>
                <div class="text-gray-400">{{ $t('task.noTasks') }}</div>
                <div class="text-xs text-gray-400 mt-2 mb-6">{{ $t('task.importEmptyHint') }}</div>
                <div class="flex items-center justify-center gap-2">
                    <a-button type="primary" @click="doAdd">
                        <template #icon><i-lucide-plus /></template>
                        {{ $t('task.add') }}
                    </a-button>
                    <a-button type="outline" data-testid="task-import-empty" @click="doImport">
                        <template #icon><i-lucide-upload /></template>
                        {{ $t('task.importTask') }}
                    </a-button>
                </div>
            </div>

            <!-- Filter empty -->
            <div v-else-if="filterRecords.length === 0" class="py-32 text-center text-gray-400">
                <i-lucide-search class="text-4xl mb-4" />
                <div>{{ $t('common.emptyFilterResult') }}</div>
            </div>

            <!-- Script cards -->
            <div v-else class="grid grid-cols-1 md:grid-cols-[repeat(auto-fill,minmax(19rem,1fr))] gap-4">
                <div
                    v-for="r in filterRecords"
                    :key="r.id"
                    class="bg-white dark:bg-gray-800 border border-solid border-gray-200 dark:border-gray-700 rounded-lg shadow-sm hover:shadow-md transition-shadow flex flex-col"
                >
                    <div class="p-4 flex-grow">
                        <div class="flex items-start gap-2 mb-2">
                            <i-lucide-workflow class="text-xl text-primary mt-0.5" />
                            <div class="flex-1 min-w-0">
                                <div class="font-medium truncate flex items-center gap-2">
                                    {{ r.name }}
                                    
                                    <span
                                        v-if="r.run_mode === 'scheduled'"
                                        class="text-xs bg-orange-100 text-orange-600 dark:bg-orange-900 dark:text-orange-300 px-1.5 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0"
                                    >
                                        <i-lucide-clock class="text-xs" />
                                        {{ $t('task.runModeScheduled') }}
                                    </span>
                                    <span
                                        v-if="Number(r.auto_repair ?? 1) === 0"
                                        class="text-xs bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-300 px-1.5 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0"
                                    >
                                        <i-lucide-bot class="text-xs" />
                                        {{ $t('task.autoRepairOff') }}
                                    </span>
                                    <span
                                        v-if="r.uuid && historyMap[r.uuid]?.unread"
                                        class="text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 px-1.5 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0 cursor-pointer"
                                        :title="$t('task.history.aiModified')"
                                        @click="doShowHistory(r)"
                                    >
                                        <i-lucide-history class="text-xs" />
                                        {{ $t('task.history.aiModified') }}
                                    </span>
                                </div>
                                <div v-if="r.description" class="text-xs text-gray-400 mt-0.5 truncate">
                                    {{ r.description }}
                                </div>
                            </div>
                        </div>
                        <div class="text-xs text-gray-400 mt-2 flex items-center gap-3 flex-wrap">
                            <span class="whitespace-nowrap">{{ r.language?.toUpperCase() || 'PYTHON' }}</span>
                            <span class="whitespace-nowrap">{{ formatDateTime(r.updated_at) }}</span>
                            <span
                                v-if="runMap[r.id]"
                                class="inline-flex items-center gap-1 whitespace-nowrap"
                                :class="runStatusClass(runMap[r.id].status)"
                                :title="$t('task.lastRunAt') + ' ' + formatDateTime(runMap[r.id].at)"
                            >
                                <i-lucide-circle-check v-if="runMap[r.id].status === 'success'" class="text-xs" />
                                <i-lucide-circle-x v-else-if="runMap[r.id].status === 'failed'" class="text-xs" />
                                <i-lucide-loader v-else class="text-xs" />
                                {{ runStatusText(runMap[r.id].status) }}
                                <span class="text-gray-400">{{ formatShortTime(runMap[r.id].at) }}</span>
                            </span>
                            <span
                                v-if="r.run_mode === 'scheduled' && r.cron_expression"
                                class="text-orange-500 whitespace-nowrap"
                            >
                                {{ r.cron_expression }}
                            </span>
                            
                        </div>
                    </div>
                    <div
                        class="border-t border-gray-100 dark:border-gray-700 px-3 py-2 flex items-center justify-between"
                    >
                        <div class="flex items-center gap-2">
                            <a-button type="primary" @click="doRun(r)">
                                <template #icon><i-lucide-play /></template>
                                {{ $t('task.run') }}
                            </a-button>
                            <a-button @click="doShowRunRecord(r)">
                                <template #icon><i-lucide-history /></template>
                                {{ $t('task.runRecord') }}
                            </a-button>
                        </div>
                        <a-dropdown trigger="hover">
                            <a-button type="text" :aria-label="$t('common.more')">
                                <template #icon><i-lucide-ellipsis /></template>
                            </a-button>
                            <template #content>
                                <a-doption @click="doEdit(r)">
                                    <template #icon><i-lucide-pencil /></template>
                                    {{ $t('common.edit') }}
                                </a-doption>
                                <a-doption @click="doCopy(r)">
                                    <template #icon><i-lucide-copy /></template>
                                    {{ $t('common.copy') }}
                                </a-doption>
                                <a-doption data-testid="task-export-item" @click="doExport(r)">
                                    <template #icon><i-lucide-download /></template>
                                    {{ $t('task.export') }}
                                </a-doption>
                                
                                <a-doption @click="doOpenDir(r)">
                                    <template #icon><i-lucide-folder-open /></template>
                                    {{ $t('task.openProjectDir') }}
                                </a-doption>
                                <a-doption v-if="r.uuid" @click="doShowHistory(r)">
                                    <template #icon><i-lucide-history /></template>
                                    {{ $t('task.history.title') }}
                                </a-doption>
                                <a-doption @click="doDelete(r)">
                                    <template #icon><i-lucide-trash-2 /></template>
                                    {{ $t('common.delete') }}
                                </a-doption>
                            </template>
                        </a-dropdown>
                    </div>
                </div>
            </div>
        </div>
    </div>
    <TaskEditorDialog ref="editorDialog" @update="refreshAll" />
    <TaskRunDialog ref="runDialog" />
    <TaskRunLogDialog ref="runLogDialog" @done="refreshAll" />
    <TaskHistoryDialog ref="historyDialog" @restored="onHistoryRestored" @read="loadData" />
    
</template>

<style scoped lang="less">
[data-theme='dark'] {
    .pb-task-container {
        background-color: var(--color-background);

        .pb-header {
            background-color: var(--color-background);
        }
    }
}
</style>
