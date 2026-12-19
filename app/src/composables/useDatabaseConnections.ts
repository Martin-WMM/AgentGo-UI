import { computed, ref } from 'vue';

import { batchDeleteIds } from '../api/batchDelete';
import { FileRequestError, apiData, apiRequest } from '../api/fileRequest';

/** Engines accepted by `/api/v1/databaseConnections`. */
export const databaseTypes = ['POSTGRESQL', 'MYSQL', 'MONGODB', 'ELASTICSEARCH'] as const;

export type DatabaseType = (typeof databaseTypes)[number];

/** Connectivity statuses returned by the database connection API. */
export const databaseConnectionStatuses = ['UNKNOWN', 'CONNECTED', 'ERROR'] as const;

export type DatabaseConnectionStatus = (typeof databaseConnectionStatuses)[number];

/** User-owned database connection returned by the API. The password is never included. */
export interface ManagedDatabaseConnection {
  id: string;
  groupName: string;
  name: string;
  databaseType: DatabaseType;
  host: string;
  port: number;
  databaseName: string;
  username: string;
  passwordConfigured: boolean;
  useSsl: boolean;
  scheme: string;
  enabled: boolean;
  status: DatabaseConnectionStatus;
  serverVersion: string;
  lastTestedAt: string | null;
  lastError: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

/** Fields sent when creating or replacing a connection. */
export interface DatabaseConnectionInput {
  groupName: string;
  name: string;
  databaseType: DatabaseType;
  host: string;
  port: number | null;
  databaseName: string;
  username: string;
  password: string;
  useSsl: boolean;
  scheme: string;
  enabled: boolean;
  description: string;
}

/** Fields sent when testing a form before or after it is saved. */
export interface DatabaseConnectionTestInput {
  id?: string;
  databaseType: DatabaseType;
  host: string;
  port: number | null;
  databaseName: string;
  username: string;
  password: string;
  useSsl: boolean;
  scheme: string;
}

/** Successful draft connection test. */
export interface DatabaseConnectionTestResult {
  databaseType: DatabaseType;
  serverVersion: string;
  message: string;
  elapsedMillis: number;
}

interface DatabaseConnectionDto {
  id: string | number;
  groupName?: string | null;
  name: string;
  databaseType: DatabaseType;
  host: string;
  port: number;
  databaseName?: string | null;
  username?: string | null;
  passwordConfigured: boolean;
  useSsl: boolean;
  scheme: string;
  enabled: boolean;
  status: DatabaseConnectionStatus;
  serverVersion?: string | null;
  lastTestedAt?: string | null;
  lastError?: string | null;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface DatabaseConnectionTestDto {
  databaseType: DatabaseType;
  serverVersion?: string | null;
  message: string;
  elapsedMillis: number;
}

const connections = ref<ManagedDatabaseConnection[]>([]);

/**
 * Returns the conventional TCP port for a database engine.
 *
 * @param type selected engine
 * @returns default port
 */
export function defaultDatabasePort(type: DatabaseType): number {
  switch (type) {
    case 'POSTGRESQL':
      return 5432;
    case 'MYSQL':
      return 3306;
    case 'MONGODB':
      return 27017;
    case 'ELASTICSEARCH':
      return 9200;
  }
}

/**
 * Returns whether PostgreSQL or MySQL requires a database name.
 *
 * @param type selected engine
 * @returns true for relational engines
 */
export function databaseNameRequired(type: DatabaseType): boolean {
  return type === 'POSTGRESQL' || type === 'MYSQL';
}

/**
 * Maps a connection API failure onto an i18n key.
 *
 * @param caught thrown request error
 * @param action operation that failed
 * @returns i18n key under `connections`
 */
export function connectionFailureI18n(
  caught: unknown,
  action: 'load' | 'save' | 'test' = 'save',
): string {
  if (!(caught instanceof FileRequestError)) {
    if (action === 'load') return 'connections.loadError';
    if (action === 'test') return 'connections.testError';
    return 'connections.saveError';
  }
  if (caught.errorCode === 'DATASOURCE-001' || caught.status === 404) return 'connections.notFound';
  if (caught.errorCode === 'DATASOURCE-002' || caught.status === 400) return 'connections.invalid';
  if (caught.errorCode === 'DATASOURCE-003' || caught.status === 409) {
    return 'connections.duplicateName';
  }
  if (caught.errorCode === 'DATASOURCE-004' || caught.status === 502)
    return 'connections.testError';
  if (caught.errorCode === 'AUTH-002' || caught.status === 401) return 'connections.authError';
  if (action === 'load') return 'connections.loadError';
  if (action === 'test') return 'connections.testError';
  return 'connections.saveError';
}

function toConnection(dto: DatabaseConnectionDto): ManagedDatabaseConnection {
  return {
    id: String(dto.id),
    groupName: dto.groupName?.trim() || 'default',
    name: dto.name,
    databaseType: dto.databaseType,
    host: dto.host,
    port: dto.port,
    databaseName: dto.databaseName?.trim() ?? '',
    username: dto.username?.trim() ?? '',
    passwordConfigured: dto.passwordConfigured,
    useSsl: dto.useSsl,
    scheme: dto.scheme,
    enabled: dto.enabled,
    status: dto.status,
    serverVersion: dto.serverVersion?.trim() ?? '',
    lastTestedAt: dto.lastTestedAt ?? null,
    lastError: dto.lastError?.trim() ?? '',
    description: dto.description?.trim() ?? '',
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

function connectionBody(input: DatabaseConnectionInput) {
  return {
    groupName: input.groupName.trim() || 'default',
    name: input.name.trim(),
    databaseType: input.databaseType,
    host: input.host.trim(),
    port: input.port,
    databaseName: input.databaseName.trim(),
    username: input.username.trim(),
    password: input.password,
    useSsl: input.useSsl,
    scheme: input.scheme,
    enabled: input.enabled,
    description: input.description.trim(),
  };
}

/** Loads and mutates the signed-in user's database connections. */
export function useDatabaseConnections() {
  const sortedConnections = computed(() =>
    [...connections.value].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
  );

  async function refreshConnections() {
    const data = await apiData<DatabaseConnectionDto[]>('/api/v1/databaseConnections');
    connections.value = data.map(toConnection);
  }

  async function getConnection(id: string) {
    const data = await apiData<DatabaseConnectionDto>(
      `/api/v1/databaseConnections/${encodeURIComponent(id)}`,
    );
    const connection = toConnection(data);
    connections.value = [
      connection,
      ...connections.value.filter((item) => item.id !== connection.id),
    ];
    return connection;
  }

  async function createConnection(input: DatabaseConnectionInput) {
    const created = await apiData<DatabaseConnectionDto>('/api/v1/databaseConnections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(connectionBody(input)),
    });
    const connection = toConnection(created);
    connections.value = [
      connection,
      ...connections.value.filter((item) => item.id !== connection.id),
    ];
    return connection;
  }

  async function updateConnection(id: string, input: DatabaseConnectionInput) {
    const updated = await apiData<DatabaseConnectionDto>(
      `/api/v1/databaseConnections/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(connectionBody(input)),
      },
    );
    const connection = toConnection(updated);
    connections.value = connections.value.map((item) => (item.id === id ? connection : item));
    return connection;
  }

  async function removeConnection(id: string) {
    await apiRequest(`/api/v1/databaseConnections/${encodeURIComponent(id)}`, { method: 'DELETE' });
    connections.value = connections.value.filter((item) => item.id !== id);
  }

  async function removeConnections(ids: string[]) {
    await batchDeleteIds('/api/v1/databaseConnections/batch-delete', ids);
    const removed = new Set(ids);
    connections.value = connections.value.filter((item) => !removed.has(item.id));
  }

  async function testConnection(id: string) {
    const tested = await apiData<DatabaseConnectionDto>(
      `/api/v1/databaseConnections/${encodeURIComponent(id)}/test`,
      { method: 'POST' },
    );
    const connection = toConnection(tested);
    connections.value = connections.value.map((item) => (item.id === id ? connection : item));
    return connection;
  }

  async function testDraft(input: DatabaseConnectionTestInput) {
    const body = {
      id: input.id ? Number(input.id) : undefined,
      databaseType: input.databaseType,
      host: input.host.trim(),
      port: input.port,
      databaseName: input.databaseName.trim(),
      username: input.username.trim(),
      password: input.password,
      useSsl: input.useSsl,
      scheme: input.scheme,
    };
    const tested = await apiData<DatabaseConnectionTestDto>('/api/v1/databaseConnections/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return {
      databaseType: tested.databaseType,
      serverVersion: tested.serverVersion?.trim() ?? '',
      message: tested.message,
      elapsedMillis: tested.elapsedMillis,
    } satisfies DatabaseConnectionTestResult;
  }

  return {
    connections: sortedConnections,
    refreshConnections,
    getConnection,
    createConnection,
    updateConnection,
    removeConnection,
    removeConnections,
    testConnection,
    testDraft,
  };
}
