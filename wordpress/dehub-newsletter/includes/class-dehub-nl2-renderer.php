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

    /**
     * Variables every render gets without the candidate supplying them.
     * Counts are deliberately NOT defaulted: they must be verified live for
     * each issue and supplied in the candidate payload, or the placeholder
     * scan blocks the send. Stale counts in email are a known failure here.
     */
    public static function base_vars($subscriber = null)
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
            $vars['unsubscribe_url'] = rest_url('dehub-nl2/v1/unsubscribe') . '?token=' . rawurlencode($token);
            $vars['preferences_url'] = rest_url('dehub-nl2/v1/preferences') . '?token=' . rawurlencode($token);
            $vars['friday_digest_url'] = rest_url('dehub-nl2/v1/friday-digest') . '?token=' . rawurlencode($token);
            $vars['confirm_url'] = rest_url('dehub-nl2/v1/confirm') . '?token=' . rawurlencode($token);
            $vars['email'] = (string) $subscriber->email;
        }
        return $vars;
    }

    /**
     * Render one email. $vars = candidate payload variables (content,
     * counts, sponsor, URLs). Per-subscriber vars win over payload vars so
     * a seed payload can never forge another subscriber's token links.
     * Returns array(html, text, subject, preheader) or WP_Error.
     */
    public static function render($type, array $vars, $subscriber = null, $subject = '', $preheader = '', array $also_items = array())
    {
        $template = self::load_template($type);
        if (is_wp_error($template)) {
            return $template;
        }
        // Site-constant links default to the newsletter archive page; a
        // payload may override with a real per-issue archive URL. Without
        // a default these would (correctly) trip the placeholder scan on
        // every send, including transactional confirm/welcome.
        foreach (array('view_in_browser_url', 'archive_url', 'forward_url') as $key) {
            if (empty($vars[$key])) {
                $vars[$key] = Dehub_NL2_Settings::public_site() . '/newsletter/';
            }
        }
        $merged = array_merge($vars, self::base_vars($subscriber));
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

    private static function substitute($body, array $vars, $is_html)
    {
        // Unsold sponsor: remove the marked block whole (G-welcome) when no
        // sponsor copy was supplied, BEFORE comment stripping removes the
        // markers. E/D have no markers — there the scan blocks until
        // sponsor or honest house-fill copy is supplied.
        $has_sponsor = !empty($vars['sponsor_headline']) || !empty($vars['sponsor_name']);
        if (!$has_sponsor) {
            $body = preg_replace('/<!--\s*SPONSOR:START.*?SPONSOR:END\s*-->/s', '', $body);
            $body = preg_replace('/\[SPONSOR:START.*?\n\[SPONSOR:END\]\n?/s', '', $body);
        }
        // Template header comments document the variables with literal
        // {{...}} examples; they are not content and must not trip the scan.
        if ($is_html) {
            $body = preg_replace('/<!--.*?-->/s', '', $body);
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
            if (preg_match('/\b(TBD|Lorem ipsum)\b|example\.(com|org|net)/i', (string) $body, $m)) {
                return 'Placeholder residue in ' . $part . ': ' . $m[0];
            }
        }
        if (preg_match('/href=(""|\'\')|href="\?"|utm_campaign=(&|"|$)/m', $html)) {
            return 'Empty href or empty utm_campaign in html';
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
            if (in_array($key, array('unsubscribe_url', 'preferences_url', 'confirm_url', 'friday_digest_url'), true)) {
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
        if (strpos($html, '</body>') !== false) {
            return str_replace('</body>', $block . '</body>', $html);
        }
        return $html . $block;
    }

    private static function inject_also_published_text($text, array $items)
    {
        $out = rtrim($text) . "\n\nAlso published:\n";
        foreach ($items as $item) {
            $out .= '- ' . $item['title'] . "\n  " . $item['url'] . "\n";
        }
        return $out;
    }
}
