/**
 * solution-diff.js
 * 评测输出差异对比：解析判题机写入 runtimeinfo.error（diff.out / error.out）的差异文本，
 * 在 reinfo.php 页面渲染并排对比视图，支持判题机三种 diff 格式（OJ_FULL_DIFF=1/2/3）及评测明细表。
 * 数据来源：window.OJ_SOLUTION_DIFF = { sid, text, messages }（由 reinfo.php 在通过原有可见性校验后注入）。
 * 所有文本均通过 textContent 写入，避免标准输出中的 HTML/脚本被解释。
 */
(function () {
  'use strict';

  var data = window.OJ_SOLUTION_DIFF;
  if (!data || typeof data.text !== 'string' || !data.text) return;
  if (data.text.length > 65536) return;

  var MESSAGES = data.messages || {};
  var MAX_CASES = 30;
  var MAX_CELL_CHARS = 400;

  function msg(key, fallback) {
    return (MESSAGES && MESSAGES[key]) ? String(MESSAGES[key]) : fallback;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function trimBlankLines(arr) {
    var out = arr.slice();
    while (out.length && out[0].trim() === '') out.shift();
    while (out.length && out[out.length - 1].trim() === '') out.pop();
    return out;
  }

  function splitPipeRow(line) {
    var s = String(line).trim();
    if (s.charAt(0) === '|') s = s.slice(1);
    if (s.charAt(s.length - 1) === '|') s = s.slice(0, -1);
    return s.split('|').map(function (p) { return p.trim(); });
  }

  function decodeTableCell(value) {
    var s = String(value == null ? '' : value).trim();
    if (s.length >= 2 && s.charAt(0) === '`' && s.charAt(s.length - 1) === '`') {
      s = s.slice(1, -1);
    }
    return s;
  }

  function isCaseHeaderAt(lines, i) {
    if (i + 1 >= lines.length) return false;
    var name = lines[i].trim();
    if (!name || name.length > 200) return false;
    if (/^[=\-|]/.test(name)) return false;
    if (lines[i + 1].trim() !== '--') return false;
    return true;
  }

  function parseSideLine(line) {
    var s = String(line).replace(/\s+$/, '');
    var idx = s.indexOf('|');
    if (idx !== -1) {
      return {
        expected: s.slice(0, idx).replace(/\s+$/, ''),
        yours: s.slice(idx + 1).replace(/^\s+/, '')
      };
    }
    return { raw: s };
  }

  function parseCases(lines) {
    var cases = [];
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      var full = /^={3,}\s*\[(.+?)\]\s*={3,}\s*$/.exec(line.trim());
      if (full) {
        var sec = { input: [], expected: [], yours: [], diff: [] };
        var cur = null;
        var j = i + 1;
        while (j < lines.length) {
          var l = lines[j];
          var lt = l.trim();
          if (/^={10,}$/.test(lt)) { j++; break; }
          if (/^-{3,}\s*test in\b/.test(lt)) cur = 'input';
          else if (/^-{3,}\s*test out\b/.test(lt)) cur = 'expected';
          else if (/^-{3,}\s*user out\b/.test(lt)) cur = 'yours';
          else if (/^-{3,}\s*diff out\b/.test(lt)) cur = 'diff';
          else if (cur) sec[cur].push(l);
          j++;
        }
        cases.push({
          name: full[1].trim(),
          mode: 'full',
          sections: {
            input: trimBlankLines(sec.input),
            expected: trimBlankLines(sec.expected),
            yours: trimBlankLines(sec.yours),
            diff: trimBlankLines(sec.diff)
          }
        });
        i = j;
        continue;
      }

      if (isCaseHeaderAt(lines, i)) {
        var name = line.trim();
        var contentIdx = i + 2;
        var header = contentIdx < lines.length ? lines[contentIdx].trim() : '';
        if (/^\|?\s*Expected\s*\|/.test(header)) {
          if (header.charAt(0) === '|') {
            // 格式一（OJ_FULL_DIFF=1）：Markdown 表格 |Expected|Yours
            var rows = [];
            var m = contentIdx + 1;
            if (m < lines.length && /^\|?-+\|?-+/.test(lines[m].trim())) m++;
            while (m < lines.length && lines[m].trim().charAt(0) === '|') {
              var cells = splitPipeRow(lines[m]);
              var exp = cells[0] || '';
              var you = cells[1] || '';
              if (!(exp === 'Expected' && you === 'Yours') && !(exp === '--' && you === '--')) {
                if (!(exp === '...' && you === '...')) {
                  rows.push({ expected: decodeTableCell(exp), yours: decodeTableCell(you) });
                }
              }
              m++;
            }
            cases.push({ name: name, mode: 'table', rows: rows });
            i = m;
            continue;
          }
          if (/^Expected\|Yours\s*$/.test(header)) {
            // 格式二（OJ_FULL_DIFF=2）：diff -y 并排文本
            var sideRows = [];
            var k = contentIdx + 1;
            if (k < lines.length && /^--\|--\s*$/.test(lines[k].trim())) k++;
            while (k < lines.length) {
              var l2 = lines[k];
              var t2 = l2.trim();
              if (isCaseHeaderAt(lines, k)) break;
              if (/^filename\|size\|result\|memory\|time$/.test(t2)) break;
              if (t2 === '') {
                if (k + 1 >= lines.length) { k++; break; }
                if (isCaseHeaderAt(lines, k + 1) || /^={3,}/.test((lines[k + 1] || '').trim())) break;
                k++;
                continue;
              }
              sideRows.push(parseSideLine(l2));
              k++;
            }
            cases.push({ name: name, mode: 'side', rows: sideRows });
            i = k;
            continue;
          }
        }
      }
      i++;
    }
    return cases;
  }

  function parseDiff(rawText) {
    var text = String(rawText).replace(/\r\n?/g, '\n');
    var allLines = text.split('\n');
    while (allLines.length && allLines[allLines.length - 1] === '') allLines.pop();

    var summary = null;
    var summaryRange = null;
    for (var i = allLines.length - 1; i >= 0; i--) {
      if (/^filename\|size\|result\|memory\|time\s*$/.test(allLines[i].trim())) {
        var sep = (allLines[i + 1] || '').trim().replace(/\s+/g, '');
        if (/^--\|--\|--\|--\|--$/.test(sep)) {
          var rows = [];
          var j = i + 2;
          while (j < allLines.length) {
            var ln = allLines[j].trim();
            if (!ln || ln.indexOf('|') === -1) break;
            rows.push(ln.split('|').map(function (c) { return c.trim(); }));
            j++;
          }
          summary = { headers: ['filename', 'size', 'result', 'memory', 'time'], rows: rows };
          summaryRange = { start: i, end: j };
          break;
        }
      }
    }

    var lines = summaryRange
      ? allLines.slice(0, summaryRange.start).concat(allLines.slice(summaryRange.end))
      : allLines;
    return { cases: parseCases(lines), summary: summary };
  }

  function displayText(s) {
    var str = String(s == null ? '' : s);
    if (str.length > MAX_CELL_CHARS) {
      return { text: str.slice(0, MAX_CELL_CHARS) + '…', full: str };
    }
    return { text: str, full: null };
  }

  function renderCell(text, missing) {
    var td = document.createElement('td');
    td.className = 'oj-sdiff-cell';
    if (missing) {
      td.className += ' oj-sdiff-missing';
      td.textContent = msg('missingLine', '（无更多输出）');
      return td;
    }
    var str = String(text == null ? '' : text);
    if (str === '') {
      td.className += ' oj-sdiff-empty';
      td.textContent = msg('emptyLine', '（空行）');
      return td;
    }
    var d = displayText(str);
    td.textContent = d.text;
    if (d.full !== null) td.title = d.full;
    return td;
  }

  function appendLinenoRow(tbody, className, lineno) {
    var tr = document.createElement('tr');
    if (className) tr.className = className;
    tr.appendChild(el('td', 'oj-sdiff-lineno', lineno));
    tbody.appendChild(tr);
    return tr;
  }

  function createTable(headers) {
    var table = el('table', 'oj-sdiff-table');
    var thead = document.createElement('thead');
    var tr = document.createElement('tr');
    tr.appendChild(el('th', 'oj-sdiff-lineno', msg('lineHeader', '行')));
    headers.forEach(function (h) { tr.appendChild(el('th', null, h)); });
    thead.appendChild(tr);
    table.appendChild(thead);
    table.appendChild(document.createElement('tbody'));
    return table;
  }

  function renderComparison(headers, list) {
    var table = createTable(headers);
    var tbody = table.tBodies[0];
    var firstDiff = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].diff && !list[i].raw) { firstDiff = i; break; }
    }
    list.forEach(function (row, idx) {
      if (row.raw !== undefined) {
        var trr = appendLinenoRow(tbody, 'oj-sdiff-row oj-sdiff-context', idx + 1);
        var td = document.createElement('td');
        td.setAttribute('colspan', '2');
        if (row.raw === '') {
          td.className = 'oj-sdiff-empty';
          td.textContent = msg('emptyLine', '（空行）');
        } else {
          var d = displayText(row.raw);
          td.textContent = d.text;
          if (d.full !== null) td.title = d.full;
        }
        trr.appendChild(td);
        return;
      }
      var cls = 'oj-sdiff-row';
      if (row.diff) cls += idx === firstDiff ? ' oj-sdiff-first-diff' : ' oj-sdiff-diff';
      var tr = appendLinenoRow(tbody, cls, idx + 1);
      tr.appendChild(renderCell(row.left, !!row.missingLeft));
      tr.appendChild(renderCell(row.right, !!row.missingRight));
    });
    return table;
  }

  function rowsFromTable(c) {
    return c.rows.map(function (r) {
      return { left: r.expected, right: r.yours, diff: r.expected !== r.yours };
    });
  }

  function rowsFromSide(c) {
    return c.rows.map(function (r) {
      if (r.raw !== undefined) return { raw: r.raw };
      return { left: r.expected, right: r.yours, diff: r.expected !== r.yours };
    });
  }

  function rowsFromFull(c) {
    var exp = c.sections.expected || [];
    var you = c.sections.yours || [];
    var n = Math.max(exp.length, you.length);
    var rows = [];
    for (var i = 0; i < n; i++) {
      var hasL = i < exp.length;
      var hasR = i < you.length;
      rows.push({
        left: hasL ? exp[i] : '',
        right: hasR ? you[i] : '',
        missingLeft: !hasL,
        missingRight: !hasR,
        diff: exp[i] !== you[i]
      });
    }
    return rows;
  }

  function renderDetails(title, lines) {
    var details = document.createElement('details');
    details.className = 'oj-sdiff-details';
    var summary = document.createElement('summary');
    summary.textContent = title + '（' + lines.length + ' 行）';
    details.appendChild(summary);
    var pre = document.createElement('pre');
    pre.textContent = lines.join('\n');
    details.appendChild(pre);
    return details;
  }

  function renderCase(c) {
    var card = el('div', 'oj-sdiff-case');
    card.setAttribute('data-mode', c.mode);
    var head = el('div', 'oj-sdiff-case-head');
    head.appendChild(el('span', 'oj-sdiff-case-name', c.name || '测试点'));
    var badgeText = c.mode === 'table'
      ? msg('modeTable', '差异片段')
      : (c.mode === 'side' ? msg('modeSide', '并排输出') : msg('modeFull', '完整输出'));
    head.appendChild(el('span', 'oj-sdiff-badge', badgeText));
    card.appendChild(head);

    var headers = [msg('expected', '期望输出'), msg('yours', '你的输出')];
    if (c.mode === 'table') {
      if (!c.rows.length) {
        card.appendChild(el('div', 'oj-sdiff-warn', msg('emptyCase', '该测试点没有可解析的差异行。')));
      } else {
        card.appendChild(renderComparison(headers, rowsFromTable(c)));
      }
    } else if (c.mode === 'side') {
      if (!c.rows.length) {
        card.appendChild(el('div', 'oj-sdiff-warn', msg('emptyCase', '该测试点没有可解析的差异行。')));
      } else {
        card.appendChild(renderComparison(headers, rowsFromSide(c)));
      }
    } else {
      if (c.sections.input && c.sections.input.length) {
        card.appendChild(renderDetails(msg('inputTitle', '测试输入'), c.sections.input));
      }
      var fullRows = rowsFromFull(c);
      if (fullRows.length) {
        card.appendChild(renderComparison(headers, fullRows));
      }
      if (c.sections.diff && c.sections.diff.length) {
        card.appendChild(renderDetails(msg('diffRawTitle', 'diff -y 原始对比'), c.sections.diff));
      }
    }
    return card;
  }

  function headerLabel(key) {
    var labels = {
      filename: msg('filename', '文件名'),
      size: msg('size', '大小'),
      result: msg('result', '结果'),
      memory: msg('memory', '内存'),
      time: msg('time', '耗时')
    };
    return labels[key] || key;
  }

  function renderSummary(summary) {
    var wrap = el('div', 'oj-sdiff-summary');
    wrap.appendChild(el('div', 'oj-sdiff-section-title', msg('summaryTitle', '评测明细')));
    var table = el('table', 'oj-sdiff-table oj-sdiff-summary-table');
    var thead = document.createElement('thead');
    var hr = document.createElement('tr');
    summary.headers.forEach(function (h) { hr.appendChild(el('th', null, headerLabel(h))); });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = document.createElement('tbody');
    summary.rows.forEach(function (cells) {
      var tr = document.createElement('tr');
      for (var i = 0; i < summary.headers.length; i++) {
        tr.appendChild(el('td', null, cells[i] === undefined ? '' : cells[i]));
      }
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function ensureStyles() {
    if (document.getElementById('oj-sdiff-style')) return;
    var style = document.createElement('style');
    style.id = 'oj-sdiff-style';
    style.textContent = [
      '.oj-sdiff-root{margin:0 0 10px;}',
      '.oj-sdiff-tabs{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:8px;}',
      '.oj-sdiff-tab{border:1px solid #cfd8e3;background:transparent;color:inherit;border-radius:4px;padding:4px 10px;cursor:pointer;font-size:13px;}',
      '.oj-sdiff-tab.oj-sdiff-active{background:#2563eb;border-color:#2563eb;color:#fff;}',
      '.oj-sdiff-meta{font-size:12px;color:#888;margin-left:auto;}',
      '.oj-sdiff-hint{font-size:12px;color:#888;margin:0 0 8px;}',
      '.oj-sdiff-case{border:1px solid rgba(128,128,128,.35);border-radius:6px;margin-bottom:10px;overflow:hidden;}',
      '.oj-sdiff-case-head{background:rgba(128,128,128,.12);padding:5px 10px;font-size:13px;font-weight:bold;display:flex;gap:8px;align-items:center;}',
      '.oj-sdiff-case-name{font-family:Consolas,Monaco,"Courier New",monospace;}',
      '.oj-sdiff-badge{font-weight:normal;font-size:11px;color:#666;border:1px solid rgba(128,128,128,.4);border-radius:999px;padding:0 6px;}',
      '.oj-sdiff-table{border-collapse:collapse;width:100%;font-family:Consolas,Monaco,"Courier New",monospace;font-size:13px;table-layout:fixed;}',
      '.oj-sdiff-table th,.oj-sdiff-table td{border:1px solid rgba(128,128,128,.25);padding:4px 8px;text-align:left;vertical-align:top;word-break:break-all;white-space:pre-wrap;}',
      '.oj-sdiff-table th{background:rgba(128,128,128,.12);font-family:inherit;}',
      '.oj-sdiff-table th:first-child,.oj-sdiff-table td.oj-sdiff-lineno{width:44px;text-align:right;color:#888;}',
      '.oj-sdiff-row.oj-sdiff-diff td{background:rgba(255,193,7,.16);}',
      '.oj-sdiff-row.oj-sdiff-first-diff td{background:rgba(244,67,54,.20);}',
      '.oj-sdiff-row.oj-sdiff-first-diff td:first-child{border-left:3px solid #d32f2f;}',
      '.oj-sdiff-row.oj-sdiff-context td{background:rgba(128,128,128,.08);}',
      '.oj-sdiff-missing,.oj-sdiff-empty{color:#999;font-style:italic;}',
      '.oj-sdiff-details{margin:6px 0;}',
      '.oj-sdiff-details summary{cursor:pointer;font-size:13px;padding:4px 10px;color:#2563eb;}',
      '.oj-sdiff-details pre{margin:0;padding:8px 10px;max-height:260px;overflow:auto;font-family:Consolas,Monaco,"Courier New",monospace;font-size:12px;white-space:pre-wrap;word-break:break-all;border-top:1px solid rgba(128,128,128,.2);}',
      '.oj-sdiff-summary{margin-bottom:10px;}',
      '.oj-sdiff-summary-table td{font-size:12px;}',
      '.oj-sdiff-section-title{font-size:13px;font-weight:bold;margin:0 0 6px;}',
      '.oj-sdiff-warn{font-size:12px;color:#b26a00;margin:6px 10px;}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function init() {
    var raw = document.getElementById('errtxt');
    if (!raw || raw.getAttribute('data-oj-sdiff')) return;
    var parsed;
    try {
      parsed = parseDiff(data.text);
    } catch (e) {
      return;
    }
    if (!parsed || !parsed.cases || !parsed.cases.length) return;
    raw.setAttribute('data-oj-sdiff', '1');

    ensureStyles();

    var root = el('div', 'oj-sdiff-root');
    root.setAttribute('data-sid', String(data.sid || 0));

    var tabs = el('div', 'oj-sdiff-tabs');
    var btnDiff = el('button', 'oj-sdiff-tab oj-sdiff-active', msg('diffTitle', '并排对比'));
    btnDiff.type = 'button';
    btnDiff.setAttribute('data-view', 'diff');
    var btnRaw = el('button', 'oj-sdiff-tab', msg('rawTitle', '原始文本'));
    btnRaw.type = 'button';
    btnRaw.setAttribute('data-view', 'raw');
    tabs.appendChild(btnDiff);
    tabs.appendChild(btnRaw);
    var total = parsed.cases.length;
    tabs.appendChild(el('span', 'oj-sdiff-meta', '共 ' + total + ' 个差异测试点'));
    root.appendChild(tabs);

    var hint = el('div', 'oj-sdiff-hint', msg('hint', '红色行为首个不同之处；↩ 表示行尾，⛔ 表示输出结束。'));
    root.appendChild(hint);

    var panel = el('div', 'oj-sdiff-panel');
    if (parsed.summary && parsed.summary.rows.length) {
      panel.appendChild(renderSummary(parsed.summary));
    }
    parsed.cases.slice(0, MAX_CASES).forEach(function (c) {
      panel.appendChild(renderCase(c));
    });
    if (total > MAX_CASES) {
      panel.appendChild(el('div', 'oj-sdiff-warn', '差异测试点较多，仅显示前 ' + MAX_CASES + ' 个（共 ' + total + ' 个）。'));
    }
    root.appendChild(panel);

    raw.parentNode.insertBefore(root, raw);
    raw.style.display = 'none';

    function show(view) {
      if (view === 'raw') {
        panel.style.display = 'none';
        hint.style.display = 'none';
        raw.style.display = '';
        btnRaw.classList.add('oj-sdiff-active');
        btnDiff.classList.remove('oj-sdiff-active');
      } else {
        panel.style.display = '';
        hint.style.display = '';
        raw.style.display = 'none';
        btnDiff.classList.add('oj-sdiff-active');
        btnRaw.classList.remove('oj-sdiff-active');
      }
    }
    btnDiff.addEventListener('click', function () { show('diff'); });
    btnRaw.addEventListener('click', function () { show('raw'); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
