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
        register_rest_route(self::NS, '/preferences', array(
            array('methods' => 'GET', 'callback' => array(__CLASS__, 'preferences_page'), 'permission_callback' => '__return_true'),
            array('methods' => 'POST', 'callback' => array(__CLASS__, 'preferences_save'), 'permission_callback' => '__return_true'),
        ));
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
            return rest_ensure_response(array('success' => true, 'pending' => true));
        }
        $email = strtolower(sanitize_email((string) $request->get_param('email')));
        if (!is_email($email)) {
            return new WP_Error('dehub_nl2_email', 'A valid email address is required', array('status' => 400));
        }
        $ip = isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : '';
        $ip_key = 'dehub_nl2_ip_' . md5($ip);
        $day_key = 'dehub_nl2_day_' . gmdate('Ymd');
        if ((int) get_transient($ip_key) >= 5 || (int) get_transient($day_key) >= 300) {
            return new WP_Error('dehub_nl2_rate', 'Too many sign-ups right now. Try again later.', array('status' => 429));
        }
        set_transient($ip_key, (int) get_transient($ip_key) + 1, HOUR_IN_SECONDS);
        set_transient($day_key, (int) get_transient($day_key) + 1, DAY_IN_SECONDS);

        if (Dehub_NL2_Policy::is_suppressed($email)) {
            // Do not reactivate a suppressed address; do not reveal why.
            return rest_ensure_response(array('success' => true, 'pending' => true));
        }

        $table = Dehub_NL2_Schema::subscribers_table();
        $row = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$table} WHERE email = %s", $email));
        if ($row && $row->status === 'active') {
            return rest_ensure_response(array('success' => true, 'already' => true, 'pending' => false));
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
            set_transient($throttle, 1, 10 * MINUTE_IN_SECONDS);
            $result = Dehub_NL2_Dispatch::send_transactional('confirm', $subscriber);
            $mail_sent = ($result === true);
            if (is_wp_error($result)) {
                error_log('DEHUB NL2 confirm blocked: ' . $result->get_error_message());
            }
        }
        return rest_ensure_response(array(
            'success' => true,
            'pending' => true,
            'confirmation_email_sent' => $mail_sent,
            'message' => 'Check your inbox to confirm your subscription',
        ));
    }

    public static function confirm($request)
    {
        global $wpdb;
        if (Dehub_NL2_Dispatch::test_subscriber_from_token($request->get_param('token'))) {
            $response = new WP_REST_Response(null, 302);
            $response->header('Location', Dehub_NL2_Settings::public_site() . '/newsletter?confirm=test');
            return $response;
        }
        $subscriber = self::subscriber_by_token($request->get_param('token'));
        $target = Dehub_NL2_Settings::public_site() . '/newsletter?confirm=invalid';
        if ($subscriber && $subscriber->status !== 'unsubscribed') {
            $expired = !empty($subscriber->confirm_expires)
                && strtotime($subscriber->confirm_expires) < strtotime(Dehub_NL2_Settings::mysql_ist());
            if ($subscriber->status === 'pending' && $expired) {
                $target = Dehub_NL2_Settings::public_site() . '/newsletter?confirm=expired';
            } else {
                $was_pending = $subscriber->status === 'pending';
                $wpdb->update(Dehub_NL2_Schema::subscribers_table(), array(
                    'status' => 'active',
                    'confirmed_date' => $subscriber->confirmed_date ?: Dehub_NL2_Settings::mysql_ist(),
                    'confirm_expires' => null,
                    'updated_at' => Dehub_NL2_Settings::mysql_ist(),
                ), array('id' => (int) $subscriber->id));
                $target = Dehub_NL2_Settings::public_site() . '/newsletter?confirmed=1';
                if ($was_pending) {
                    $subscriber->status = 'active';
                    $vars = get_option('dehub_nl2_welcome_vars', array());
                    $result = Dehub_NL2_Dispatch::send_transactional(
                        'welcome',
                        $subscriber,
                        is_array($vars) ? $vars : array()
                    );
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

    /** RFC 8058 one-click (POST) — immediate, no survey. */
    public static function unsubscribe($request)
    {
        global $wpdb;
        $subscriber = self::subscriber_by_token($request->get_param('token'), true);
        if (!$subscriber) {
            return new WP_REST_Response(array('success' => false), 400);
        }
        if (!empty($subscriber->is_test)) {
            return rest_ensure_response(array('success' => true, 'test' => true));
        }
        $wpdb->update(Dehub_NL2_Schema::subscribers_table(), array(
            'status' => 'unsubscribed',
            'unsubscribed_at' => Dehub_NL2_Settings::mysql_ist(),
            'updated_at' => Dehub_NL2_Settings::mysql_ist(),
        ), array('id' => (int) $subscriber->id));
        return rest_ensure_response(array('success' => true));
    }

    /** Human click from the footer lands here first (GET must not mutate:
     *  mail scanners prefetch links). One button POSTs the real thing. */
    public static function unsubscribe_page($request)
    {
        $token = sanitize_text_field((string) $request->get_param('token'));
        $action = esc_url(rest_url(self::NS . '/unsubscribe'));
        $html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            . '<meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<title>Unsubscribe — DataEngineer Hub</title></head>'
            . '<body style="font-family:Georgia,serif;background:#FAF8F4;color:#1B1A17;padding:40px 20px;">'
            . '<div style="max-width:480px;margin:0 auto;">'
            . '<h1 style="font-size:24px;">Unsubscribe?</h1>'
            . '<p>One click and you are out. No survey, no guilt trip.</p>'
            . '<form method="post" action="' . $action . '">'
            . '<input type="hidden" name="token" value="' . esc_attr($token) . '">'
            . '<button type="submit" style="background:#1B1A17;color:#FAF8F4;border:0;padding:12px 20px;font-size:15px;cursor:pointer;">Unsubscribe me</button>'
            . '</form></div></body></html>';
        $response = new WP_REST_Response($html, 200);
        $response->header('Content-Type', 'text/html; charset=UTF-8');
        return $response;
    }

    /**
     * D email's "switch to Friday digest" link. Per the D spec this must
     * actually switch frequency in one click, not open a form. It only ever
     * reduces mail (to weekly_only), so a scanner prefetch cannot harm.
     */
    public static function friday_digest($request)
    {
        global $wpdb;
        $subscriber = self::subscriber_by_token($request->get_param('token'), true);
        if ($subscriber && empty($subscriber->is_test) && $subscriber->status === 'active') {
            $wpdb->update(Dehub_NL2_Schema::subscribers_table(), array(
                'frequency' => 'weekly_only',
                'updated_at' => Dehub_NL2_Settings::mysql_ist(),
            ), array('id' => (int) $subscriber->id));
        }
        $response = new WP_REST_Response(null, 302);
        $response->header('Location', Dehub_NL2_Settings::public_site() . '/newsletter?frequency=weekly_only');
        return $response;
    }

    public static function preferences_page($request)
    {
        $subscriber = self::subscriber_by_token($request->get_param('token'), true);
        if (!$subscriber) {
            return new WP_REST_Response('This preferences link is not valid.', 400);
        }
        return self::render_preferences($subscriber, false);
    }

    public static function preferences_save($request)
    {
        global $wpdb;
        $subscriber = self::subscriber_by_token($request->get_param('preferences_token'), true);
        if (!$subscriber) {
            return new WP_REST_Response('This preferences link is not valid.', 400);
        }
        $frequency = Dehub_NL2_Policy::normalize_frequency($request->get_param('frequency'));
        $topics = Dehub_NL2_Policy::normalize_topics($request->get_param('topic'));
        if (!empty($subscriber->is_test)) {
            $subscriber->frequency = $frequency;
            $subscriber->topics = wp_json_encode($topics);
            return self::render_preferences($subscriber, true);
        }
        $wpdb->update(Dehub_NL2_Schema::subscribers_table(), array(
            'frequency' => $frequency,
            'topics' => wp_json_encode($topics),
            'updated_at' => Dehub_NL2_Settings::mysql_ist(),
        ), array('id' => (int) $subscriber->id));
        $subscriber->frequency = $frequency;
        $subscriber->topics = wp_json_encode($topics);
        return self::render_preferences($subscriber, true);
    }

    private static function render_preferences($subscriber, $saved)
    {
        $file = DEHUB_NL2_DIR . 'templates/G-preferences.html';
        $html = @file_get_contents($file);
        if ($html === false) {
            return new WP_REST_Response('Preferences page unavailable.', 500);
        }
        $frequency = Dehub_NL2_Policy::normalize_frequency($subscriber->frequency);
        $topics = Dehub_NL2_Policy::normalize_topics($subscriber->topics);
        $labels = array(
            'weekly_only' => 'Friday Weekly only',
            'every_article' => 'Every article',
            'both' => 'Friday Weekly + every article',
        );
        $vars = array_merge(Dehub_NL2_Renderer::base_vars($subscriber), array(
            'email' => $subscriber->email,
            'current_frequency_label' => $labels[$frequency],
            'preferences_token' => $subscriber->token,
            'preferences_form_action' => rest_url(self::NS . '/preferences'),
            'saved_message' => $saved ? 'Saved. Your preferences are updated.' : '',
        ));
        foreach (Dehub_NL2_Policy::FREQUENCIES as $freq) {
            $vars['checked_' . $freq] = ($freq === $frequency) ? 'checked' : '';
        }
        foreach (Dehub_NL2_Policy::TOPICS as $topic) {
            $vars['checked_topic_' . $topic] = in_array($topic, $topics, true) ? 'checked' : '';
        }
        if (!$saved) {
            $html = preg_replace('/<!--\s*SAVED:START.*?SAVED:END\s*-->/s', '', $html);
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
        $response = new WP_REST_Response($html, 200);
        $response->header('Content-Type', 'text/html; charset=UTF-8');
        $response->header('Cache-Control', 'no-store');
        return $response;
    }
}
