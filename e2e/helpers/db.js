// Database helpers for the Playwright suite.
// Uses the MariaDB/MySQL CLI to reset the fixture between runs.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const MARIADB_EXE = process.env.MARIADB_BIN || path.join(REPO_ROOT, '..', 'mariadb-10.6.28-winx64', 'bin', 'mariadb.exe');
const MYSQL_EXE = process.env.MYSQL_BIN || (fs.existsSync(MARIADB_EXE) ? MARIADB_EXE : 'mysql');
const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_PORT = process.env.DB_PORT || '3306';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASS = process.env.DB_PASS || 'root';
const DB_NAME = process.env.DB_NAME || 'jol';

function baseArgs() {
  const args = [`-h${DB_HOST}`, `-P${DB_PORT}`, `-u${DB_USER}`, '--default-character-set=utf8mb4'];
  if (process.env.MYSQL_SKIP_SSL === '1') args.push('--skip-ssl');
  if (DB_PASS) args.push(`-p${DB_PASS}`);
  args.push(DB_NAME);
  return args;
}

function query(sql, extraArgs = []) {
  // Pipe SQL through stdin (UTF-8) to avoid Windows argv codepage mangling non-ASCII text.
  const args = baseArgs().concat(extraArgs, ['-N', '-B']);
  return execFileSync(MYSQL_EXE, args, { input: sql, encoding: 'utf8', timeout: 30000 }).trim();
}

function exec(sql) {
  const args = baseArgs();
  return execFileSync(MYSQL_EXE, args, { input: sql, encoding: 'utf8', timeout: 60000 });
}

function resetDatabase() {
  const seed = path.join(__dirname, '..', 'fixtures', 'seed.sql');
  const sql = fs.readFileSync(seed, 'utf8');
  // Pipe via input rather than shell redirection.
  const args = baseArgs();
  return execFileSync(MYSQL_EXE, args, { input: sql, encoding: 'utf8', timeout: 120000 });
}

module.exports = { MYSQL_EXE, DB_HOST, DB_PORT, DB_USER, DB_PASS, DB_NAME, query, exec, resetDatabase };
