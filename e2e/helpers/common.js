// Shared helpers for Playwright specs.
const path = require('path');
const fs = require('fs');
const { expect } = require('@playwright/test');

const AUTH_DIR = process.env.AUTH_DIR || path.join(__dirname, '..', '.auth');
const TEMPLATES = ['backrooms', 'bilibili', 'bs3', 'bshark', 'halloween', 'hellokity', 'luogu', 'matrix', 'mdui', 'minecraft', 'sidebar', 'stickman', 'sweet', 'syzoj', 'xmas'];

const PHP_ERR_RE = /<b>(Fatal error|Parse error|Warning|Notice|Deprecated|Recoverable fatal error)<\/b>|Fatal error:|Uncaught (?:Error|Exception|TypeError|ValueError|ArgumentCountError)|Parse error:|<b>Warning<\/b>:/;

function storageFor(user) {
  const file = path.join(AUTH_DIR, `${user}.json`);
  if (!fs.existsSync(file)) throw new Error(`Missing auth state for ${user} at ${file}`);
  return file;
}

function assertNoPhpError(body, contextLabel = '') {
  const m = PHP_ERR_RE.exec(body);
  if (m) {
    const start = Math.max(0, m.index - 120);
    const snippet = body.slice(start, m.index + 280).replace(/\s+/g, ' ');
    throw new Error(`PHP error output${contextLabel ? ' at ' + contextLabel : ''}: ${snippet}`);
  }
}

async function expectPageOk(res, label) {
  expect(res.status(), `HTTP status for ${label}`).toBe(200);
  const body = await res.text();
  assertNoPhpError(body, label);
  return body;
}

async function getWithUser(request, user, url) {
  // request fixture is created by the test; here we accept an APIRequestContext.
  const res = await request.get(url, { failOnStatusCode: false });
  return res;
}

module.exports = { TEMPLATES, PHP_ERR_RE, storageFor, assertNoPhpError, expectPageOk };
