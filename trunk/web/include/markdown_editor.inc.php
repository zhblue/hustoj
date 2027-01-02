<?php
// Markdown 编辑框资源（marked + KaTeX/MathJax + 预览脚本）输出助手
// 用法：echo oj_markdown_editor_assets('../');   // admin 目录下
//       echo oj_markdown_editor_assets('');      // web 根目录页面
if (!function_exists('oj_markdown_editor_assets')) {
    function oj_markdown_editor_assets($base = '') {
        $web_root = dirname(__DIR__);
        $base = rtrim((string)$base, '/');
        $prefix = $base === '' ? '' : $base . '/';
        $url = function ($rel) use ($prefix, $web_root) {
            $file = $web_root . '/' . ltrim($rel, '/');
            return htmlspecialchars($prefix . $rel . (is_file($file) ? '?v=' . filemtime($file) : ''));
        };

        $html = '';
        $html .= '<link rel="stylesheet" href="' . $url('include/markdown-editor.css') . '">' . "\n";

        $marked = '';
        foreach (array('template/syzoj/js/marked.umd.js', 'template/bs3/marked.min.js', 'template/syzoj/js/marked.min.js') as $c) {
            if (is_file($web_root . '/' . $c)) { $marked = $c; break; }
        }
        if ($marked !== '') {
            $html .= '<script src="' . $url($marked) . '"></script>' . "\n";
        }
        $html .= '<script src="' . $url('include/problem-solution.js') . '"></script>' . "\n";

        $skpre_g = isset($GLOBALS['skpre']) ? (string)$GLOBALS['skpre'] : '';
        $can_upload = false;
        if ($skpre_g !== '') {
            if (isset($_SESSION[$skpre_g . '_administrator']) || isset($_SESSION[$skpre_g . '_problem_editor'])) {
                $can_upload = true;
            }
        }
        if ($can_upload) {
            if (empty($_SESSION[$skpre_g . '_md_upload_key'])) {
                $_SESSION[$skpre_g . '_md_upload_key'] = bin2hex(random_bytes(16));
            }
            $upload_cfg = array(
                'url' => $prefix . 'solution_image_upload.php',
                'base' => $prefix,
                'key' => $_SESSION[$skpre_g . '_md_upload_key'],
            );
            $html .= '<script>window.OJ_MD_UPLOAD = ' . json_encode($upload_cfg, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . ';</script>' . "\n";
        }

        if (!isset($GLOBALS['OJ_MATHJAX']) || $GLOBALS['OJ_MATHJAX']) {
            $mathjax = '';
            foreach (array('template/syzoj/js/tex-chtml.js', 'template/bs3/tex-chtml.js') as $c) {
                if (is_file($web_root . '/' . $c)) { $mathjax = $c; break; }
            }
            if ($mathjax !== '') {
                $html .= '<script>window.OJ_MATHJAX = {typeset: false, extended: true};</script>' . "\n";
                if (is_file($web_root . '/include/mathjax-config.js')) {
                    $html .= '<script src="' . $url('include/mathjax-config.js') . '"></script>' . "\n";
                }
                $html .= '<script id="MathJax-script" async src="' . $url($mathjax) . '"></script>' . "\n";
            }
        }
        $html .= '<script src="' . $url('include/markdown-editor.js') . '"></script>' . "\n";
        return $html;
    }
}
