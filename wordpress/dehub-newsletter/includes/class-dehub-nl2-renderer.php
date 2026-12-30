<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Renders E/D/G templates with {{variable}} substitution and enforces the
 * pre-send placeholder scan: ANY unresolved {{...}} in HTML, text, subject
 * or preheader blocks the send. There is no allowlist — unlike the old ESP
 * plan, this renderer resolves per-subscriber variables itself, so nothing
 * may legitimately survive.
 */
class Dehub_NL2_Renderer
{
    const MAX_HTML_BYTES = 81920; // 80 KB; Gmail clips around 102 KB

    private static function template_files($type)
    {
        $map = array(
            'weekly' => array('E-weekly.html', 'E-weekly.txt'),
            'article' => array('D-article.html', 'D-article.txt'),
            'welcome' => array('G-welcome.html', 'G-welcome.txt'),
            'confirm' => array('G-confirm.html', 'G-confirm.txt'),
        );
        return isset($map[$type]) ? $map[$type] : null;
    }

    public static function load_template($type)
    {
        $files = self::template_files($type);
        if (!$files) {
            return new WP_Error('dehub_nl2_template', 'Unknown email type: ' . $type);
        }
        $dir = DEHUB_NL2_DIR . 'templates/';
        $html = @file_get_contents($dir . $files[0]);
        $text = @file_get_contents($dir . $files[1]);
        if ($html === false || $text === false) {
            return new WP_Error('dehub_nl2_template', 'Template files missing for type: ' . $type);
        }
        return array('html' => $html, 'text' => $text);
    }

    /** Canonical form of a public content URL: SSG canonicals end in '/'
     *  (e.g. /articles/<slug>/); candidate payloads may omit it. */
    public static function canonical_url($url)
    {
        $parts = wp_parse_url((string) $url);
        if (!$parts || empty($parts['host'])) {
            return (string) $url;
        }
        $path = $parts['path'] ?? '/';
        if (substr($path, -1) !== '/' && !preg_match('/\.[a-z0-9]+$/i', $path)) {
            $path .= '/';
        }
        return ($parts['scheme'] ?? 'https') . '://' . $parts['host']
            . (isset($parts['port']) ? ':' . $parts['port'] : '') . $path;
    }

    /**
     * Variables every render gets without the candidate supplying them.
     * Counts are deliberately NOT defaulted: they must be verified live for
     * each issue and supplied in the candidate payload, or the placeholder
     * scan blocks the send. Stale counts in email are a known failure here.
     *
     * $type/$payload_vars/$view_context drive view_in_browser_url, which is ALWAYS
     * generated here, never payload-supplied and never a generic default:
     *  - hosted copy itself: neutral /newsletter/ (footer links de-tokenised)
     *  - D article (real send): the article's canonical URL, no token, no UTM
     *  - seed test: /view with the signed test1. token (template-bound, 7d)
     *  - admin preview: /view with a signed preview view1. token (7d)
     *  - real E/G subscriber: /view with a signed, scoped view1. token —
     *    NOT the permanent subscriber token, so a forwarded/history/logged
     *    view link grants no preferences/unsubscribe/confirm power.
     * No subscriber/context => left unresolved => placeholder scan blocks.
     */
    public static function base_vars($subscriber = null, $type = '', array $payload_vars = array(), array $view_context = array())
    {
        $vars = array(
            'postal_address' => Dehub_NL2_Settings::postal_for_footer(),
            'reply_address' => Dehub_NL2_Settings::reply_to(),
            'from_email' => (string) Dehub_NL2_Settings::get('from_email'),
            'confirm_expiry_label' => ((int) Dehub_NL2_Settings::get('confirm_expiry_hours')) . ' hours',
            'first_name' => 'there', // plain {{first_name}} in templates; renderer supplies this default when subscriber name empty
        );
        if ($subscriber) {
            if (!empty($subscriber->first_name)) {
                $vars['first_name'] = (string) $subscriber->first_name;
            }
            $token = (string) $subscriber->token;
            $vars['unsubscribe_url'] = add_query_arg('token', $token, rest_url('dehub-nl2/v1/unsubscribe'));
            $vars['preferences_url'] = add_query_arg('token', $token, rest_url('dehub-nl2/v1/preferences'));
            $vars['friday_digest_url'] = add_query_arg('token', $token, rest_url('dehub-nl2/v1/friday-digest'));
            $vars['confirm_url'] = add_query_arg('token', $token, rest_url('dehub-nl2/v1/confirm'));
            $vars['email'] = (string) $subscriber->email;
            $candidate_id = (int) ($view_context['candidate_id'] ?? 0);
            if (!empty($view_context['hosted'])) {
                // Sanitised browser copy: no first_name, no email, and every
                // token link (preferences/unsubscribe/confirm/friday/view)
                // replaced by the public newsletter page. A forwarded hosted
                // link must not become a preferences/unsubscribe link.
                $neutral = Dehub_NL2_Settings::public_site() . '/newsletter/';
                $vars['first_name'] = 'there';
                $vars['email'] = '';
                foreach (array('unsubscribe_url', 'preferences_url', 'friday_digest_url', 'confirm_url', 'view_in_browser_url') as $key) {
                    $vars[$key] = $neutral;
                }
            } elseif ($type === 'article' && empty($subscriber->is_test) && $token !== 'preview-token'
                && !empty($payload_vars['article_url'])) {
                $vars['view_in_browser_url'] = self::canonical_url($payload_vars['article_url']);
            } elseif (!empty($subscriber->is_test)) {
                $vars['view_in_browser_url'] = add_query_arg(
                    array('token' => $token, 'type' => $type),
                    rest_url('dehub-nl2/v1/view')
                );
            } elseif ($token === 'preview-token') {
                $vars['view_in_browser_url'] = add_query_arg('token',
                    Dehub_NL2_Dispatch::make_view_token($type, $candidate_id, 0, 7 * DAY_IN_SECONDS, true),
                    rest_url('dehub-nl2/v1/view'));
            } elseif ($type !== '') {
                $ttl = $type === 'confirm'
                    ? (int) Dehub_NL2_Settings::get('confirm_expiry_hours') * HOUR_IN_SECONDS
                    : ($type === 'welcome' ? 90 * DAY_IN_SECONDS : 180 * DAY_IN_SECONDS);
                $vars['view_in_browser_url'] = add_query_arg('token',
                    Dehub_NL2_Dispatch::make_view_token($type, $candidate_id, (int) $subscriber->id, $ttl, false),
                    rest_url('dehub-nl2/v1/view'));
            }
        }
        return $vars;
    }

