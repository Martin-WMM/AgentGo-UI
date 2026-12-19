<script setup lang="ts">
import { toastError, toastSuccess } from '@agentgo/ui';
import { Icon } from '@iconify/vue';
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

import ConfirmActionDialog from '../components/ConfirmActionDialog.vue';
import BatchDeleteBar from '../components/BatchDeleteBar.vue';
import ContentSkeleton from '../components/ContentSkeleton.vue';
import DatabaseConnectionCard from '../components/DatabaseConnectionCard.vue';
import type {
  DatabaseConnectionStatus,
  ManagedDatabaseConnection,
} from '../composables/useDatabaseConnections';
import {
  connectionFailureI18n,
  databaseConnectionStatuses,
  useDatabaseConnections,
} from '../composables/useDatabaseConnections';
import { FileRequestError } from '../api/fileRequest';
import { useBatchSelection } from '../composables/useBatchSelection';

type StatusFilter = DatabaseConnectionStatus | 'ALL';

const filters: StatusFilter[] = ['ALL', ...databaseConnectionStatuses];

const { t } = useI18n();
const router = useRouter();
const { connections, refreshConnections, removeConnection, removeConnections, testConnection } =
  useDatabaseConnections();

const statusFilter = ref<StatusFilter>('ALL');
const connectionToDelete = ref<ManagedDatabaseConnection | null>(null);
const deletingConnectionId = ref<string | null>(null);
const testingConnectionId = ref<string | null>(null);
const loading = ref(false);
const loadFailed = ref(false);

const visibleConnections = computed(() =>
  statusFilter.value === 'ALL'
    ? connections.value
    : connections.value.filter((connection) => connection.status === statusFilter.value),
);
const visibleIds = computed(() => visibleConnections.value.map((connection) => connection.id));
const { selectedIds, toggle, toggleAll, clear, allSelected, count } = useBatchSelection(visibleIds);
const batchDeleteOpen = ref(false);
const batchDeleting = ref(false);

onMounted(() => {
  void reload();
});

