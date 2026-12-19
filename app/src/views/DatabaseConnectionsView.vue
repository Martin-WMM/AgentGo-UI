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