    /**
     * Render one email. $vars = candidate payload variables (content,
     * counts, sponsor, URLs). Per-subscriber vars win over payload vars so
     * a seed payload can never forge another subscriber's token links.
     * Returns array(html, text, subject, preheader) or WP_Error.
     */
    public static function render($type, array $vars, $subscriber = null, $subject = '', $preheader = '', array $also_items = array(), array $view_context = array())
    {
        $template = self::load_template($type);
        if (is_wp_error($template)) {
            return $template;
        }
        // archive_url defaults to the public Weekly archive (SSG /weekly/);
        // a payload may override with a real per-issue archive URL.
        // view_in_browser_url deliberately has NO default: base_vars()
        // generates it per type/subscriber, and if it cannot, the
        // placeholder scan blocks the send instead of silently linking
        // every issue to the generic newsletter landing page.
        if (empty($vars['archive_url'])) {
            $vars['archive_url'] = Dehub_NL2_Settings::public_site() . '/weekly/';
        }
        if (empty($vars['forward_url'])) {
            $vars['forward_url'] = Dehub_NL2_Settings::public_site() . '/newsletter/';
        }
        if (empty($vars['article_why']) && !empty($vars['article_intro'])) { $vars['article_why'] = $vars['article_intro']; }
        if (empty($vars['topic']) && !empty($vars['topic_1'])) { $vars['topic'] = $vars['topic_1']; }
        $merged = array_merge($vars, self::base_vars($subscriber, $type, $vars, $view_context));
        if (isset($merged['preheader']) && $preheader === '') {
            $preheader = (string) $merged['preheader'];
        }
        $merged['preheader'] = $preheader;

        $html = self::substitute($template['html'], $merged, true);
        $text = self::substitute($template['text'], $merged, false);
        $subject = self::substitute((string) $subject, $merged, false);
        $preheader = self::substitute((string) $preheader, $merged, false);

        if ($also_items) {
            $html = self::inject_also_published_html($html, $also_items);
            $text = self::inject_also_published_text($text, $also_items);
        }

        if (!empty($view_context['hosted'])) {
            $html = self::hosted_wrap($html, $type, !empty($view_context['is_test']));
        }
        $scan = self::placeholder_scan($html, $text, $subject, $preheader);
        if ($scan !== '') {
            return new WP_Error('dehub_nl2_placeholder_scan', $scan);
        }
        return array(
            'html' => $html,
            'text' => $text,
            'subject' => $subject,
            'preheader' => $preheader,
        );
    }

