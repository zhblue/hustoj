/**
 * submit-ace-tools.js
 * 提交页 ACE 编辑器辅助工具：字号调节、主题切换、代码缩进整理（Tabifier / C 风格）、
 * 缩进检查告警等。依赖全局变量 editor（ace.edit("source")）。
 */
function increaseFontSize(event) {
        event.preventDefault();
        var currentSize = parseInt(editor.getFontSize());
        editor.setFontSize(currentSize + 3);
    }

    function decreaseFontSize(event) {
        event.preventDefault();
        var currentSize = parseInt(editor.getFontSize());
        editor.setFontSize(currentSize - 3);
    }
   function toggleTheme(event) {
    event.preventDefault();
    
    if (editor.getTheme() === "ace/theme/xcode") {
        editor.setTheme("ace/theme/monokai");
    } else {
        editor.setTheme("ace/theme/xcode");
    }
}

	var level = 0;
var LOOP_SIZE = 100;
function finishTabifier(code) {
    code = code.replace(/\n\s*\n/g, '\n');  //blank lines
    code = code.replace(/^[\s\n]*/, ''); //leading space
    code = code.replace(/[\s\n]*$/, ''); //trailing space
    level = 0;
    var session = editor.getSession();
    session.setValue(code);
    return code;
}

function cleanCStyle(code) {
    var i = 0;
    code = code.replace(/\)\n[\s]*/g,')\n    '); //single line if while for
    function cleanAsync() {
        var iStart = i;
        for (; i < code.length && i < iStart + LOOP_SIZE; i++) {
            c = code.charAt(i);

            if (incomment) {
                if ('//' == incomment && '\n' == c) {
                    incomment = false;
                } else if ('/*' == incomment && '*/' == code.substr(i, 2)) {
                    incomment = false;
                    c = '*/\n';
                    i++;
                }
                if (!incomment) {
                    while (code.charAt(++i).match(/\s/)); ; i--;
                    c += tabs();
                }
                out += c;
            } else if (instring) {
                if (instring == c && // this string closes at the next matching quote
                // unless it was escaped, or the escape is escaped
          ('\\' != code.charAt(i - 1) || '\\' == code.charAt(i - 2))
        ) {
                    instring = false;
                }
                out += c;
            } else if (infor && '(' == c) {
                infor++;
                out += c;
            } else if (infor && ')' == c) {
                infor--;
                out += c;
            } else if ('else' == code.substr(i, 4)) {
                out = out.replace(/\s*$/, '') + ' e';
            } else if (code.substr(i).match(/^for\s*\(/)) {
                infor = 1;
                out += 'for (';
                while ('(' != code.charAt(++i)); ;
            } else if ('//' == code.substr(i, 2)) {
                incomment = '//';
                out += '//';
                i++;
            } else if ('/*' == code.substr(i, 2)) {
                incomment = '/*';
                out += '\n' + tabs() + '/*';
                i++;
            } else if ('"' == c || "'" == c) {
                if (instring && c == instring) {
                    instring = false;
                } else {
                    instring = c;
                }
                out += c;
            } else if ('{' == c) {
                level++;
                out = out.replace(/\s*$/, '') + ' {\n' + tabs();
                while (code.charAt(++i).match(/\s/)); ; i--;
            } else if ('}' == c) {
                out = out.replace(/\s*$/, '');
                level--;
                out += '\n' + tabs() + '}\n' + tabs();
                while (code.charAt(++i).match(/\s/)); ; i--;
            } else if (';' == c && !infor) {
                out += ';\n' + tabs();
                while (code.charAt(++i).match(/\s/)); ; i--;
            } else if ('\n' == c) {
                out += '\n' + tabs();
            } else {
                out += c;
            }
        }

        if (i < code.length) {
            setTimeout(cleanAsync, 0);
        } else {
            level = li;
            out = out.replace(/[\s\n]*$/, '');
            finishTabifier(out);
        }
    }

    code = code.replace(/^[\s\n]*/, ''); //leading space
    code = code.replace(/[\s\n]*$/, ''); //trailing space
    code = code.replace(/[\n\r]+/g, '\n'); //collapse newlines

    var out = tabs(), li = level, c = '';
    var infor = false, forcount = 0, instring = false, incomment = false;
    cleanAsync();
}
function tabs() {
    var s = '';
    for (var j = 0; j < level; j++) s += '\t';
    return s;
}
// Functions
function formatCode() {
  var session = editor.getSession();
  cleanCStyle(session.getValue());
}

