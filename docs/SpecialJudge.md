# Special Judge

### 说明

普通题目将用户输出与标准输出逐字节/逐 token 比较；某些题目答案不唯一或允许误差，需要自行判定。HUSTOJ 通过 `problem.spj` 字段区分多种评测方式：

| `problem.spj` | 名称 | 说明 |
|---|---|---|
| `0` | 普通判题 | 标准比较 |
| `1` | 传统 Special Judge | 编译好的可执行程序 `spj`（或 `tpj`、`upj`）对每个测试点做判定 |
| `2` | 文本裁判（RawTextJudge / RTJ） | 选择填空题，按 `data.in`/`data.out` 答案给分 |
| `3` | 交互题（Interactive） | 用户程序与 `interactor` 实时交互 |
| `4` | 通信题（Multi-pass / Communication） | 多轮调用用户程序与输出校验器（ICPC 题目包 / Kattis / DOMjudge 导入格式） |

在后台添加/编辑题目页面选择对应评测方式；导入 FPS 时根据 `<spj>`/`<tpj>`/`<interactor>` 标签自动设置。

---

## 1. 传统 Special Judge（spj=1）

### 特判程序的查找顺序

判题器在题目数据目录 `$OJ_DATA/<pid>/` 下按以下顺序查找可执行文件：

1. **`upj`**（UPC 风格，百分制评分）：参数 `infile outfile userfile`，返回值 0-100 作为得分；返回 100 视为 AC，否则为 WA，同时 `spj_mark = 返回值 / 100.0`（可配合部分分/通过率）。
2. **`tpj`**（testlib 风格）：参数为 `infile outfile userfile`（注意：相对 HUSTOJ 风格，第 2、3 个参数分别为 `outfile`、`userfile`）。
3. **`spj`**（HUSTOJ 风格）：参数依次为 **测试输入、参考输出、用户输出** 三个文件名。

特判程序以 `www-data`（Web 用户）身份运行，并有时间和资源限制。

### 返回值约定

| 退出码 | 结果 |
|---|---|
| `0` | Accepted |
| `1` | Wrong Answer |
| `2` | Presentation Error |
| `3` | Runtime Error（特判程序自身异常也会落到此） |
| 其它 | Wrong Answer；若为 `7` 且 `spj != 2`，会尝试从 `diff.out` 最后一行读取 `points <浮点>` 作为部分分（testlib 风格） |

### 使用步骤

1. 在后台题目编辑页面把评测方式设为“Special Judge”，或通过 FPS 导入时在 `<item>` 中放入 `<spj language="C++">` / `<spj language="C">`。
2. 编写 `spj.cc` 或 `spj.c`，放到 `/home/judge/data/<题号>/`，自行编译为可执行文件并设执行权限：

```bash
cd /home/judge/data/1000
sudo g++ -O2 -o spj spj.cc
sudo chmod +x spj
```

3. 数据目录中正常放置 `1.in`、`1.out` 等测试数据。
4. 本地可手动测试：

```bash
./spj 1.in 1.out 1.out && echo AC
./spj 1.in 1.out 1.in  && echo "exit=$?"
```

> 通过 FPS 导入 `<spj>` 源码时，导入脚本只会写出 `spj.c`/`spj.cc` 并提示你手工编译；若同目录已存在可执行的 `spj` 可直接判题。

### 例子一：A+B

```c
#include <stdio.h>

int main(int argc, char *args[]) {
    FILE *f_in   = fopen(args[1], "r");   // 测试输入
    FILE *f_out  = fopen(args[2], "r");   // 参考输出
    FILE *f_user = fopen(args[3], "r");   // 用户输出
    if (f_in == NULL || f_out == NULL || f_user == NULL) return 1;

    int a, b, c;
    while (fscanf(f_in, "%d %d", &a, &b) == 2) {
        if (fscanf(f_user, "%d", &c) != 1 || a + b != c) {
            fclose(f_in); fclose(f_out); fclose(f_user);
            return 1;   // WA
        }
    }
    fclose(f_in); fclose(f_out); fclose(f_user);
    return 0;           // AC
}
```

### 例子二：输出两个合数使其和等于 n（修正版示例）

`spj.cc`：

