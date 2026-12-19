<script setup lang="ts">
import { Icon } from '@iconify/vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import type { ManagedDatabaseConnection } from '../composables/useDatabaseConnections';
import {
  databaseStatusPresentation,
  databaseTypePresentation,
} from '../lib/databaseConnectionPresentation';

const props = withDefaults(
  defineProps<{
    connection: ManagedDatabaseConnection;
    index: number;
    deleting: boolean;
    testing: boolean;
    selected?: boolean;
  }>(),
  { selected: false },
);

const emit = defineEmits<{
  edit: [];
  remove: [];
  test: [];
  toggle: [];
}>();

const { t } = useI18n();
const typeStyle = computed(() => databaseTypePresentation(props.connection.databaseType));
const statusStyle = computed(() => databaseStatusPresentation(props.connection.status));
const endpoint = computed(() => {
  const database = props.connection.databaseName;
  const address = `${props.connection.host}:${props.connection.port}`;
  return database ? `${address} / ${database}` : address;
});
</script>

<template>
  <article
    class="ag-card ag-rise group relative flex min-h-56 flex-col overflow-hidden rounded-2xl border p-5"
    :class="selected ? 'ring-2 ring-primary' : ''"
    :style="{
      animationDelay: `${index * 75}ms`,
      borderColor: `color-mix(in srgb, ${typeStyle.color} 55%, transparent)`,
      backgroundImage: `linear-gradient(160deg, color-mix(in srgb, ${typeStyle.color} 14%, transparent), transparent 42%)`,
    }"
  >
    <div class="absolute inset-x-0 top-0 h-1.5" :style="{ backgroundColor: typeStyle.color }" />
    <button
      type="button"
      class="absolute inset-0 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      :aria-label="connection.name"
      @click="emit('edit')"
    />
    <div class="relative flex items-start justify-between gap-3 pointer-events-none">
      <div class="flex min-w-0 items-center gap-3">
        <div
          class="flex size-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
          :style="{ backgroundColor: typeStyle.color }"
        >
          <Icon :icon="typeStyle.icon" width="22" height="22" aria-hidden="true" />
        </div>
        <div class="min-w-0">
          <h2 class="truncate text-lg font-semibold">{{ connection.name }}</h2>
          <p class="truncate text-sm text-muted-foreground">
            {{ connection.groupName }} · {{ endpoint }}
          </p>
        </div>
      </div>
      <div class="pointer-events-auto flex items-center gap-1">
        <input
          type="checkbox"
          class="size-4 rounded border-input accent-primary"
          :checked="selected"
          :aria-label="t('selection.select', { name: connection.name })"
          @click.stop
          @change="emit('toggle')"
        />
        <button
          type="button"
          class="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          :aria-label="t('connections.test')"
          :disabled="testing"
          @click="emit('test')"
        >
          <Icon icon="lucide:radar" width="16" height="16" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
          :aria-label="t('connections.edit')"
          @click="emit('edit')"
        >
          <Icon icon="lucide:pencil" width="16" height="16" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="rounded-lg p-2 text-destructive hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-50"
          :aria-label="t('connections.delete')"
          :disabled="deleting"
          @click="emit('remove')"
        >
          <Icon icon="lucide:trash-2" width="16" height="16" aria-hidden="true" />
        </button>
      </div>
    </div>
    <div class="relative mt-4 flex flex-wrap items-center gap-2 pointer-events-none">
      <span
        class="rounded-full px-2.5 py-1 text-xs font-medium text-white"
        :style="{ backgroundColor: statusStyle.color }"
      >
        {{ t(`connections.statuses.${connection.status}`) }}
      </span>
      <span class="rounded-full bg-accent px-2.5 py-1 text-xs text-muted-foreground">
        {{ t(`connections.types.${connection.databaseType}`) }}
      </span>
      <span class="rounded-full bg-accent px-2.5 py-1 text-xs text-muted-foreground">
        {{
          connection.passwordConfigured
            ? t('connections.passwordConfigured')
            : t('connections.passwordMissing')
        }}
      </span>
    </div>
    <p v-if="connection.serverVersion" class="relative mt-4 truncate text-sm text-muted-foreground">
      {{ connection.serverVersion }}
    </p>
    <p v-else-if="connection.lastError" class="relative mt-4 line-clamp-2 text-sm text-destructive">
      {{ connection.lastError }}
    </p>
    <p
      v-else-if="connection.description"
      class="relative mt-4 line-clamp-2 text-sm text-muted-foreground"
    >
      {{ connection.description }}
    </p>
  </article>
</template>
