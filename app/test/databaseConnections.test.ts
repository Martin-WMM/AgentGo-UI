import { describe, expect, it } from 'vitest';

import {
  connectionFailureI18n,
  databaseNameRequired,
  defaultDatabasePort,
} from '../src/composables/useDatabaseConnections';
import { FileRequestError } from '../src/api/fileRequest';
import {
  databaseStatusPresentation,
  databaseTypePresentation,
} from '../src/lib/databaseConnectionPresentation';

describe('database connection helpers', () => {
  it('uses one default port per engine', () => {
    expect(defaultDatabasePort('POSTGRESQL')).toBe(5432);
    expect(defaultDatabasePort('MYSQL')).toBe(3306);
    expect(defaultDatabasePort('MONGODB')).toBe(27017);
    expect(defaultDatabasePort('ELASTICSEARCH')).toBe(9200);
    expect(databaseNameRequired('POSTGRESQL')).toBe(true);
    expect(databaseNameRequired('MYSQL')).toBe(true);
    expect(databaseNameRequired('MONGODB')).toBe(false);
    expect(databaseNameRequired('ELASTICSEARCH')).toBe(false);
  });

  it('maps connection failures onto message keys', () => {
    expect(connectionFailureI18n(new Error('offline'), 'load')).toBe('connections.loadError');
    expect(connectionFailureI18n(new FileRequestError(409, 'dup', 'DATASOURCE-003'))).toBe(
      'connections.duplicateName',
    );
    expect(connectionFailureI18n(new FileRequestError(502, 'down', 'DATASOURCE-004'), 'test')).toBe(
      'connections.testError',
    );
    expect(connectionFailureI18n(new FileRequestError(401, 'auth', 'AUTH-002'))).toBe(
      'connections.authError',
    );
  });

  it('gives each engine and status its own presentation', () => {
    expect(databaseTypePresentation('POSTGRESQL').icon).not.toBe(
      databaseTypePresentation('ELASTICSEARCH').icon,
    );
    expect(databaseStatusPresentation('CONNECTED').color).not.toBe(
      databaseStatusPresentation('ERROR').color,
    );
  });
});