// 使用配置判断，如果开启了缩进检测（window.OJ_ACE_INDENT === true），才绑定 change 事件
if (window.OJ_ACE_INDENT === true && typeof editor !== 'undefined') {
  editor.getSession().on('change', function () {
    // 建议增加一个防抖，避免高频输入时卡顿
    if (this.indentTimer) clearTimeout(this.indentTimer);
    this.indentTimer = setTimeout(checkAndMarkIndentationInstant, 300);
  });
}

// 下方是核心检测逻辑，只要上方没绑定事件，这个函数就不会运行，不占用浏览器性能
function checkAndMarkIndentationInstant() {
    let session = editor.getSession();
    
    // 1. 只检测 C/C++/Java 等使用大括号的语言
    let mode = session.getMode().$id || "";
    if (mode.indexOf("c_cpp") === -1 && mode.indexOf("java") === -1) {
        return; 
    }

    let lines = session.getDocument().getAllLines();
    let expectedIndentLevel = 0;      // 基础期望层级
    let expectExtraIndent = false;    // 处理无大括号的 if/for
    let formatWarnings = [];

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];
        let trimmed = line.trim();

        // --- 核心优化：利用 Ace Token 过滤注释 ---
        let tokens = session.getTokens(i);
        // 判断这一行是否主要是注释，或者是否处于多行注释中
        let isCommentLine = tokens.length > 0 && tokens.every(t => t.type.indexOf("comment") !== -1);
        let hasBlockComment = tokens.some(t => t.type.indexOf("comment.block") !== -1);

        // 如果是纯注释行，或者该行包含块注释（/* */），跳过缩进检查和括号计数
        if (isCommentLine || hasBlockComment || trimmed.length === 0 || trimmed.startsWith("#")) {
            // 如果这一行仅仅是单行注释 //，我们需要保留当前的 expectedIndentLevel 进入下一行
            // 但不更新大括号计数
            continue; 
        }

        // 2. 计算当前行【应该】有多少层缩进
        let currentLineExpected = expectedIndentLevel;
        if (expectExtraIndent) {
            currentLineExpected += 1;
        }

        // 如果当前行以 } 开头，退回一层对齐
        if (trimmed.startsWith("}")) {
            currentLineExpected = Math.max(0, expectedIndentLevel - 1);
        }

        // 3. 计算【实际】空格数 (1个 Tab = 4个空格)
        let leadingWhitespace = line.match(/^[\s\t]*/)[0];
        let actualSpaces = 0;
        for (let j = 0; j < leadingWhitespace.length; j++) {
            actualSpaces += (leadingWhitespace[j] === '\t') ? 4 : 1;
        }

        // 4. 判定并记录警告
        let expectedSpaces = currentLineExpected * 4;
        if (actualSpaces !== expectedSpaces) {
            formatWarnings.push({
                row: i,
                column: 0,
                text: `缩进不规范：此处期望 ${expectedSpaces} 个空格，目前有 ${actualSpaces} 个`,
                type: "warning" 
            });
        }

        // 5. 更新下一行的基础层级
        // 过滤掉字符串中的括号，只统计代码中的括号
        let openBraces = 0;
        let closeBraces = 0;
        tokens.forEach(t => {
            if (t.type.indexOf("comment") === -1 && t.type.indexOf("string") === -1) {
                openBraces += (t.value.match(/\{/g) || []).length;
                closeBraces += (t.value.match(/\}/g) || []).length;
            }
        });

        expectedIndentLevel += (openBraces - closeBraces);
        expectedIndentLevel = Math.max(0, expectedIndentLevel); 

        // 6. 探测无大括号的 if/for/while/else
        if (openBraces === 0 && closeBraces === 0) {
            if ((trimmed.startsWith("if") || trimmed.startsWith("for") || trimmed.startsWith("while")) && trimmed.endsWith(")")) {
                expectExtraIndent = true;
            } else if (trimmed === "else") {
                expectExtraIndent = true;
            } else {
                expectExtraIndent = false; 
            }
        } else {
            expectExtraIndent = false; 
        }
    }

    // 7. 渲染警告，保留系统错误
    let currentAnnotations = session.getAnnotations();
    let existingErrors = currentAnnotations.filter(a => a.type === "error");
    session.setAnnotations(existingErrors.concat(formatWarnings));
}
