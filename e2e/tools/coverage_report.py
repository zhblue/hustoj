#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Merge Xdebug per-request coverage JSON files and report PHP line coverage.

Usage:
    python coverage_report.py --cov-dir DIR --web-root DIR [--exclude REGEX ...] [--json OUT] [--html OUT]

Each request JSON is written by the coverage bootstrap with structure:
    {"uri": "...", "data": {"relative/path.php": {"line": 1|-1|-2, ...}}}
Line values follow Xdebug semantics:
    1  executed
   -1  executable but not executed
   -2  dead code (ignored for coverage denominator)
"""
import argparse
import json
import os
import re
import sys
from collections import defaultdict


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cov-dir", required=True)
    ap.add_argument("--web-root", required=True)
    ap.add_argument("--exclude", action="append", default=[])
    ap.add_argument("--json", dest="json_out")
    ap.add_argument("--html", dest="html_out")
    ap.add_argument("--top", type=int, default=30)
    ap.add_argument("--min-lines", type=int, default=1)
    args = ap.parse_args()

    web_root = os.path.abspath(args.web_root)
    exclude_res = [re.compile(p) for p in args.exclude]

    # rel path -> {line: 1 | -1}
    executed = defaultdict(set)
    executable = defaultdict(set)
    requests = 0
    request_files = []

    for name in sorted(os.listdir(args.cov_dir)):
        if not name.endswith(".json"):
            continue
        path = os.path.join(args.cov_dir, name)
        try:
            with open(path, encoding="utf-8") as f:
                payload = json.load(f)
        except Exception:
            continue
        requests += 1
        request_files.append(payload.get("uri", ""))
        data = payload.get("data") or {}
        for rel, lines in data.items():
            rel_norm = rel.replace("\\", "/")
            if any(r.search(rel_norm) for r in exclude_res):
                continue
            if not rel_norm.lower().endswith(".php"):
                continue
            for line_s, val in lines.items():
                try:
                    line_no = int(line_s)
                except ValueError:
                    continue
                if val == -2:
                    continue
                executable[rel_norm].add(line_no)
                if val == 1:
                    executed[rel_norm].add(line_no)

    # All PHP files in the web root (for visibility of never-loaded files)
    all_php = []
    for dirpath, dirnames, filenames in os.walk(web_root):
        for fn in filenames:
            if fn.lower().endswith(".php"):
                rel = os.path.relpath(os.path.join(dirpath, fn), web_root).replace("\\", "/")
                if any(r.search(rel) for r in exclude_res):
                    continue
                all_php.append(rel)
    all_php.sort()

    def bucket(rel):
        if "/" not in rel:
            return "root"
        return rel.split("/", 1)[0]

    per_bucket = defaultdict(lambda: [0, 0, 0])  # executable, covered, files
    file_rows = []
    total_exec = total_cov = 0
    loaded_files = 0
    unloaded = []

    for rel in all_php:
        ex = executable.get(rel, set())
        cv = executed.get(rel, set())
        if not ex:
            unloaded.append(rel)
            continue
        loaded_files += 1
        covered = len(cv & ex)
        total_exec += len(ex)
        total_cov += covered
        b = bucket(rel)
        per_bucket[b][0] += len(ex)
        per_bucket[b][1] += covered
        per_bucket[b][2] += 1
        pct = (100.0 * covered / len(ex)) if ex else 100.0
        file_rows.append((pct, rel, covered, len(ex), len(ex) - covered))

    total_pct = (100.0 * total_cov / total_exec) if total_exec else 0.0

    print("Requests merged: %d" % requests)
    print("PHP files in scope: %d (instrumented: %d, never loaded: %d)" % (len(all_php), loaded_files, len(unloaded)))
    print("Executable lines: %d, covered: %d, uncovered: %d" % (total_exec, total_cov, total_exec - total_cov))
    print("TOTAL LINE COVERAGE: %.2f%%" % total_pct)
    print("\nBy directory:")
    for b in sorted(per_bucket, key=lambda x: -per_bucket[x][0]):
        ex, cv, nf = per_bucket[b]
        pct = (100.0 * cv / ex) if ex else 0.0
        print("  %-12s %6.2f%%  %7d / %-7d lines  (%d files)" % (b, pct, cv, ex, nf))
    if unloaded:
        print("\nNever loaded PHP files (%d):" % len(unloaded))
        for rel in unloaded[:80]:
            print("  " + rel)
        if len(unloaded) > 80:
            print("  ... (%d more)" % (len(unloaded) - 80))

    file_rows.sort()
    print("\nLowest coverage files:")
    shown = 0
    for pct, rel, covered, ex, missing in file_rows:
        if ex < args.min_lines:
            continue
        print("  %6.2f%%  %4d/%-4d  miss=%-4d %s" % (pct, covered, ex, missing, rel))
        shown += 1
        if shown >= args.top:
            break

    # ---------------- JSON output ----------------
    if args.json_out:
        report = {
            "requests": requests,
            "total_executable": total_exec,
            "total_covered": total_cov,
            "total_percent": round(total_pct, 2),
            "files_total": len(all_php),
            "files_instrumented": loaded_files,
            "never_loaded": unloaded,
            "buckets": {
                b: {"executable": v[0], "covered": v[1], "files": v[2],
                    "percent": round(100.0 * v[1] / v[0], 2) if v[0] else 0.0}
                for b, v in per_bucket.items()
            },
            "files": [
                {"path": rel, "covered": covered, "executable": ex,
                 "percent": round(pct, 2), "uncovered_lines": sorted(ex_set - cv_set)}
                for pct, rel, covered, ex, missing in sorted(file_rows, key=lambda r: r[1])
                for ex_set, cv_set in [(executable[rel], executed[rel])]
            ],
        }
        with open(args.json_out, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=1)

    # ---------------- HTML output ----------------
    if args.html_out:
        rows_html = []
        for pct, rel, covered, ex, missing in sorted(file_rows, key=lambda r: (r[0], r[1])):
            color = "#2e7d32" if pct >= 90 else ("#ef6c00" if pct >= 70 else "#c62828")
            cls = "low" if pct < 70 else ("mid" if pct < 90 else "high")
            rows_html.append(
                '<tr class="%s"><td class="pct" style="color:%s">%.2f%%</td><td>%d/%d</td><td><code>%s</code></td></tr>'
                % (cls, color, pct, covered, ex, rel)
            )
        bucket_html = "".join(
            '<tr><td>%s</td><td>%.2f%%</td><td>%d/%d</td><td>%d</td></tr>'
            % (b, 100.0 * per_bucket[b][1] / per_bucket[b][0] if per_bucket[b][0] else 0.0,
               per_bucket[b][1], per_bucket[b][0], per_bucket[b][2])
            for b in sorted(per_bucket, key=lambda x: -per_bucket[x][0])
        )
        unloaded_html = "".join("<li><code>%s</code></li>" % x for x in unloaded)
        html = """<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>HUSTOJ PHP Coverage</title>
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;margin:24px;color:#222}
h1{margin:0 0 8px} .summary{font-size:28px;font-weight:700;margin:12px 0}
table{border-collapse:collapse;width:100%%;margin:12px 0 28px}
th,td{border-bottom:1px solid #e0e0e0;padding:6px 8px;text-align:left;font-size:13px}
th{background:#f5f5f5;position:sticky;top:0}
td.pct{font-weight:700;white-space:nowrap}
tr.low td{background:#fff5f5} tr.mid td{background:#fffaf0} tr.high td{background:#f6fff6}
code{font-family:Consolas,Menlo,monospace;font-size:12px}
.meta{color:#666;font-size:13px;line-height:1.7}
</style></head><body>
<h1>HUSTOJ PHP 代码覆盖率报告</h1>
<div class="summary">总行覆盖率：%.2f%%（%d / %d 行，覆盖 %d / %d 个 PHP 文件，%d 次请求）</div>
<div class="meta">口径：Xdebug 行覆盖率；分母为可执行行（忽略死代码 -2）；排除第三方库及非 Web 运行时文件。</div>
<h2>按目录</h2>
<table><thead><tr><th>目录</th><th>覆盖率</th><th>已覆盖/可执行</th><th>文件数</th></tr></thead><tbody>%s</tbody></table>
<h2>从未加载的 PHP 文件（%d）</h2>
<ul>%s</ul>
<h2>全部文件（按覆盖率升序）</h2>
<table><thead><tr><th>覆盖率</th><th>已覆盖/可执行</th><th>文件</th></tr></thead><tbody>%s</tbody></table>
</body></html>""" % (
            total_pct, total_cov, total_exec, loaded_files, len(all_php), requests,
            bucket_html, len(unloaded), unloaded_html, "".join(rows_html),
        )
        os.makedirs(os.path.dirname(os.path.abspath(args.html_out)), exist_ok=True)
        with open(args.html_out, "w", encoding="utf-8") as f:
            f.write(html)


if __name__ == "__main__":
    main()
