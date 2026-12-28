// Playwright global setup: reset fixture database, clear old coverage data and create auth states.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { request } = require('@playwright/test');
const { resetDatabase, query } = require('./db');

const AUTH_DIR = process.env.AUTH_DIR || path.join(__dirname, '..', '.auth');
const COV_DIR = process.env.COV_DATA_DIR || path.resolve(__dirname, '..', '..', '..', 'scan', 'cov_data');
const OJ_DATA_DIR = process.env.OJ_DATA_DIR || 'C:/home/judge/data';

// Remove test-generated problem data directories that no longer belong to any
// seeded problem. Leftovers from earlier runs otherwise make problem_add
// (mkdir) and problem_changeid (rename) fail on Windows.
function cleanupOrphanProblemData() {
  if (!fs.existsSync(OJ_DATA_DIR)) return;
  const keep = new Set(['0']);
  for (const line of query('SELECT problem_id FROM problem').split(/\r?\n/)) {
    const id = line.trim();
    if (id) keep.add(id);
  }
  let removed = 0;
  for (const name of fs.readdirSync(OJ_DATA_DIR)) {
    if (!/^\d+$/.test(name) || keep.has(name)) continue;
    try {
      fs.rmSync(path.join(OJ_DATA_DIR, name), { recursive: true, force: true });
      removed++;
    } catch (e) {
      console.warn(`[global-setup] orphan data cleanup skipped ${name}: ${e.message}`);
    }
  }
  if (removed) console.log(`[global-setup] removed ${removed} orphan problem data dir(s) from ${OJ_DATA_DIR}`);
}

function md5(s) {
  return crypto.createHash('md5').update(s).digest('hex');
}

async function makeStorageState(baseURL, userId, password, outFile) {
  const ctx = await request.newContext({ baseURL, ignoreHTTPSErrors: true });
  await ctx.get('/loginpage.php');
  const res = await ctx.post('/login.php', {
    form: { user_id: userId, password: md5(password), submit: '1' },
    failOnStatusCode: false,
  });
  if (!res.ok()) throw new Error(`login failed for ${userId}: HTTP ${res.status()}`);
  const body = await res.text();
  if (/alert\('UserName or Password Wrong!'\)/.test(body)) {
    throw new Error(`login failed for ${userId}: wrong password`);
  }
  await ctx.storageState({ path: outFile });
  await ctx.dispose();
}

module.exports = async (config) => {
  const baseURL = (config.projects[0] && config.projects[0].use && config.projects[0].use.baseURL) || process.env.BASE_URL || 'http://127.0.0.1:8080';

  // reset fixture data
  resetDatabase();
  cleanupOrphanProblemData();

  // clear coverage data from previous run
  if (process.env.CLEAR_COVERAGE !== '0') {
    try {
      if (fs.existsSync(COV_DIR)) {
        for (const f of fs.readdirSync(COV_DIR)) {
          if (f.endsWith('.json')) fs.unlinkSync(path.join(COV_DIR, f));
        }
      }
    } catch (e) {
      console.warn('coverage dir cleanup skipped:', e.message);
    }
  }

  fs.mkdirSync(AUTH_DIR, { recursive: true });
  for (const u of ['admin', 'teacher', 'testuser', 'user2']) {
    await makeStorageState(baseURL, u, 'root123', path.join(AUTH_DIR, `${u}.json`));
  }
  console.log(`[global-setup] database seeded, auth states prepared for ${baseURL}`);
};
