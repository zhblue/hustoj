#!/usr/bin/env node
/*
 * 读取 Playwright JSON reporter 输出的 results.json，把失败用例的标题与错误信息
 * 汇总打印，并以 GitHub Actions 注解（::error）的形式输出，便于在 Actions 页面
 * 直接定位失败原因（公开仓库无需 token 即可通过 check-run annotations API 读取）。
 *
 * 用法：
 *   node scripts/report-failures.js [results.json] [sliceIndex] [sliceTotal]
 *
 * GitHub 对每个 step 的注解数量有限制（通常 10 条），因此工作流可以传入
 * sliceIndex/sliceTotal 把失败清单拆到多个 step 里输出。
 */
const fs = require('fs');
const path = require('path');

const resultsFile = process.argv[2] || path.join(__dirname, '..', 'test-results', 'results.json');
const sliceIndex = parseInt(process.argv[3] || '0', 10);
const sliceTotal = Math.max(1, parseInt(process.argv[4] || '1', 10));
const MAX_LEN = parseInt(process.env.CI_REPORT_MAX || '1200', 10);

function clean(text) {
  return String(text || '')
    .replace(/\u001b\[[0-9;]*m/g, '')
    .replace(/\r/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeData(text) {
  return clean(text)
    .replace(/%/g, '%25')
    .replace(/\r/g, '%0D')
    .replace(/\n/g, '%0A');
}

function escapeProp(text) {
  return clean(text)
    .replace(/%/g, '%25')
    .replace(/\r/g, '%0D')
    .replace(/\n/g, '%0A')
    .replace(/:/g, '%3A')
    .replace(/,/g, '%2C');
}

function collectFailures() {
  if (!fs.existsSync(resultsFile)) {
    console.log(`[ci-report] results.json not found at ${resultsFile}`);
    return null;
  }
  const data = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
  const failures = [];

  function walkSuite(suite, parents) {
    const chain = suite.title ? parents.concat(suite.title) : parents.slice();
    for (const spec of suite.specs || []) {
      const specFile = spec.file || suite.file || '';
      for (const test of spec.tests || []) {
        const results = test.results || [];
        const failed = results.find((r) => r.status !== 'passed' && r.status !== 'skipped');
        if (!failed) continue;
        const err = failed.error || {};
        const rawMessage = String(err.message || err.stack || failed.status || 'failed');
        const message = clean(rawMessage).slice(0, MAX_LEN);
        // 页面断言失败时，把页面里 alert 提示的正文提到最前面，方便直接定位。
        const alerts = [];
        const alertRe = /alert alert-(?:warning|danger|info|success)[^>]*>([\s\S]{0,400}?)<\/div>/g;
        let am;
        while ((am = alertRe.exec(rawMessage)) && alerts.length < 3) {
          const txt = clean(am[1].replace(/<[^>]+>/g, ' '));
          if (txt) alerts.push(txt);
        }
        const prefix = alerts.length ? `[alert: ${alerts.join(' | ')}] ` : '';
        failures.push({
          file: specFile,
          line: spec.line || 0,
          title: spec.title || test.title || chain.join(' > '),
          status: failed.status,
          message: (prefix + message).slice(0, MAX_LEN),
        });
      }
    }
    for (const child of suite.suites || []) walkSuite(child, chain);
  }

  for (const suite of data.suites || []) walkSuite(suite, []);
  return { data, failures };
}

const collected = collectFailures();
if (!collected) process.exit(0);
const { data, failures } = collected;

console.log(`[ci-report] total failed: ${failures.length}`);

if (sliceIndex === 0) {
  const lines = [];
  lines.push(`### Playwright 失败用例（${failures.length}）`);
  for (const f of failures) {
    lines.push(`- \`${f.file}:${f.line}\` ${f.title}`);
    lines.push('  ```');
    lines.push('  ' + f.message.slice(0, 800));
    lines.push('  ```');
  }
  const summary = lines.join('\n');
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
  }
  const outDir = path.dirname(resultsFile);
  fs.writeFileSync(path.join(outDir, 'failures.txt'), summary + '\n');
}

failures.forEach((f, idx) => {
  if (idx % sliceTotal !== sliceIndex) return;
  const loc = `${f.file}:${f.line}`;
  console.log(`::error file=${escapeProp(f.file)},line=${f.line},title=${escapeProp(f.title)}::${escapeData(f.message)}`);
});

// 顶层错误（global setup / teardown 失败时 playwright 写入 data.errors）
for (const err of data.errors || []) {
  const msg = clean(err.message || err).slice(0, MAX_LEN);
  if (sliceIndex === 0) {
    console.log(`::error title=Global error::${escapeData(msg)}`);
  }
}
