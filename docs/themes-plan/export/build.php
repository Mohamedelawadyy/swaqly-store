<?php

/**
 * Builds the themes, templates and licences implementation plan as one HTML page per language, styled like
 * the technical documentation (docs/technical/export/style.css):
 *
 *   php docs/themes-plan/export/build.php
 *
 * Then print each HTML file to PDF (docs/themes-plan/export/pdf/).
 * The version and its history are in the document itself (section 0).
 */

require __DIR__.'/../../../vendor/autoload.php';

use League\CommonMark\GithubFlavoredMarkdownConverter;

const RELEASE = '1.5';

const TEXT = [
    'ar' => [
        'dir' => 'rtl',
        'title' => 'خطة الثيمات والقوالب',
        'subtitle' => 'الخطة التنفيذية المتكاملة للخلفية والواجهات لدورة الثيمات والقوالب والتراخيص — معتمدة · الخلفية مكتملة',
        'version' => 'الإصدار',
        'stamp' => '21 نوفمبر 2026 · معتمدة · الخلفية مكتملة عند الالتزام 9095523',
    ],
    'en' => [
        'dir' => 'ltr',
        'title' => 'Themes and Templates Plan',
        'subtitle' => 'The complete backend and frontend implementation plan for themes, templates and licences — approved · backend complete',
        'version' => 'Version',
        'stamp' => '21 November 2026 · Approved · Backend complete at commit 9095523',
    ],
];

$converter = new GithubFlavoredMarkdownConverter(['html_input' => 'escape', 'allow_unsafe_links' => false]);
$css = file_get_contents(__DIR__.'/../../technical/export/style.css');

foreach (TEXT as $lang => $text) {
    $markdown = file_get_contents(__DIR__."/../{$lang}/plan.md");
    // The cover carries the title; drop the file's own first heading.
    $markdown = preg_replace('/\A# [^\n]*\n/', '', $markdown);
    $body = (string) $converter->convert($markdown);
    $body = preg_replace('#<table>(.*?)</table>#s', '<div class="scroll"><table>$1</table></div>', $body);

    $html = "<!doctype html>\n<html lang=\"{$lang}\" dir=\"{$text['dir']}\">\n<head>\n<meta charset=\"utf-8\">\n"
        .'<meta name="viewport" content="width=device-width, initial-scale=1">'."\n"
        .'<title>'.htmlspecialchars($text['title']).'</title>'."\n"
        .'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap">'."\n"
        ."<style>\n{$css}\n</style>\n</head>\n<body>\n"
        .'<div class="page" dir="'.$text['dir'].'" lang="'.$lang.'">'."\n"
        .'<header class="cover" id="top"><p class="brand">Souqly</p><h1>'.htmlspecialchars($text['title']).'</h1>'
        .'<p class="lead">'.htmlspecialchars($text['subtitle']).'</p>'
        .'<p class="stamp"><strong>'.htmlspecialchars($text['version'].' '.RELEASE).'</strong></p>'
        .'<p class="stamp">'.htmlspecialchars($text['stamp']).'</p></header>'."\n"
        .'<section class="chapter">'.$body."</section>\n</div>\n</body>\n</html>\n";

    file_put_contents(__DIR__."/souqly-themes-plan-{$lang}.html", $html);
    echo "wrote docs/themes-plan/export/souqly-themes-plan-{$lang}.html (".number_format(strlen($html))." bytes)\n";
}
