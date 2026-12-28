// Helpers to temporarily override site configuration for coverage windows.
// repo/global.php is a local (untracked) test override included by include/db_info.inc.php
// right after the default static assignments and before include/init.php runs.
const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const GLOBAL_FILE = path.join(REPO_ROOT, 'global.php');
const DB_INFO_FILE = path.join(REPO_ROOT, 'trunk', 'web', 'include', 'db_info.inc.php');

function readText(file) {
  return fs.readFileSync(file, 'utf8');
}

function writeText(file, text) {
  fs.writeFileSync(file, text);
}

// Run fn while appending extra PHP statements to repo/global.php. Always restores the file.
async function withGlobal(extraPhp, fn) {
  const saved = fs.existsSync(GLOBAL_FILE) ? readText(GLOBAL_FILE) : '<?php\n';
  writeText(GLOBAL_FILE, saved.replace(/\?>\s*$/, '') + '\n' + extraPhp + '\n');
  try {
    return await fn();
  } finally {
    writeText(GLOBAL_FILE, saved);
  }
}

// Run fn with a temporary textual replacement inside include/db_info.inc.php.
async function withDbInfo(sedPairs, fn) {
  const saved = readText(DB_INFO_FILE);
  let next = saved;
  for (const [from, to] of sedPairs) {
    if (!next.includes(from)) throw new Error(`db_info replacement source not found: ${from}`);
    next = next.split(from).join(to);
  }
  writeText(DB_INFO_FILE, next);
  try {
    return await fn();
  } finally {
    writeText(DB_INFO_FILE, saved);
  }
}

module.exports = { GLOBAL_FILE, DB_INFO_FILE, withGlobal, withDbInfo };