async function reload() {
  loading.value = true;
  try {
    await refreshConnections();
    loadFailed.value = false;
  } catch (caught) {
    loadFailed.value = true;
    toastError(t(connectionFailureI18n(caught, 'load')), t('toast.error'));
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  void router.push({ name: 'database-connection-create' });
}

function openEdit(connection: ManagedDatabaseConnection) {
  void router.push({ name: 'database-connection-edit', params: { id: connection.id } });
}

async function confirmDelete() {
  if (!connectionToDelete.value) return;
  deletingConnectionId.value = connectionToDelete.value.id;
  try {
    await removeConnection(connectionToDelete.value.id);
    connectionToDelete.value = null;
    toastSuccess(t('connections.deleted'), t('toast.success'));
  } catch (caught) {
    toastError(t(connectionFailureI18n(caught)), t('toast.error'));
  } finally {
    deletingConnectionId.value = null;
  }
}

async function confirmBatchDelete() {
  const ids = [...selectedIds.value];
  if (!ids.length) return;
  batchDeleting.value = true;
  try {
    await removeConnections(ids);
    clear();
    batchDeleteOpen.value = false;
    toastSuccess(t('selection.deleted', { count: ids.length }), t('toast.success'));
  } catch (caught) {
    toastError(t(connectionFailureI18n(caught)), t('toast.error'));
  } finally {
    batchDeleting.value = false;
  }
}

async function runTest(connection: ManagedDatabaseConnection) {
  testingConnectionId.value = connection.id;
  try {
    const tested = await testConnection(connection.id);
    const version = tested.serverVersion;
    toastSuccess(
      version ? t('connections.testSucceededVersion', { version }) : t('connections.testSucceeded'),
      t('toast.success'),
    );
  } catch (caught) {
    const detail = caught instanceof FileRequestError ? caught.message.trim() : '';
    toastError(detail || t(connectionFailureI18n(caught, 'test')), t('toast.error'));
  } finally {
    testingConnectionId.value = null;
  }
}
</script>

<template>
  <section class="ag-page">
    <div
      class="ag-hero relative mb-8 flex flex-col gap-4 overflow-hidden rounded-3xl p-6 sm:flex-row sm:items-end sm:justify-between"
    >
      <div class="flex items-start gap-4">
        <div
          class="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25"
        >
          <Icon icon="lucide:database" width="22" height="22" aria-hidden="true" />
        </div>
        <div>
          <h1 class="text-3xl font-semibold tracking-tight">{{ t('connections.title') }}</h1>
          <p class="mt-2 text-muted-foreground">{{ t('connections.description') }}</p>
        </div>
      </div>
      <button class="ag-btn ag-btn-primary" type="button" @click="openCreate">
        <Icon icon="lucide:plus" width="18" height="18" aria-hidden="true" />
        {{ t('connections.create') }}
      </button>
    </div>

    <div
      class="mb-6 flex flex-wrap gap-2"
      role="tablist"
      :aria-label="t('connections.statusFilterLabel')"
    >
      <button
        v-for="item in filters"
        :key="item"
        type="button"
        role="tab"
        class="ag-chip rounded-full border px-3 py-1.5 text-sm font-medium"
        :class="
          item === statusFilter
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-input bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
        "
        :aria-selected="item === statusFilter"
        @click="statusFilter = item"
      >
        {{ item === 'ALL' ? t('connections.allStatuses') : t(`connections.statuses.${item}`) }}
      </button>
    </div>

    <BatchDeleteBar
      v-if="!loading && !loadFailed"
      :count="count"
      :total="visibleConnections.length"
      :all-selected="allSelected"
      :deleting="batchDeleting"
      @toggle-all="toggleAll"
      @remove="batchDeleteOpen = true"
    />

    <ContentSkeleton v-if="loading" kind="cards" :label="t('connections.loading')" />
    <div
      v-else-if="loadFailed"
      class="rounded-2xl border border-dashed border-input px-6 py-16 text-center"
    >
      <h2 class="text-lg font-semibold">{{ t('connections.loadError') }}</h2>
      <button class="ag-btn ag-btn-info mt-5" type="button" @click="reload">
        {{ t('connections.retry') }}
      </button>
    </div>
    <div v-else-if="visibleConnections.length" class="ag-card-grid">
      <DatabaseConnectionCard
        v-for="(connection, index) in visibleConnections"
        :key="connection.id"
        :connection="connection"
        :index="index"
        :deleting="deletingConnectionId === connection.id"
        :testing="testingConnectionId === connection.id"
        :selected="selectedIds.includes(connection.id)"
        @edit="openEdit(connection)"
        @remove="connectionToDelete = connection"
        @test="runTest(connection)"
        @toggle="toggle(connection.id)"
      />
    </div>
    <div v-else class="rounded-2xl border border-dashed border-input px-6 py-16 text-center">
      <h2 class="text-lg font-semibold">
        {{
          statusFilter === 'ALL' ? t('connections.emptyTitle') : t('connections.emptyFilteredTitle')
        }}
      </h2>
      <p class="mt-2 text-sm text-muted-foreground">
        {{
          statusFilter === 'ALL'
            ? t('connections.emptyDescription')
            : t('connections.emptyFilteredDescription', {
                status: t(`connections.statuses.${statusFilter}`),
              })
        }}
      </p>
      <button class="ag-btn ag-btn-primary mt-5" type="button" @click="openCreate">
        {{ t('connections.create') }}
      </button>
    </div>

    <ConfirmActionDialog
      :open="Boolean(connectionToDelete)"
      :title="t('connections.delete')"
      :description="t('connections.confirmDelete', { name: connectionToDelete?.name ?? '' })"
      :confirm-label="t('connections.delete')"
      @update:open="connectionToDelete = $event ? connectionToDelete : null"
      @confirm="confirmDelete"
    />
    <ConfirmActionDialog
      :open="batchDeleteOpen"
      :title="t('selection.deleteSelected')"
      :description="t('selection.confirmDelete', { count })"
      :confirm-label="t('selection.deleteSelected')"
      @update:open="batchDeleteOpen = $event"
      @confirm="confirmBatchDelete"
    />
  </section>
</template>
