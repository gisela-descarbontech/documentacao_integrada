/**
 * Migration runner utility.
 * Executes SQL migration files in sequential order against PostgreSQL.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export interface MigrationFile {
  name: string;
  path: string;
  order: number;
}

/**
 * Returns all migration files sorted by their sequential number.
 */
export function getMigrationFiles(): MigrationFile[] {
  const migrationsDir = __dirname;
  const files = readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .map((file) => {
      const order = parseInt(file.split('_')[0], 10);
      return {
        name: file,
        path: join(migrationsDir, file),
        order,
      };
    })
    .sort((a, b) => a.order - b.order);

  return files;
}

/**
 * Reads the SQL content of a migration file.
 */
export function readMigrationSql(migrationFile: MigrationFile): string {
  return readFileSync(migrationFile.path, 'utf-8');
}

/**
 * Returns all migration SQL statements in execution order.
 */
export function getAllMigrationsSql(): string[] {
  return getMigrationFiles().map(readMigrationSql);
}
