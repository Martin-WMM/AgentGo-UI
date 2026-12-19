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
    port: form.port,
    databaseName: form.databaseName,
    username: form.username,
    password: form.password,
    useSsl: form.useSsl,
    scheme: form.scheme,
    enabled: form.enabled,
    description: form.description,
  };
}

async function saveConnection() {
  if (!canSave.value) return;
  saving.value = true;
  try {
    if (connectionId.value) {
      await updateConnection(connectionId.value, connectionInput());
      toastSuccess(t('connections.updated', { name: form.name.trim() }), t('toast.success'));
    } else {
      await createConnection(connectionInput());
      toastSuccess(t('connections.created', { name: form.name.trim() }), t('toast.success'));
    }
    goBack();
  } catch (caught) {
    toastError(failureText(caught, 'save'), t('toast.error'));
  } finally {
    saving.value = false;
  }
}

async function runTest() {
  if (!canTest.value || !form.databaseType) return;
  testing.value = true;
  testOk.value = null;
  testMessage.value = '';
  try {
    const result = await testDraft({
      id: connectionId.value ?? undefined,
      databaseType: form.databaseType,
      host: form.host,
      port: form.port,
      databaseName: form.databaseName,
      username: form.username,
      password: form.password,
      useSsl: form.useSsl,
      scheme: form.scheme,
    });
    testOk.value = true;
    testMessage.value = result.serverVersion
      ? t('connections.testSucceededVersion', { version: result.serverVersion })
      : t('connections.testSucceeded');
  } catch (caught) {
    testOk.value = false;
    testMessage.value = failureText(caught, 'test');
  } finally {
    testing.value = false;
  }
}

function failureText(caught: unknown, action: 'save' | 'test'): string {
  if (caught instanceof FileRequestError && caught.message.trim()) return caught.message.trim();
  return t(connectionFailureI18n(caught, action));
}
</script>

