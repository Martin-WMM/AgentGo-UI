<script setup lang="ts">
import { toastError, toastSuccess } from '@agentgo/ui';
import { Icon } from '@iconify/vue';
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';

import { FileRequestError } from '../api/fileRequest';
import ContentSkeleton from '../components/ContentSkeleton.vue';
import {
  connectionFailureI18n,
  databaseNameRequired,
  databaseTypes,
  defaultDatabasePort,
  useDatabaseConnections,
  type DatabaseType,
} from '../composables/useDatabaseConnections';
import { databaseTypePresentation } from '../lib/databaseConnectionPresentation';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { getConnection, createConnection, updateConnection, testDraft } = useDatabaseConnections();

const saving = ref(false);
const testing = ref(false);
const loading = ref(false);
const loadFailed = ref(false);
const testOk = ref<boolean | null>(null);
const testMessage = ref('');
const form = reactive({
  groupName: 'default',
  name: '',
  databaseType: '' as DatabaseType | '',
  host: '',
  port: null as number | null,
  databaseName: '',
  username: '',
  password: '',
  useSsl: false,
  scheme: 'http',
  enabled: true,
  description: '',
  passwordConfigured: false,
});

const connectionId = computed(() => {
  const raw = route.params.id;
  return typeof raw === 'string' ? raw : null;
});
const isCreate = computed(() => !connectionId.value);
const pageTitle = computed(() =>
  t(isCreate.value ? 'connections.create' : 'connections.editTitle'),
);
const typeChosen = computed(() => form.databaseType !== '');
const nameRequired = computed(() =>
  form.databaseType ? databaseNameRequired(form.databaseType) : false,
);
const showDatabaseName = computed(
  () =>
    form.databaseType === 'POSTGRESQL' ||
    form.databaseType === 'MYSQL' ||
    form.databaseType === 'MONGODB',
);
const showScheme = computed(() => form.databaseType === 'ELASTICSEARCH');
const canSave = computed(
  () =>
    typeChosen.value &&
    Boolean(form.name.trim() && form.host.trim() && form.port) &&
    (!nameRequired.value || Boolean(form.databaseName.trim())) &&
    !saving.value,
);
const canTest = computed(
  () =>
    typeChosen.value &&
    Boolean(form.host.trim() && form.port) &&
    (!nameRequired.value || Boolean(form.databaseName.trim())) &&
    !testing.value &&
    !saving.value,
);

onMounted(async () => {
  if (!connectionId.value) return;
  loading.value = true;
  try {
    const connection = await getConnection(connectionId.value);
    form.groupName = connection.groupName;
    form.name = connection.name;
    form.databaseType = connection.databaseType;
    form.host = connection.host;
    form.port = connection.port;
    form.databaseName = connection.databaseName;
    form.username = connection.username;
    form.password = '';
    form.useSsl = connection.useSsl;
    form.scheme = connection.scheme;
    form.enabled = connection.enabled;
    form.description = connection.description;
    form.passwordConfigured = connection.passwordConfigured;
    loadFailed.value = false;
  } catch (caught) {
    loadFailed.value = true;
    toastError(t(connectionFailureI18n(caught, 'load')), t('toast.error'));
  } finally {
    loading.value = false;
  }
});

function selectType(type: DatabaseType) {
  const previous = form.databaseType;
  const previousDefault = previous ? defaultDatabasePort(previous) : null;
  form.databaseType = type;
  if (form.port == null || (previousDefault !== null && form.port === previousDefault)) {
    form.port = defaultDatabasePort(type);
  }
  if (type !== 'ELASTICSEARCH') {
    form.scheme = 'http';
  } else if (form.useSsl) {
    form.scheme = 'https';
  }
  testOk.value = null;
  testMessage.value = '';
}

function onSslChange() {
  if (form.databaseType === 'ELASTICSEARCH' && form.useSsl) {
    form.scheme = 'https';
  }
}

function goBack() {
  void router.push({ name: 'console-connections' });
}

function connectionInput() {
  return {
    groupName: form.groupName,
    name: form.name,
    databaseType: form.databaseType as DatabaseType,
    host: form.host,