    /**
     * Sanitised browser copy of an email: same template/payload, synthetic
     * subscriber, hosted=true so base_vars strips first_name/email and
     * de-tokenises every footer/action link. Never confirms, never
     * unsubscribes, never opens preferences — those stay in the email.
     */
    public static function render_hosted($type, array $vars, $subject = '', $preheader = '', array $also_items = array(), $is_test = false)
    {
        $synthetic = (object) array(
            'id' => 0, 'email' => '', 'first_name' => '', 'token' => 'hosted-view',
            'frequency' => 'weekly_only', 'topics' => '[]', 'status' => 'active',
            'suppressed_at' => null,
        );
        return self::render($type, $vars, $synthetic, $subject, $preheader, $also_items,
            array('hosted' => true, 'is_test' => $is_test));
    }

    private static function hosted_wrap($html, $type, $is_test)
    {
        $meta = '<meta name="robots" content="noindex,nofollow,noarchive">'
            . '<meta name="referrer" content="no-referrer">';
        if (strpos($html, '</head>') !== false) {
            $html = str_replace('</head>', $meta . '</head>', $html);
        }
        $note = $type === 'confirm'
            ? 'Browser copy — to confirm, use the button in your email. This page confirms nothing.'
            : 'Browser copy of your email. Preferences and unsubscribe links stay in the email itself.';
        if ($is_test) {
            $note = '[TEST] seed browser copy. ' . $note;
        }
        $banner = '<div style="max-width:600px;margin:0 auto;padding:14px 24px;'
            . 'font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;'
            . 'font-size:13px;line-height:1.5;color:#6F6455;text-align:center;">'
            . esc_html($note) . '</div>';
        return preg_replace('/(<body[^>]*>)/i', '$1' . $banner, $html, 1);
    }

    private static function substitute($body, array $vars, $is_html)
    {
        // Optional blocks (sponsor/tool/skill/practice/pull_quote): removed
        // whole when their trigger var is empty, BEFORE comment stripping.
        // Partial supply leaves unresolved vars inside -> scan blocks.
        $triggers = array(
            'sponsor' => 'sponsor_headline', 'tool' => 'tool_title',
            'skill' => 'skill_title', 'practice' => 'practice_question',
            'pull_quote' => 'cover_pull_quote',
        );
        foreach ($triggers as $block => $trigger) {
            if (empty($vars[$trigger])) {
                $body = preg_replace('/<!--\s*OPTIONAL:' . $block . ':START.*?OPTIONAL:' . $block . ':END\s*-->/s', '', $body);
                $body = preg_replace('/\[OPTIONAL:' . $block . ':START\].*?\[OPTIONAL:' . $block . ':END\]\n?/s', '', $body);
            }
        }
        // Legacy sponsor markers (pre-0.1.5 templates) still strip.
        if (empty($vars['sponsor_headline']) && empty($vars['sponsor_name'])) {
            $body = preg_replace('/<!--\s*SPONSOR:START.*?SPONSOR:END\s*-->/s', '', $body);
            $body = preg_replace('/\[SPONSOR:START.*?\n\[SPONSOR:END\]\n?/s', '', $body);
        }
        // Strip template comments but PRESERVE MSO conditionals (VML).
        if ($is_html) {
            $body = preg_replace('/<!--(?!\[if|<!\[endif).*?-->/s', '', $body);
            $body = str_replace(array('<!-- OPTIONAL:sponsor:START -->','<!-- OPTIONAL:sponsor:END -->','<!-- OPTIONAL:tool:START -->','<!-- OPTIONAL:tool:END -->','<!-- OPTIONAL:skill:START -->','<!-- OPTIONAL:skill:END -->','<!-- OPTIONAL:practice:START -->','<!-- OPTIONAL:practice:END -->','<!-- OPTIONAL:pull_quote:START -->','<!-- OPTIONAL:pull_quote:END -->'), '', $body);
        } else {
            $body = preg_replace('/^\[OPTIONAL:[a-z_]+:(START|END)\]\n?/m', '', $body);
        }
        $body = preg_replace_callback(
            '/\{\{\s*([a-z0-9_]+)\s*\}\}/i',
            function ($m) use ($vars, $is_html) {
                $key = $m[1];
                if (isset($vars[$key]) && (string) $vars[$key] !== '') {
                    $value = (string) $vars[$key];
                } else {
                    return $m[0]; // leave unresolved: the scan will block
                }
                // URLs and already-composed HTML fragments pass through;
                // plain values are escaped for the HTML part.
                if ($is_html && !preg_match('/_url$/', $key) && strpos($value, '<') === false) {
                    return esc_html($value);
                }
                return $value;
            },
            $body
        );
        return $body;
    }

