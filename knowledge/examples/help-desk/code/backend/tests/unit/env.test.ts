import { describe, expect, it } from 'vitest';
import { ConfigError, DEV_PLACEHOLDER_JWT_SECRET, loadConfig } from '../../src/config/env';

describe('config/env', () => {
  it('[UT-HD-028] applies defaults and parses ALLOWED_UPLOAD_TYPES / MAX_UPLOAD_MB', () => {
    const config = loadConfig({ DB_FILE: ':memory:', ALLOWED_UPLOAD_TYPES: 'PDF, png ,pdf', MAX_UPLOAD_MB: '2' });
    expect(config.port).toBe(4000);
    expect(config.jwtExpiresIn).toBe('8h');
    expect(config.allowedUploadTypes).toEqual(['pdf', 'png']);
    expect(config.maxUploadBytes).toBe(2 * 1024 * 1024);
    expect(config.dbFile).toBe(':memory:');
    expect(config.jwtSecret).toBe(DEV_PLACEHOLDER_JWT_SECRET);
    expect(config.usingPlaceholderSecret).toBe(true);
  });

  it('[UT-HD-029] rejects invalid values with a readable ConfigError (unsupported upload type, bad port)', () => {
    expect(() => loadConfig({ ALLOWED_UPLOAD_TYPES: 'exe' })).toThrow(ConfigError);
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT/);
    expect(() => loadConfig({ JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it('[UT-HD-030] refuses to start in production with a missing or placeholder JWT_SECRET', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: DEV_PLACEHOLDER_JWT_SECRET })).toThrow(/JWT_SECRET/);
    expect(loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'a-real-secret-from-a-vault-123' }).usingPlaceholderSecret).toBe(false);
  });
});
