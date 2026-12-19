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