    /**
     * '' when clean, else the blocking reason. Runs on the final rendered
     * pair, never on the template.
     */
    public static function placeholder_scan($html, $text, $subject = '', $preheader = '')
    {
        foreach (array('html' => $html, 'text' => $text, 'subject' => $subject, 'preheader' => $preheader) as $part => $body) {
            if (preg_match('/\{\{[^}]*\}\}|\{%/', (string) $body, $m)) {
                return 'Unresolved placeholder in ' . $part . ': ' . $m[0];
            }
            if (preg_match('/OPTIONAL:[a-z_]+:(START|END)|Sample sponsor:/', (string) $body, $m)) {
                return 'Optional-marker/sample residue in ' . $part . ': ' . $m[0];
            }
            if (preg_match('/\b(TBD|Lorem ipsum)\b|example\.(com|org|net)/i', (string) $body, $m)) {
                return 'Placeholder residue in ' . $part . ': ' . $m[0];
            }
        }
        if (preg_match('/href=(""|\'\')|href="\?"|utm_campaign=(&|"|$)/m', $html)) {
            return 'Empty href or empty utm_campaign in html';
        }
        // Double-'?' corrupts a token URL (friday-digest bug, Phase 1 G3):
        // a second '?' inside one URL token means the query was appended
        // to a URL that already had one.
        foreach (array('html' => $html, 'text' => $text) as $part => $body) {
            if (preg_match('/https?:\/\/[^\s"\'<>]*\?[^\s"\'<>]*\?/', (string) $body)) {
                return 'Double query string in ' . $part . ' URL';
            }
        }
        if (strlen($html) > self::MAX_HTML_BYTES) {
            return 'Rendered HTML is ' . strlen($html) . ' bytes, over the 80 KB budget';
        }
        if (trim($text) === '') {
            return 'Plain-text part is empty';
        }
        if (trim((string) $subject) === '') {
            return 'Subject is empty';
        }
        if (strlen((string) $preheader) > 90) {
            return 'Preheader exceeds 90 characters';
        }
        return '';
    }

    /**
     * Validate payload URLs before approval: content URLs must be absolute
     * https with NO query string (templates append ?utm_...). Token URLs
     * are generated per subscriber and never come from the payload.
     */
    public static function validate_payload_urls(array $vars)
    {
        foreach ($vars as $key => $value) {
            if (!preg_match('/_url$/', $key) || !is_string($value) || $value === '') {
                continue;
            }
            if (in_array($key, array('unsubscribe_url', 'preferences_url', 'confirm_url', 'friday_digest_url', 'view_in_browser_url'), true)) {
                return $key . ' must not be supplied in the payload; it is generated per subscriber';
            }
            $parts = wp_parse_url($value);
            if (!$parts || ($parts['scheme'] ?? '') !== 'https' || empty($parts['host'])) {
                return $key . ' must be an absolute https URL';
            }
            if (!empty($parts['query'])) {
                return $key . ' must be bare (no query string); the template appends UTM parameters';
            }
        }
        if (isset($vars['campaign']) && !preg_match('/^[a-z0-9-]+$/', (string) $vars['campaign'])) {
            return 'campaign must be lowercase letters, digits and hyphens only';
        }
        return '';
    }

    /** Coalesced article emails: lead article gets the full D treatment,
     *  the rest ride as a changelog list. Never a second email. */
    private static function inject_also_published_html($html, array $items)
    {
        $lis = '';
        foreach ($items as $item) {
            $lis .= '<li style="margin:0 0 8px;"><a href="' . esc_url($item['url']) . '">'
                . esc_html($item['title']) . '</a></li>';
        }
        $block = '<div style="max-width:600px;margin:0 auto;padding:0 24px 24px;'
            . 'font-family:Georgia,serif;color:#1B1A17;">'
            . '<h2 style="font-size:18px;margin:24px 0 10px;">Also published</h2>'
            . '<ul style="margin:0;padding-left:20px;">' . $lis . '</ul></div>';
        if (strpos($html, '<div class="footer">') !== false) {
            return str_replace('<div class="footer">', $block . '<div class="footer">', $html);
        }
        if (strpos($html, '</body>') !== false) {
            return str_replace('</body>', $block . '</body>', $html);
        }
        return $html . $block;
    }

    private static function inject_also_published_text($text, array $items)
    {
        $marker = "----------------------------------------------------------------\nDataEngineer Hub";
        $pos = strpos($text, $marker);
        $head = $pos === false ? rtrim($text) : rtrim(substr($text, 0, $pos));
        $tail = $pos === false ? '' : "\n\n" . substr($text, $pos);
        $out = $head . "\n\nAlso published:\n";
        foreach ($items as $item) {
            $out .= '- ' . $item['title'] . "\n  " . $item['url'] . "\n";
        }
        return $out . $tail;
    }
}
