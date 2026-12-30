<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * REST surface under dehub-nl2/v1 (never collides with legacy dehub/v1).
 *
 * Seed/admin routes require ONE of:
 *  - a logged-in user with manage_options (Application Passwords work,
 *    since this is plain WP REST auth), or
 *  - HMAC signature: X-Dehub-Seed-Timestamp + X-Dehub-Seed-Signature =
 *    hash_hmac('sha256', timestamp . '.' . raw_body, DEHUB_NL2_SEED_SECRET)
 *    with the secret defined in wp-config.php, or
 *  - X-Dehub-Seed-Secret header matching the sha256 hash stored in the
 *    dehub_nl2_seed_secret_hash option (set it once via wp-admin/CLI).
 * No credential configured + no capability = 403. Fail closed.
 *
 * Public routes are token-based (confirm/unsubscribe/preferences) or the
 * rate-limited subscribe endpoint.
 */
class Dehub_NL2_Rest
{
    const NS = 'dehub-nl2/v1';

    public static function register_hooks()
    {
        add_action('rest_api_init', array(__CLASS__, 'register_routes'));
        add_filter('rest_pre_serve_request', array(__CLASS__, 'serve_html_pages'), 10, 3);
    }

    /**
     * WP REST JSON-encodes every response body by default, so returning an
     * HTML string from preferences/unsubscribe callbacks would reach the
     * browser as a quoted JSON string literal, not a page. Echo the HTML
     * raw for exactly those human-page routes (preferences, unsubscribe, hosted view) (headers, including
     * Content-Type, are already sent by core before this filter runs).
     * Every other route keeps normal JSON serving.
     */
    public static function serve_html_pages($served, $result, $request)
    {
        if ($served || !($result instanceof WP_REST_Response) || !is_string($result->get_data())) {
            return $served;
        }
        if (!in_array($request->get_route(), array('/' . self::NS . '/preferences', '/' . self::NS . '/unsubscribe', '/' . self::NS . '/view', '/dehub/v1/newsletter/unsubscribe'), true)) {
            return $served;
        }
        $headers = $result->get_headers();
        if (empty($headers['Content-Type']) || strpos($headers['Content-Type'], 'text/html') !== 0) {
            return $served;
        }
        echo $result->get_data();
        return true;
    }

    /** Human-page response: never cached, never indexed, no referrer leak
     *  of the token URL to outbound links. */
    private static function html_response($html, $status = 200, $allow_form = false)
    {
        if (!defined('DONOTCACHEPAGE')) {
            define('DONOTCACHEPAGE', true);
        }
        do_action('litespeed_control_set_nocache', 'dehub nl2 token page');
        $response = new WP_REST_Response($html, $status);
        $response->header('Content-Type', 'text/html; charset=UTF-8');
        $response->header('Cache-Control', 'private, no-store, max-age=0');
        $response->header('Pragma', 'no-cache');
        $response->header('X-Robots-Tag', 'noindex, nofollow, noarchive');
        $response->header('Referrer-Policy', 'no-referrer');
        $response->header('X-Content-Type-Options', 'nosniff');
        // Token pages need inline styles + https images only; no scripts,
        // no framing. Form pages may post back to self, hosted view may not.
        $response->header('Content-Security-Policy',
            "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; "
            . "base-uri 'none'; form-action " . ($allow_form ? "'self'" : "'none'")
            . "; frame-ancestors 'none'");
        return $response;
    }

    private static function html_error($message, $status = 400)
    {
        return self::html_message('That link did not work', $message, $status, true);
    }

    private static function html_message($heading, $message, $status = 200, $with_help = false)
    {
        $html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            . '<meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<meta name="robots" content="noindex,nofollow">'
            . '<title>DataEngineer Hub newsletter</title></head>'
            . '<body style="font-family:Georgia,serif;background:#FAF6EF;color:#221C15;padding:40px 20px;">'
            . '<div style="max-width:480px;margin:0 auto;">'
            .  '<h1 style="font-size:24px;">' . esc_html($heading) . '</h1>'
            . '<p style="line-height:1.6;">' . esc_html($message) . '</p>'
            . ($with_help
                ? '<p style="line-height:1.6;">Use the “Manage preferences” link in the footer of the '
                  . 'most recent email, or visit <a href="' . esc_url(Dehub_NL2_Settings::public_site() . '/newsletter/') . '">'
                  . 'dataengineerhub.blog/newsletter</a>.</p>'
                : '')
            . '</div></body></html>';
        return self::html_response($html, $status);
    }