```cpp
#include <cstdio>

bool is_composite(int x) {
    if (x < 4) return false;
    for (int i = 2; i * i <= x; i++) {
        if (x % i == 0) return true;
    }
    return false;
}

int main(int argc, char *args[]) {
    FILE *f_in   = fopen(args[1], "r");
    FILE *f_out  = fopen(args[2], "r");
    FILE *f_user = fopen(args[3], "r");
    if (f_in == NULL || f_out == NULL || f_user == NULL) return 1;

    int ret = 0;
    int T, n, a, b;
    if (fscanf(f_in, "%d", &T) != 1) return 1;
    while (T--) {
        if (fscanf(f_in, "%d", &n) != 1) return 1;
        if (fscanf(f_user, "%d%d", &a, &b) != 2) return 1;
        if (a + b != n || !is_composite(a) || !is_composite(b)) ret = 1;
    }
    fclose(f_in); fclose(f_out); fclose(f_user);
    return ret;
}
```

### 例子三：浮点数误差

```c
#include <stdio.h>
#include <math.h>

const double eps = 1e-4;

int main(int argc, char *args[]) {
    FILE *f_in   = fopen(args[1], "r");
    FILE *f_out  = fopen(args[2], "r");
    FILE *f_user = fopen(args[3], "r");
    if (f_in == NULL || f_out == NULL || f_user == NULL) return 1;

    int T;
    double a, x;
    if (fscanf(f_in, "%d", &T) != 1) return 1;
    while (T--) {
        if (fscanf(f_out, "%lf", &a) != 1) return 1;
        if (fscanf(f_user, "%lf", &x) != 1) return 1;
        if (fabs(a - x) > eps) return 1;
    }
    fclose(f_in); fclose(f_out); fclose(f_user);
    return 0;
}
```

---

## 2. 文本裁判 / 选择填空题（spj=2）

适用于选择题、填空题等按空/题号给分的题目，使用判题器内置 `raw_text_judge()`，无需 `spj` 可执行文件。

- `data.in`：第一行为题目（空）数量，例如：
  ```
  3
  ```
- `data.out`：每行格式 `题号 [分数] 答案`，例如：
  ```
  1 [50] A
  2 [30] B
  3 [20] C
  ```
  答案不区分大小写；若标准答案为 `*` 则接受任意答案。
- 用户输出：每行 `题号 答案`，例如：
  ```
  1 A
  2 B
  3 C
  ```
- 按题号匹配给分并累计到 `pass_rate`；`OJ_RAW_TEXT_DIFF=1` 时会在 `reinfo` 中显示标准答案与用户答案的对比；`$OJ_HIDE_RIGHT_ANSWER=true` 可隐藏正确答案。
- FPS 导入时设置 `<spj language="Text">` 或 `<tpj language="Text">` 可识别为 `spj=2`。

---

## 3. 交互题（spj=3）

- 数据目录放置可执行程序 `interactor`（可从 FPS 的 `<interactor>` 或 ICPC/Kattis 题目包导入 `interactor.cc`，需自行编译；判题器会将其复制到工作目录并以 `www` 身份运行）。
- 判题器通过管道把用户程序的 stdin/stdout 与 `interactor` 连接，`interactor` 以类似 testlib 的方式判定并最终返回状态；返回值通过命名管道 `FIFO_INTER`（`p_interactor`）回传给判题器，映射规则同 `spj` 退出码（0=AC，1=WA……）。
- 交互题运行时不启用系统调用白名单限制（`spj==3` 时跳过 ptrace 检查）。
- 输入文件：每个测试点除 `*.in` 外通常还有 `*.out`（供 interactor 读取消息或期望答案，具体取决于交互库约定）。

导入参考：`admin/problem_import_kattis.php`、`problem_import_domjudge.php`、`problem_import_hydro.php` 可处理带交互器的题包。

---

## 4. 通信题 / 多轮交互（spj=4）

用于 ICPC problem package 格式的 multi-pass 通信题（如 Kattis、DOMjudge 题型）。判题器会多轮启动用户程序并通过 output validator 校验每轮输出，支持 `data/*.in` 与 `data/*.ans`（不需要同名 `.out`）。

可通过后台 **问题 → 导入** 的 `ICPC 题目包 / Kattis`、`DOMjudge 题目包` 导入；判题器常量 `SPJ_COMMUNICATION=4`，对应 `judge_client.cc` 中的 `multi_round` 流程。

---

## 5. 编译配置参考

- `spj`/`tpj`/`upj` 必须具有可执行权限，属主建议 `www-data:judge`（判题器运行前会尝试 `chown`/`chmod`）。
- 数据目录下的 `spj.c`/`spj.cc` 可以在导出题目时一并导出。
- 调试判题时可执行：

```bash
sudo /usr/bin/judge_client <solution_id> <run_id> /home/judge debug
```

更多资料可参考 `wiki/SPJ.md`、`wiki/RTJ.md`、`wiki/ChoiceAndFillinBlank.md`。
