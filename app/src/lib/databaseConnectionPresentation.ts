import type { DatabaseConnectionStatus, DatabaseType } from '../composables/useDatabaseConnections';

/** Visual treatment for a database engine or connection status. */
export interface DatabaseConnectionPresentation {
  color: string;
  icon: string;
}

const typePresentations: Record<DatabaseType, DatabaseConnectionPresentation> = {
  POSTGRESQL: { color: '#336791', icon: 'lucide:database' },
  MYSQL: { color: '#00758f', icon: 'lucide:database' },
  MONGODB: { color: '#00684a', icon: 'lucide:leaf' },
  ELASTICSEARCH: { color: '#d97706', icon: 'lucide:search' },
};

const statusPresentations: Record<DatabaseConnectionStatus, DatabaseConnectionPresentation> = {
  CONNECTED: { color: '#059669', icon: 'lucide:plug-zap' },
  ERROR: { color: '#dc2626', icon: 'lucide:triangle-alert' },
  UNKNOWN: { color: '#64748b', icon: 'lucide:circle-dashed' },
};

/**
 * Returns the icon and accent color for a database engine.
 *
 * @param type selected engine
 * @returns presentation tokens
 */
export function databaseTypePresentation(type: DatabaseType): DatabaseConnectionPresentation {
  return typePresentations[type];
}

/**
 * Returns the icon and accent color for a connection-test status.
 *
 * @param status last test status
 * @returns presentation tokens
 */
export function databaseStatusPresentation(
  status: DatabaseConnectionStatus,
): DatabaseConnectionPresentation {
  return statusPresentations[status];
}