    public static function register_routes()
    {
        $seed = array(__CLASS__, 'seed_permission');

        register_rest_route(self::NS, '/seed/candidates', array(
            array('methods' => 'POST', 'callback' => array(__CLASS__, 'seed_create_candidate'), 'permission_callback' => $seed),
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'seed_list_candidates'), 'permission_callback' => $seed),
        ));
        register_rest_route(self::NS, '/seed/candidates/(?P<id>\d+)', array(
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'seed_get_candidate'), 'permission_callback' => $seed),
            array('methods' => 'PATCH', 'callback' => array(__CLASS__, 'seed_update_candidate'), 'permission_callback' => $seed),
        ));
        register_rest_route(self::NS, '/seed/candidates/(?P<id>\d+)/approve', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'seed_approve'), 'permission_callback' => $seed,
        ));
        register_rest_route(self::NS, '/seed/candidates/(?P<id>\d+)/reject', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'seed_reject'), 'permission_callback' => $seed,
        ));
        register_rest_route(self::NS, '/seed/candidates/(?P<id>\d+)/segment-counts', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'seed_segment_counts'), 'permission_callback' => $seed,
        ));
        register_rest_route(self::NS, '/seed/status', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'seed_status'), 'permission_callback' => $seed,
        ));
        register_rest_route(self::NS, '/seed/welcome-vars', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'seed_welcome_vars'), 'permission_callback' => $seed,
        ));
        register_rest_route(self::NS, '/seed/suppress', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'seed_suppress'), 'permission_callback' => $seed,
        ));

        register_rest_route(self::NS, '/subscribe', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'subscribe'), 'permission_callback' => '__return_true',
        ));
        register_rest_route(self::NS, '/confirm', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'confirm'), 'permission_callback' => '__return_true',
        ));
        register_rest_route(self::NS, '/unsubscribe', array(
            array('methods' => 'POST', 'callback' => array(__CLASS__, 'unsubscribe'), 'permission_callback' => '__return_true'),
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'unsubscribe_page'), 'permission_callback' => '__return_true'),
        ));
        register_rest_route(self::NS, '/friday-digest', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'friday_digest'), 'permission_callback' => '__return_true',
        ));
        register_rest_route(self::NS, '/view', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'view_page'), 'permission_callback' => '__return_true',
        ));
        register_rest_route(self::NS, '/preferences', array(
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'preferences_page'), 'permission_callback' => '__return_true'),
            array('methods' => 'POST', 'callback' => array(__CLASS__, 'preferences_save'), 'permission_callback' => '__return_true'),
        ));
    }

    /** Legacy-path aliases (override=true, rest_api_init:999): old mail
     *  links and any cached frontend land on plugin handlers. Export and
     *  brevo-status legacy routes are removed by name in Portability and
     *  deliberately not aliased (404). */
    public static function register_legacy_aliases()
    {
        register_rest_route('wp/v2', '/newsletter/subscribe', array(
            'methods' => 'POST', 'callback' => array(__CLASS__, 'subscribe'),
            'permission_callback' => '__return_true',
        ), true);
        register_rest_route('dehub/v1', '/newsletter/confirm', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'confirm'),
            'permission_callback' => '__return_true',
        ), true);
        register_rest_route('dehub/v1', '/newsletter/unsubscribe', array(
            array('methods' => 'POST', 'callback' => array(__CLASS__, 'unsubscribe'), 'permission_callback' => '__return_true'),
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'unsubscribe_page'), 'permission_callback' => '__return_true'),
        ), true);
        register_rest_route('dehub/v1', '/newsletter/stats', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'legacy_stats'),
            'permission_callback' => '__return_true',
        ), true);
        // Export: manage_options only, legacy token auth dropped.
        register_rest_route('wp/v2', '/newsletter/subscribers', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'legacy_export'),
            'permission_callback' => function () { return current_user_can('manage_options'); },
        ), true);
        // Brevo-status: dead even if named removal misses.
        register_rest_route('wp/v2', '/newsletter/brevo-status', array(
            'methods' => 'GET', 'callback' => array(__CLASS__, 'legacy_gone'),
            'permission_callback' => '__return_true',
        ), true);
    }

    public static function legacy_gone($request)
    {
        return new WP_Error('rest_no_route', 'No route was found matching the URL and request method.', array('status' => 404));
    }

    public static function legacy_export($request)
    {
        global $wpdb;
        $table = Dehub_NL2_Schema::subscribers_table();
        $rows = $wpdb->get_results("SELECT email, status, frequency, source, subscribed_date, confirmed_date FROM {$table} ORDER BY id ASC", ARRAY_A);
        $response = rest_ensure_response(array(
            'success' => true, 'count' => count((array) $rows),
            'subscribers' => array_values((array) $rows),
        ));
        $response->header('Cache-Control', 'private, no-store, max-age=0');
        return $response;
    }

    /** Legacy stats shape: counts only, no addresses. */
    public static function legacy_stats($request)
    {
        global $wpdb;
        $table = Dehub_NL2_Schema::subscribers_table();
        $counts = array('active' => 0, 'pending' => 0, 'unsubscribed' => 0);
        $rows = $wpdb->get_results("SELECT status, COUNT(*) AS c FROM {$table} GROUP BY status");
        foreach ((array) $rows as $row) {
            if (isset($counts[$row->status])) { $counts[$row->status] = (int) $row->c; }
        }
        return rest_ensure_response(array(
            'subscribers' => $counts['active'],
            'active' => $counts['active'], 'pending' => $counts['pending'],
            'unsubscribed' => $counts['unsubscribed'],
            'total' => array_sum($counts),
        ));
    }

    /** Cloudflare-aware client IP (CF-Connecting-IP wins when valid). */
    private static function client_ip()
    {
        foreach (array('HTTP_CF_CONNECTING_IP', 'REMOTE_ADDR') as $key) {
            $ip = isset($_SERVER[$key]) ? sanitize_text_field(wp_unslash($_SERVER[$key])) : '';
            if ($ip !== '' && filter_var($ip, FILTER_VALIDATE_IP)) { return $ip; }
        }
        return '';
    }

    private static function subscribe_response($pending, $already, $sent, $message, $extra = array())
    {
        return rest_ensure_response(array_merge(array(
            'success' => true, 'pending' => (bool) $pending,
            'already' => (bool) $already,
            'confirmation_email_sent' => (bool) $sent,
            'message' => $message,
        ), $extra));
    }

    // ------------------------------------------------------------------
    // Auth
    // ------------------------------------------------------------------

    public static function seed_permission($request)
    {
        if (current_user_can('manage_options')) {
            return true;
        }
        // HMAC-signed seed requests (secret only in wp-config.php).
        if (defined('DEHUB_NL2_SEED_SECRET') && DEHUB_NL2_SEED_SECRET !== '') {
            $timestamp = (string) $request->get_header('x-dehub-seed-timestamp');
            $signature = (string) $request->get_header('x-dehub-seed-signature');
            if ($timestamp !== '' && $signature !== '' && abs(time() - (int) $timestamp) <= 300) {
                $expected = hash_hmac('sha256', $timestamp . '.' . $request->get_body(), DEHUB_NL2_SEED_SECRET);
                if (hash_equals($expected, $signature)) {
                    return true;
                }
            }
        }
        // Bearer secret against the stored hash (the secret itself is
        // never stored). Set the hash once: update_option(
        // 'dehub_nl2_seed_secret_hash', hash('sha256', $secret)).
        $stored_hash = (string) get_option('dehub_nl2_seed_secret_hash', '');
        $presented = (string) $request->get_header('x-dehub-seed-secret');
        if ($stored_hash !== '' && $presented !== '' && hash_equals($stored_hash, hash('sha256', $presented))) {
            return true;
        }
        return new WP_Error('dehub_nl2_forbidden', 'Seed authentication required', array('status' => 403));
    }

    // ------------------------------------------------------------------
    // Seed endpoints
    // ------------------------------------------------------------------

    private static function candidate_response($candidate)
    {
        if (is_wp_error($candidate)) {
            return $candidate;
        }
        $data = (array) $candidate;
        $data['payload'] = Dehub_NL2_Candidates::payload_of($candidate);
        $data['topics'] = Dehub_NL2_Policy::normalize_topics($candidate->topics);
        if (!empty($candidate->segment_counts)) {
            $data['segment_counts'] = json_decode($candidate->segment_counts, true);
        }
        return rest_ensure_response($data);
    }

    public static function seed_create_candidate($request)
    {
        $candidate = Dehub_NL2_Candidates::create(array(
            'type' => $request->get_param('type'),
            'item_key' => $request->get_param('item_key'),
            'post_id' => $request->get_param('post_id'),
            'title' => $request->get_param('title'),
            'subject' => $request->get_param('subject'),
            'preheader' => $request->get_param('preheader'),
            'topics' => $request->get_param('topics'),
            'payload' => $request->get_param('payload'),
            'source' => 'seed',
        ));
        return self::candidate_response($candidate);
    }

    public static function seed_list_candidates($request)
    {
        global $wpdb;
        $status = sanitize_key((string) $request->get_param('status'));
        $sql = 'SELECT id, type, status, item_key, title, subject, source, created_at, approved_at, scheduled_for, block_reason
                FROM ' . Dehub_NL2_Schema::candidates_table();
        if ($status !== '') {
            $rows = $wpdb->get_results($wpdb->prepare($sql . ' WHERE status = %s ORDER BY id DESC LIMIT 100', $status));
        } else {
            $rows = $wpdb->get_results($sql . ' ORDER BY id DESC LIMIT 100');
        }
        return rest_ensure_response(array('candidates' => $rows ?: array()));
    }

    public static function seed_get_candidate($request)
    {
        $candidate = Dehub_NL2_Candidates::get((int) $request['id']);
        if (!$candidate) {
            return new WP_Error('dehub_nl2_not_found', 'Candidate not found', array('status' => 404));
        }
        return self::candidate_response($candidate);
    }

    public static function seed_update_candidate($request)
    {
        $vars = $request->get_param('payload');
        $candidate = Dehub_NL2_Candidates::update_payload(
            (int) $request['id'],
            is_array($vars) ? $vars : array(),
            $request->get_param('subject'),
            $request->get_param('preheader')
        );
        return self::candidate_response($candidate);
    }

    public static function seed_approve($request)
    {
        $candidate = Dehub_NL2_Candidates::approve((int) $request['id'], get_current_user_id());
        return self::candidate_response($candidate);
    }

    public static function seed_reject($request)
    {
        $candidate = Dehub_NL2_Candidates::reject(
            (int) $request['id'],
            sanitize_text_field((string) $request->get_param('reason'))
        );
        return self::candidate_response($candidate);
    }

    public static function seed_segment_counts($request)
    {
        $candidate = Dehub_NL2_Candidates::get((int) $request['id']);
        if (!$candidate) {
            return new WP_Error('dehub_nl2_not_found', 'Candidate not found', array('status' => 404));
        }
        return rest_ensure_response(Dehub_NL2_Candidates::segment_counts($candidate));
    }

    public static function seed_status($request)
    {
        global $wpdb;
        $subs = Dehub_NL2_Schema::subscribers_table();
        $by_status = $wpdb->get_results("SELECT status, COUNT(*) AS n FROM {$subs} GROUP BY status");
        $by_frequency = $wpdb->get_results(
            "SELECT frequency, COUNT(*) AS n FROM {$subs} WHERE status = 'active' GROUP BY frequency"
        );
        return rest_ensure_response(array(
            'mode' => Dehub_NL2_Settings::is_live() ? 'live' : 'test',
            'send_blocker' => Dehub_NL2_Settings::send_blocker(),
            'sent_today' => Dehub_NL2_Dispatch::sent_today_count(),
            'daily_cap' => (int) Dehub_NL2_Settings::get('daily_cap'),
            'batch_size' => (int) Dehub_NL2_Settings::get('batch_size'),
            'quiet_hours_now' => Dehub_NL2_Settings::is_quiet_hours(),
            'subscribers_by_status' => $by_status ?: array(),
            'active_by_frequency' => $by_frequency ?: array(),
            'schema_version' => get_option('dehub_nl2_schema_version'),
        ));
    }

    /** Editorial variables for the G welcome (counts, links, sponsor/house-fill). */
    public static function seed_welcome_vars($request)
    {
        $vars = $request->get_param('payload');
        if (!is_array($vars)) {
            return new WP_Error('dehub_nl2_payload', 'payload object required', array('status' => 400));
        }
        $error = Dehub_NL2_Renderer::validate_payload_urls($vars);
        if ($error !== '') {
            return new WP_Error('dehub_nl2_payload', $error, array('status' => 400));
        }
        update_option('dehub_nl2_welcome_vars', $vars, false);
        return rest_ensure_response(array('saved' => true, 'keys' => array_keys($vars)));
    }

    public static function seed_suppress($request)
    {
        $ok = Dehub_NL2_Policy::suppress(
            sanitize_email((string) $request->get_param('email')),
            sanitize_key((string) $request->get_param('reason')) ?: 'manual',
            sanitize_text_field((string) $request->get_param('detail'))
        );
        return rest_ensure_response(array('suppressed' => (bool) $ok));
    }

    // ------------------------------------------------------------------
    // Public subscriber endpoints
    // ------------------------------------------------------------------

    private static function subscriber_by_token($token, $allow_test = false)
    {
        global $wpdb;
        $token = sanitize_text_field((string) $token);
        if ($token === '' || $token === 'preview-token') {
            return null;
        }
        if (strpos($token, 'test1.') === 0) {
            return $allow_test ? Dehub_NL2_Dispatch::test_subscriber_from_token($token) : null;
        }
        return $wpdb->get_row($wpdb->prepare(
            'SELECT * FROM ' . Dehub_NL2_Schema::subscribers_table() . ' WHERE token = %s',
            $token
        ));
    }

    public static function subscribe($request)
    {
        global $wpdb;
        // Honeypot: bots fill hidden fields, humans do not.
        if ((string) $request->get_param('company_url') !== '' || (string) $request->get_param('website') !== '') {
            return self::subscribe_response(true, false, true, 'Check your inbox to confirm your subscription');
        }
        $email = strtolower(sanitize_email((string) $request->get_param('email')));
        if (!is_email($email)) {
            return new WP_Error('dehub_nl2_email', 'A valid email address is required', array('status' => 400));
        }
        // Postal blank: honest pause, no pending row, no false promise.
        if (Dehub_NL2_Settings::postal_is_placeholder()) {
            return new WP_Error('dehub_nl2_paused',
                'Sign-ups are paused briefly while we finish setup. Please try again soon.',
                array('status' => 503));
        }
        $ip = self::client_ip();
        $ip_key = 'dehub_nl2_ip_' . md5($ip);
        $day_key = 'dehub_nl2_day_' . gmdate('Ymd');
        if ((int) get_transient($ip_key) >= 5 || (int) get_transient($day_key) >= 300) {
            return new WP_Error('dehub_nl2_rate', 'Too many sign-ups right now. Try again later.', array('status' => 429));
        }
        set_transient($ip_key, (int) get_transient($ip_key) + 1, HOUR_IN_SECONDS);
        set_transient($day_key, (int) get_transient($day_key) + 1, DAY_IN_SECONDS);

        $suppression = Dehub_NL2_Policy::suppression_reason($email);
        if ($suppression !== '' && $suppression !== 'unsubscribe') {
            // Complaint/hard-bounce/manual: never reactivate, never reveal why.
            return self::subscribe_response(true, false, true, 'Check your inbox to confirm your subscription');
        }
        // An 'unsubscribe' suppression may resubscribe, but only through
        // double opt-in: the suppression row is cleared in confirm(), not
        // here, so an unconfirmed request changes nothing about sending.

        $table = Dehub_NL2_Schema::subscribers_table();
        $row = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$table} WHERE email = %s", $email));
        if ($row && $row->status === 'active') {
            return self::subscribe_response(false, true, false, 'You are already subscribed');
        }
        $frequency = Dehub_NL2_Policy::normalize_frequency($request->get_param('frequency'));
        $topics = Dehub_NL2_Policy::normalize_topics($request->get_param('topics'));
        $token = ($row && $row->token) ? $row->token : bin2hex(random_bytes(24));
        $expires = Dehub_NL2_Settings::now_ist()
            ->modify('+' . (int) Dehub_NL2_Settings::get('confirm_expiry_hours') . ' hours');
        $data = array(
            'status' => 'pending',
            'token' => $token,
            'frequency' => $frequency,
            'topics' => wp_json_encode($topics),
            'first_name' => substr(sanitize_text_field((string) $request->get_param('first_name')), 0, 80) ?: null,
            'source' => substr(sanitize_key((string) $request->get_param('source')) ?: 'site', 0, 60),
            'confirm_expires' => Dehub_NL2_Settings::mysql_ist($expires),
            'updated_at' => Dehub_NL2_Settings::mysql_ist(),
        );
        if ($row) {
            $wpdb->update($table, $data, array('id' => (int) $row->id));
        } else {
            $data['email'] = $email;
            $data['subscribed_date'] = Dehub_NL2_Settings::mysql_ist();
            $wpdb->insert($table, $data);
        }
        $subscriber = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$table} WHERE email = %s", $email));

        $throttle = 'dehub_nl2_confirm_' . md5($email);
        $mail_sent = false;
        if (!get_transient($throttle)) {
            $result = Dehub_NL2_Dispatch::send_transactional('confirm', $subscriber);
            $mail_sent = ($result === true);
            if ($mail_sent) {
                set_transient($throttle, 1, 10 * MINUTE_IN_SECONDS);
            } elseif (is_wp_error($result)) {
                error_log('DEHUB NL2 confirm blocked: ' . $result->get_error_message());
            }
        }
        return self::subscribe_response(true, false, $mail_sent,
            $mail_sent || get_transient($throttle)
                ? 'Check your inbox to confirm your subscription'
                : 'We could not send the confirmation email just now. Please try again in a few minutes.');
    }

    public static function confirm($request)
    {
        global $wpdb;
        if (Dehub_NL2_Dispatch::test_subscriber_from_token($request->get_param('token'))) {
            $response = new WP_REST_Response(null, 302);
            $response->header('Location', Dehub_NL2_Settings::public_site() . '/newsletter/?confirm=test');
            return $response;
        }
        $subscriber = self::subscriber_by_token($request->get_param('token'));
        $target = Dehub_NL2_Settings::public_site() . '/newsletter/?confirm=invalid';
        if ($subscriber && $subscriber->status === 'pending'
            && Dehub_NL2_Settings::postal_is_placeholder()) {
            $response = new WP_REST_Response(null, 302);
            $response->header('Location', Dehub_NL2_Settings::public_site() . '/newsletter/?confirm=paused');
            return $response;
        }
        $reason = $subscriber ? Dehub_NL2_Policy::suppression_reason($subscriber->email) : '';
        if ($subscriber && $subscriber->status !== 'unsubscribed'
            && ($reason === '' || $reason === 'unsubscribe')) {
            $expired = $subscriber->status === 'pending'
                && (empty($subscriber->confirm_expires)
                    || strtotime($subscriber->confirm_expires) < strtotime(Dehub_NL2_Settings::mysql_ist()));
            if ($subscriber->status === 'pending' && $expired) {
                $target = Dehub_NL2_Settings::public_site() . '/newsletter/?confirm=expired';
            } else {
                $was_pending = $subscriber->status === 'pending';
                $wpdb->update(Dehub_NL2_Schema::subscribers_table(), array(
                    'status' => 'active',
                    'confirmed_date' => $subscriber->confirmed_date ?: Dehub_NL2_Settings::mysql_ist(),
                    'confirm_expires' => null,
                    'unsubscribed_at' => null,
                    'updated_at' => Dehub_NL2_Settings::mysql_ist(),
                ), array('id' => (int) $subscriber->id));
                // Double opt-in proven: an old 'unsubscribe' suppression is
                // lifted (complaint/bounce/manual never are).
                Dehub_NL2_Policy::unsuppress_unsubscribe_only($subscriber->email);
                $target = Dehub_NL2_Settings::public_site() . '/newsletter/?confirmed=1';
                if ($was_pending) {
                    $subscriber->status = 'active';
                    // Welcome vars: saved option over built-in defaults, so
                    // a first confirm never scan-blocks on missing vars.
                    $result = Dehub_NL2_Dispatch::send_transactional('welcome', $subscriber);
                    if (is_wp_error($result)) {
                        // Confirmation stands even if welcome copy is not
                        // ready; the scan error is the owner's to fix.
                        error_log('DEHUB NL2 welcome blocked: ' . $result->get_error_message());
                    }
                }
            }
        }
        $response = new WP_REST_Response(null, 302);
        $response->header('Location', $target);
        return $response;
    }

    /**
     * RFC 8058 one-click (POST from the mail client, body
     * List-Unsubscribe=One-Click, token in the query string) and the human
     * confirm-form POST (human=1) share this handler. Mail clients get
     * JSON; humans get a page. Idempotent: a repeat POST succeeds without
     * moving unsubscribed_at. Writes BOTH status=unsubscribed and an
     * address-level suppression row, so the opt-out survives row deletion
     * or re-import.
     */
    public static function unsubscribe($request)
    {
        global $wpdb;
        $human = (string) $request->get_param('human') === '1';
        $subscriber = self::subscriber_by_token($request->get_param('token'), true);
        if (!$subscriber) {
            return $human
                ? self::unsubscribe_html('Link not valid',
                    '<p>This unsubscribe link is not valid, or it has expired. '
                    . 'Nothing was changed. Use the unsubscribe link in a recent '
                    . 'email, or reply to one and we will remove you by hand.</p>', 400)
                : new WP_REST_Response(array('success' => false), 400);
        }
        if (!empty($subscriber->is_test)) {
            // Seed test token: prove the flow, write nothing, say so plainly.
            return $human
                ? self::unsubscribe_html('Test link — nothing changed',
                    '<p><strong>This was a seed test link.</strong> The flow works, '
                    . 'but no subscriber was unsubscribed and no suppression was '
                    . 'written. Real subscribers are untouched.</p>', 200)
                : rest_ensure_response(array('success' => true, 'test' => true, 'changed' => false));
        }
        $already = $subscriber->status === 'unsubscribed';
        if (!$already) {
            $wpdb->update(Dehub_NL2_Schema::subscribers_table(), array(
                'status' => 'unsubscribed',
                'unsubscribed_at' => Dehub_NL2_Settings::mysql_ist(),
                'updated_at' => Dehub_NL2_Settings::mysql_ist(),
            ), array('id' => (int) $subscriber->id));
        }
        // Heal/ensure the suppression row even on a repeat POST.
        Dehub_NL2_Policy::suppress($subscriber->email, 'unsubscribe', 'one-click/footer');
        if (!$human) {
            return rest_ensure_response(array('success' => true, 'already' => $already));
        }
        $resubscribe = esc_url(Dehub_NL2_Settings::public_site() . '/newsletter/');
        return self::unsubscribe_html(
            $already ? 'Already unsubscribed' : "You're unsubscribed",
            '<p>' . esc_html(self::mask_email($subscriber->email))
            . ' will not receive the DataEngineer Hub newsletter again. '
            . 'No survey, no guilt trip.</p>'
            . '<p>Changed your mind? <a href="' . $resubscribe . '">Resubscribe any time</a> '
            . '— you will get one confirmation email to prove it is you.</p>',
            200
        );
    }

    /**
     * Human click from the footer lands here first. GET NEVER mutates:
     * mail scanners and link prefetchers follow footer links, so the real
     * unsubscribe is the POST behind the button. Token state is shown
     * honestly (invalid / test / already out) instead of a blind form.
     */
    public static function unsubscribe_page($request)
    {
        $token = sanitize_text_field((string) $request->get_param('token'));
        $subscriber = self::subscriber_by_token($token, true);
        if (!$subscriber) {
            return self::unsubscribe_html('Link not valid',
                '<p>This unsubscribe link is not valid, or it has expired. '
                . 'Nothing was changed. Use the unsubscribe link in a recent '
                . 'email, or reply to one and we will remove you by hand.</p>', 400);
        }
        $resubscribe = esc_url(Dehub_NL2_Settings::public_site() . '/newsletter/');
        if (empty($subscriber->is_test) && $subscriber->status === 'unsubscribed') {
            return self::unsubscribe_html('Already unsubscribed',
                '<p>' . esc_html(self::mask_email($subscriber->email))
                . ' is already unsubscribed. You will not receive the newsletter.</p>'
                . '<p><a href="' . $resubscribe . '">Resubscribe any time</a> '
                . '— one confirmation email proves it is you.</p>', 200);
        }
        $action = esc_url(rest_url(self::NS . '/unsubscribe'));
        $prefs = esc_url(add_query_arg('token', $token, rest_url(self::NS . '/preferences')));
        $test_note = !empty($subscriber->is_test)
            ? '<p class="test"><strong>Seed test link.</strong> Confirming below '
              . 'proves the flow only — no subscriber is unsubscribed and '
              . 'nothing is written.</p>'
            : '';
        $who = !empty($subscriber->is_test)
            ? 'the seed test address'
            : esc_html(self::mask_email($subscriber->email));
        $body = $test_note
            . '<p>Stop the DataEngineer Hub newsletter for <strong>' . $who . '</strong>? '
            . 'One tap on the button and you are out. No survey.</p>'
            . '<form method="post" action="' . $action . '">'
            . '<input type="hidden" name="token" value="' . esc_attr($token) . '">'
            . '<input type="hidden" name="human" value="1">'
            . '<button type="submit">Unsubscribe me</button></form>'
            . '<p class="alt">Too many emails instead? '
            . '<a href="' . $prefs . '">Switch to Friday Weekly only</a> '
            . 'or change topics — no need to leave.</p>'
            . '<p class="alt"><a href="' . $resubscribe . '">Keep my subscription</a></p>';
        return self::unsubscribe_html('Unsubscribe?', $body, 200);
    }

    /** b***r@example.com — enough to recognise, not a full disclosure. */
    private static function mask_email($email)
    {
        $parts = explode('@', (string) $email, 2);
        if (count($parts) !== 2 || $parts[0] === '') {
            return 'your address';
        }
        $local = $parts[0];
        $masked = substr($local, 0, 1) . '***'
            . (strlen($local) > 1 ? substr($local, -1) : '');
        return $masked . '@' . $parts[1];
    }

    /** Cream card page shared by every unsubscribe state. No-store, noindex,
     *  no-referrer: the URL carries a token and must not leak or be cached. */
    private static function unsubscribe_html($title, $body_html, $status)
    {
        $html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            . '<meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<meta name="robots" content="noindex,nofollow">'
            . '<title>' . esc_html($title) . ' — DataEngineer Hub</title>'
            . '<style>'
            . 'body{margin:0;font-family:-apple-system,"Segoe UI",Roboto,sans-serif;'
            . 'background:#FAF6EF;color:#221C15;padding:32px 16px;}'
            . '.card{max-width:480px;margin:0 auto;background:#FFFDF8;'
            . 'border:1px solid #E7DCC8;border-radius:16px;padding:28px 24px;}'
            . '.brand{font-size:13px;letter-spacing:.08em;text-transform:uppercase;'
            . 'color:#6F6455;margin:0 0 12px;}'
            . 'h1{font-family:Georgia,serif;font-size:26px;line-height:1.2;margin:0 0 12px;}'
            . 'p{font-size:16px;line-height:1.55;margin:0 0 16px;}'
            . 'a{color:#221C15;font-weight:600;}'
            . 'button{display:block;width:100%;min-height:52px;background:#1B1A17;'
            . 'color:#FAF8F4;border:0;border-radius:12px;padding:14px 20px;'
            . 'font-size:16px;font-weight:600;cursor:pointer;}'
            . '.test{background:#FFF3D6;border:1px solid #E7C66B;border-radius:12px;'
            . 'padding:12px 14px;}'
            . '.alt{font-size:15px;color:#6F6455;margin-top:18px;}'
            . '</style></head><body><div class="card">'
            . '<p class="brand">DataEngineer Hub newsletter</p>'
            . '<h1>' . esc_html($title) . '</h1>'
            . $body_html
            . '</div></body></html>';
        return self::html_response($html, $status, true); // confirm form posts back here
    }

    /**
     * D email's "switch to Friday digest" link. Per the D spec this must
     * actually switch frequency in one click, not open a form. It only ever
     * reduces mail (to weekly_only), so a scanner prefetch cannot harm.
     * Honest redirect states: weekly_only only when a real active
     * subscriber was switched, test for seed links (no write), invalid
     * otherwise — never a fake success.
     */
    public static function friday_digest($request)
    {
        global $wpdb;
        $subscriber = self::subscriber_by_token($request->get_param('token'), true);
        $state = 'invalid';
        if ($subscriber && !empty($subscriber->is_test)) {
            $state = 'test';
        } elseif ($subscriber && $subscriber->status === 'active') {
            $wpdb->update(Dehub_NL2_Schema::subscribers_table(), array(
                'frequency' => 'weekly_only',
                'updated_at' => Dehub_NL2_Settings::mysql_ist(),
            ), array('id' => (int) $subscriber->id));
            $state = 'weekly_only';
        }
        $response = new WP_REST_Response(null, 302);
        $response->header('Location', Dehub_NL2_Settings::public_site() . '/newsletter/?frequency=' . $state);
        $response->header('Cache-Control', 'no-store');
        $response->header('Referrer-Policy', 'no-referrer');
        return $response;
    }

    /** One generic page for expired/tampered/unknown view links: no oracle,
     *  no token echo, no subscriber or candidate detail. */
    private static function view_gone()
    {
        $home = esc_url(Dehub_NL2_Settings::public_site() . '/newsletter/');
        return self::html_response(
            '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            . '<meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<meta name="robots" content="noindex,nofollow,noarchive">'
            . '<title>Browser copy unavailable — DataEngineer Hub</title></head>'
            . '<body style="font-family:Georgia,serif;background:#FAF6EF;color:#221C15;padding:40px 20px;">'
            . '<div style="max-width:520px;margin:0 auto;"><h1 style="font-size:24px;">This browser copy is unavailable</h1>'
            . '<p>The link has expired or is not valid. The email itself still works, '
            . 'and past Weekly issues live in the archive.</p>'
            . '<p><a href="' . $home . '">DataEngineer Hub newsletter</a></p>'
            . '</div></body></html>',
            410
        );
    }

    /**
     * GET /dehub-nl2/v1/view?token=... — sanitised hosted copy.
     * Seed: test1. token, type must match the token's template.
     * Subscriber/preview: view1. token scoped to type+candidate.
     * Rendering never mutates: no confirm, unsubscribe or preference change
     * can happen here, so mail-scanner prefetch is harmless.
     */
    public static function view_page($request)
    {
        global $wpdb;
        $token = sanitize_text_field((string) $request->get_param('token'));

        if (strpos($token, 'test1.') === 0) {
            $seed = Dehub_NL2_Dispatch::test_subscriber_from_token($token);
            $type = sanitize_key((string) $request->get_param('type'));
            if (!$seed || $type === '' || $type !== $seed->template) {
                return self::view_gone();
            }
            list($vars, $subject, $preheader) = Dehub_NL2_Dispatch::seed_sample($type);
            $rendered = Dehub_NL2_Renderer::render_hosted($type, $vars, $subject, $preheader, array(), true);
            return is_wp_error($rendered) ? self::view_gone() : self::html_response($rendered['html']);
        }

        $data = Dehub_NL2_Dispatch::view_token_data($token);
        if (!$data) {
            return self::view_gone();
        }
        $type = $data['type'];
        $candidate_id = (int) ($data['candidate_id'] ?? 0);
        $subscriber_id = (int) ($data['subscriber_id'] ?? 0);
        if ($subscriber_id > 0) {
            $exists = $wpdb->get_var($wpdb->prepare(
                'SELECT id FROM ' . Dehub_NL2_Schema::subscribers_table() . ' WHERE id = %d',
                $subscriber_id
            ));
            if (!$exists) {
                return self::view_gone();
            }
        }
        if ($candidate_id > 0) {
            $candidate = Dehub_NL2_Candidates::get($candidate_id);
            $allowed = !empty($data['preview'])
                ? array('draft', 'pending_approval', 'blocked', 'approved', 'queued', 'sending', 'sent')
                : array('approved', 'queued', 'sending', 'sent');
            if (!$candidate || $candidate->type !== $type
                || !in_array($candidate->status, $allowed, true)) {
                return self::view_gone();
            }
            $vars = Dehub_NL2_Candidates::payload_of($candidate);
            $also = isset($vars['_also_items']) && is_array($vars['_also_items']) ? $vars['_also_items'] : array();
            $rendered = Dehub_NL2_Renderer::render_hosted(
                $type, $vars, $candidate->subject, $candidate->preheader, $also, !empty($data['preview'])
            );
            return is_wp_error($rendered) ? self::view_gone() : self::html_response($rendered['html']);
        }
        // G confirm/welcome carry no candidate. Welcome re-renders from the
        // current welcome vars (counts may have moved since send — Phase 1
        // accepts this; the copy is sanitised either way).
        if ($type === 'confirm') {
            $vars = array();
        } elseif ($type === 'welcome') {
            $vars = Dehub_NL2_Dispatch::welcome_vars();
        } else {
            return self::view_gone(); // weekly/article always carry a candidate
        }
        list($subjects, $preheaders) = Dehub_NL2_Dispatch::transactional_copy();
        $rendered = Dehub_NL2_Renderer::render_hosted($type, $vars, $subjects[$type], $preheaders[$type]);
        return is_wp_error($rendered) ? self::view_gone() : self::html_response($rendered['html']);
    }

    public static function preferences_page($request)
    {
        $subscriber = self::subscriber_by_token($request->get_param('token'), true);
        if (!$subscriber) {
            return self::html_error('This preferences link is not valid or has expired.', 400);
        }
        return self::render_preferences($subscriber, '', '');
    }

    /**
     * Save frequency + topics. The form's hidden field is name="token"
     * (G-preferences.html); 'preferences_token' is accepted as a legacy
     * alias only. Validation is strict: an unknown/missing frequency or
     * topic is a 400 with the form re-rendered, never a silent downgrade
     * to weekly_only. The bearer token in the POST body is the credential
     * (a cross-site form cannot know it); a same-host Origin check, when
     * the browser sends one, is defence in depth.
     */
    public static function preferences_save($request)
    {
        global $wpdb;
        $token = $request->get_param('token');
        if ($token === null || $token === '') {
            $token = $request->get_param('preferences_token');
        }
        $subscriber = self::subscriber_by_token($token, true);
        if (!$subscriber) {
            return self::html_error('This preferences link is not valid or has expired.', 400);
        }
        $origin = (string) $request->get_header('origin');
        if ($origin !== '') {
            $origin_host = wp_parse_url($origin, PHP_URL_HOST);
            // The form is served from the REST host, which may differ from
            // the public site host; either is a legitimate same-site origin.
            $allowed_hosts = array_filter(array(
                wp_parse_url(rest_url(self::NS . '/preferences'), PHP_URL_HOST),
                wp_parse_url(Dehub_NL2_Settings::public_site(), PHP_URL_HOST),
            ));
            $origin_ok = false;
            foreach ($allowed_hosts as $allowed_host) {
                if ($origin_host && strcasecmp($origin_host, $allowed_host) === 0) {
                    $origin_ok = true;
                }
            }
            if (!$origin_ok) {
                return self::html_error('This form was submitted from another site, so nothing was saved.', 403);
            }
        }
        $rate_key = 'dehub_nl2_pref_' . md5((string) $subscriber->token);
        if ((int) get_transient($rate_key) >= 60) {
            return self::html_error('Too many preference saves in the last hour. Wait a bit and try again.', 429);
        }
        set_transient($rate_key, (int) get_transient($rate_key) + 1, HOUR_IN_SECONDS);

        $frequency = $request->get_param('frequency');
        $raw_topics = $request->get_param('topic');
        if ($raw_topics === null) {
            $raw_topics = $request->get_param('topics');
        }
        if ($raw_topics === null) {
            $raw_topics = array();
        } elseif (is_string($raw_topics)) {
            $raw_topics = array($raw_topics);
        }
        $topics_valid = is_array($raw_topics) && count($raw_topics) <= count(Dehub_NL2_Policy::TOPICS);
        if ($topics_valid) {
            foreach ($raw_topics as $topic) {
                if (!is_string($topic) || !in_array($topic, Dehub_NL2_Policy::TOPICS, true)) {
                    $topics_valid = false;
                    break;
                }
            }
        }
        if (!is_string($frequency) || !in_array($frequency, Dehub_NL2_Policy::FREQUENCIES, true) || !$topics_valid) {
            // Re-render with the stored values still checked; nothing saved.
            return self::render_preferences(
                $subscriber,
                'That choice was not recognised, so nothing was saved. Pick a frequency and topics below and save again.',
                'error',
                400
            );
        }
        $topics = Dehub_NL2_Policy::normalize_topics($raw_topics);

        if (!empty($subscriber->is_test)) {
            // Seed test link: reflect the choice so the owner can see the
            // page works, but write nothing and say so plainly.
            $subscriber->frequency = $frequency;
            $subscriber->topics = wp_json_encode($topics);
            return self::render_preferences(
                $subscriber,
                'TEST preview — nothing was saved. This seed test link is not tied to a subscriber, '
                . 'so your choices below are shown only to prove the page works. No subscriber row was '
                . 'created or changed. A real subscriber saving here would see “Saved” and the change '
                . 'would apply from the next send.',
                'test'
            );
        }
        if ($subscriber->status === 'unsubscribed' || !empty($subscriber->suppressed_at)) {
            return self::render_preferences(
                $subscriber,
                'You are currently unsubscribed, so preferences were not saved and saving here would not '
                . 'resubscribe you. To start receiving the letter again, resubscribe at '
                . 'dataengineerhub.blog/newsletter and then set your preferences.',
                'error',
                409
            );
        }
        $updated = $wpdb->update(Dehub_NL2_Schema::subscribers_table(), array(
            'frequency' => $frequency,
            'topics' => wp_json_encode($topics),
            'updated_at' => Dehub_NL2_Settings::mysql_ist(),
        ), array('id' => (int) $subscriber->id));
        if ($updated === false) {
            return self::render_preferences(
                $subscriber,
                'Something went wrong while saving, so your previous preferences still stand. Please try again in a minute.',
                'error',
                500
            );
        }
        // Verify the write landed before claiming success (0 affected rows
        // is fine when values were already identical within the same second).
        $row = $wpdb->get_row($wpdb->prepare(
            'SELECT frequency, topics FROM ' . Dehub_NL2_Schema::subscribers_table() . ' WHERE id = %d',
            (int) $subscriber->id
        ));
        if (!$row || $row->frequency !== $frequency
            || Dehub_NL2_Policy::normalize_topics($row->topics) !== $topics) {
            return self::render_preferences(
                $subscriber,
                'Saving could not be confirmed, so please check the choices below and save again.',
                'error',
                500
            );
        }
        $subscriber->frequency = $frequency;
        $subscriber->topics = wp_json_encode($topics);
        $message = 'Saved. Your preferences are updated and apply from the next send.';
        if ($subscriber->status === 'pending') {
            $message .= ' One step left: confirm your subscription from the confirmation email to start receiving it.';
        }
        return self::render_preferences($subscriber, $message, 'saved');
    }

    /**
     * $notice_kind: '' (none, except the standing TEST/status banners),
     * 'saved', 'test' or 'error'. The notice block is removed entirely
     * when there is nothing to say.
     */
    private static function render_preferences($subscriber, $notice, $notice_kind, $status = 200)
    {
        $file = DEHUB_NL2_DIR . 'templates/G-preferences.html';
        $html = @file_get_contents($file);
        if ($html === false) {
            return self::html_error('The preferences page is temporarily unavailable.', 500);
        }
        if ($notice === '' && !empty($subscriber->is_test)) {
            $notice = 'TEST preview. This seed test link is not tied to a subscriber: you can try the '
                . 'choices below, but saving will not create or change any subscriber.';
            $notice_kind = 'test';
        } elseif ($notice === '' && $subscriber->status === 'unsubscribed') {
            $notice = 'You are currently unsubscribed, so no newsletter email is being sent. '
                . 'Saving preferences here will not resubscribe you.';
            $notice_kind = 'error';
        } elseif ($notice === '' && $subscriber->status === 'pending') {
            $notice = 'Your subscription is not confirmed yet. You can set preferences now; '
                . 'they apply once you confirm from the confirmation email.';
            $notice_kind = 'test';
        }
        $frequency = Dehub_NL2_Policy::normalize_frequency($subscriber->frequency);
        $topics = Dehub_NL2_Policy::normalize_topics($subscriber->topics);
        $labels = array(
            'weekly_only' => 'Friday Weekly only',
            'every_article' => 'Every article',
            'both' => 'Friday Weekly + every article',
        );
        // Hosted context neutralises token links in base_vars; the real
        // preferences/unsubscribe links for THIS page are set explicitly
        // below. The template has no View-in-browser link (already here).
        $vars = array_merge(Dehub_NL2_Renderer::base_vars($subscriber, '', array(), array('hosted' => true)), array(
            'email' => $subscriber->email,
            'current_frequency_label' => $labels[$frequency],
            'preferences_token' => $subscriber->token,
            'preferences_form_action' => rest_url(self::NS . '/preferences'),
            'preferences_url' => add_query_arg('token', $subscriber->token, rest_url(self::NS . '/preferences')),
            'unsubscribe_url' => add_query_arg('token', $subscriber->token, rest_url(self::NS . '/unsubscribe')),
            'notice_message' => $notice,
            'notice_class' => $notice_kind === '' ? '' : ' notice-' . $notice_kind,
        ));
        foreach (Dehub_NL2_Policy::FREQUENCIES as $freq) {
            $vars['checked_' . $freq] = ($freq === $frequency) ? 'checked' : '';
        }
        foreach (Dehub_NL2_Policy::TOPICS as $topic) {
            $vars['checked_topic_' . $topic] = in_array($topic, $topics, true) ? 'checked' : '';
        }
        if ($notice === '') {
            $html = preg_replace('/<!--\s*NOTICE:START.*?NOTICE:END\s*-->/s', '', $html);
        }
        $html = preg_replace('/<!--.*?-->/s', '', $html);
        $html = preg_replace_callback(
            '/\{\{\s*([a-z0-9_]+)\s*\}\}/i',
            function ($m) use ($vars) {
                if (isset($vars[$m[1]])) {
                    return esc_attr((string) $vars[$m[1]]);
                }
                return '';
            },
            $html
        );
        if (preg_match('/\{\{[^}]*\}\}/', $html)) {
            error_log('DEHUB NL2 preferences template has an unresolved placeholder');
            return self::html_error('The preferences page is temporarily unavailable.', 500);
        }
        return self::html_response($html, $status, true); // preferences POST form
    }
}
