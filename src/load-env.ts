import { config } from 'dotenv';

/**
 * Loads environment variables from files, chosen by NODE_ENV (development when unset):
 *
 *   1. `.env.<NODE_ENV>`  (e.g. `.env.staging`, `.env.production`): this environment's values
 *   2. `.env`             shared defaults
 *
 * Variables already in the process environment (from Docker Compose `env_file`/`environment`, CI or the
 * shell) always win, then the environment's file, then `.env`. Missing files are skipped, so a container
 * that gets its variables from Compose loads nothing here.
 *
 * Import this module first, before anything that reads `process.env`, instead of `dotenv/config`.
 */
export const NODE_ENV = process.env['NODE_ENV']?.trim() || 'development';

config({ path: [`.env.${NODE_ENV}`, '.env'], quiet: true });