<template>
  <section class="ag-page ag-page--tight">
    <div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-start gap-3">
        <button
          type="button"
          class="mt-0.5 rounded-xl border border-input p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          :aria-label="t('connections.backToList')"
          @click="goBack"
        >
          <Icon icon="lucide:arrow-left" width="18" height="18" aria-hidden="true" />
        </button>
        <div>
          <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">{{ pageTitle }}</h1>
          <p class="mt-1.5 text-sm text-muted-foreground">{{ t('connections.formHint') }}</p>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2 self-end sm:self-auto">
        <button type="button" class="ag-btn ag-btn-ghost" @click="goBack">
          {{ t('connections.cancel') }}
        </button>
        <button
          type="button"
          class="ag-btn ag-btn-info"
          :disabled="!canTest || loading || loadFailed"
          @click="runTest"
        >
          <Icon icon="lucide:radar" width="16" height="16" aria-hidden="true" />
          {{ testing ? t('connections.testing') : t('connections.test') }}
        </button>
        <button
          type="button"
          class="ag-btn ag-btn-success"
          :disabled="!canSave || loading || loadFailed"
          @click="saveConnection"
        >
          <Icon icon="lucide:save" width="16" height="16" aria-hidden="true" />
          {{ saving ? t('connections.saving') : t('connections.save') }}
        </button>
      </div>
    </div>

    <ContentSkeleton v-if="loading" kind="form" :label="t('connections.loading')" />
    <div
      v-else-if="loadFailed"
      class="rounded-2xl border border-dashed border-input px-6 py-16 text-center"
    >
      <h2 class="text-lg font-semibold">{{ t('connections.notFound') }}</h2>
      <button class="ag-btn ag-btn-info mt-5" type="button" @click="goBack">
        {{ t('connections.backToList') }}
      </button>
    </div>
    <form v-else class="space-y-5" @submit.prevent="saveConnection">
      <fieldset>
        <legend class="text-sm font-medium">{{ t('connections.chooseType') }}</legend>
        <p class="mt-1 text-xs text-muted-foreground">{{ t('connections.typeHint') }}</p>
        <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            v-for="item in databaseTypes"
            :key="item"
            type="button"
            class="rounded-2xl border p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :class="
              form.databaseType === item
                ? 'border-primary bg-primary/10'
                : 'border-input bg-background hover:bg-accent'
            "
            :aria-pressed="form.databaseType === item"
            @click="selectType(item)"
          >
            <span class="flex items-center gap-2 font-medium">
              <Icon
                :icon="databaseTypePresentation(item).icon"
                width="18"
                height="18"
                aria-hidden="true"
              />
              {{ t(`connections.types.${item}`) }}
            </span>
            <span class="mt-1 block text-xs text-muted-foreground">
              {{ defaultDatabasePort(item) }}
            </span>
          </button>
        </div>
      </fieldset>

      <template v-if="typeChosen">
        <div class="ag-field-grid">
          <label class="block text-sm font-medium">
            {{ t('connections.group') }}
            <input
              v-model="form.groupName"
              maxlength="255"
              class="mt-2 w-full rounded-xl border border-input bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-ring"
              :placeholder="t('connections.groupPlaceholder')"
            />
          </label>
          <label class="block text-sm font-medium">
            {{ t('connections.name') }}
            <input
              v-model="form.name"
              required
              maxlength="255"
              class="mt-2 w-full rounded-xl border border-input bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>
        <div class="ag-field-grid">
          <label class="block text-sm font-medium">
            {{ t('connections.host') }}
            <input
              v-model="form.host"
              required
              maxlength="253"
              class="mt-2 w-full rounded-xl border border-input bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-ring"
              :placeholder="t('connections.hostPlaceholder')"
            />
          </label>
          <label class="block text-sm font-medium">
            {{ t('connections.port') }}
            <input
              v-model.number="form.port"
              required
              type="number"
              min="1"
              max="65535"
              class="mt-2 w-full rounded-xl border border-input bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
        </div>
        <label v-if="showDatabaseName" class="block text-sm font-medium">
          {{ nameRequired ? t('connections.databaseName') : t('connections.databaseNameOptional') }}
          <input
            v-model="form.databaseName"
            :required="nameRequired"
            maxlength="63"
            class="mt-2 w-full rounded-xl border border-input bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        <div class="ag-field-grid">
          <label class="block text-sm font-medium">
            {{ t('connections.username') }}
            <input
              v-model="form.username"
              maxlength="255"
              autocomplete="off"
              class="mt-2 w-full rounded-xl border border-input bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label class="block text-sm font-medium">
            {{ t('connections.password') }}
            <input
              v-model="form.password"
              maxlength="4000"
              type="password"
              autocomplete="new-password"
              class="mt-2 w-full rounded-xl border border-input bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-ring"
            />
            <span v-if="!isCreate" class="mt-1 block text-xs font-normal text-muted-foreground">
              {{ t('connections.passwordKeep') }}
              {{
                form.passwordConfigured
                  ? t('connections.passwordConfigured')
                  : t('connections.passwordMissing')
              }}
            </span>
          </label>
        </div>
        <div class="ag-field-grid">
          <label class="flex items-center gap-2 text-sm font-medium">
            <input
              v-model="form.useSsl"
              type="checkbox"
              class="size-4 rounded border-input"
              @change="onSslChange"
            />
            {{ t('connections.useSsl') }}
          </label>
          <label v-if="showScheme" class="block text-sm font-medium">
            {{ t('connections.scheme') }}
            <select
              v-model="form.scheme"
              class="mt-2 w-full rounded-xl border border-input bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="http">http</option>
              <option value="https">https</option>
            </select>
          </label>
        </div>
        <label class="block text-sm font-medium">
          {{ t('connections.descriptionLabel') }}
          <textarea
            v-model="form.description"
            maxlength="2000"
            rows="2"
            class="mt-2 w-full resize-none rounded-xl border border-input bg-background px-3 py-2.5 outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        <label class="flex items-center gap-2 text-sm font-medium">
          <input v-model="form.enabled" type="checkbox" class="size-4 rounded border-input" />
          {{ t('connections.enabled') }}
        </label>
        <p
          v-if="testMessage"
          role="status"
          class="rounded-xl border px-3 py-2 text-sm"
          :class="
            testOk
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-destructive/40 bg-destructive/10 text-destructive'
          "
        >
          {{ testMessage }}
        </p>
      </template>
    </form>
  </section>
</template>
