<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * WP-Cron dispatch. Batch 40 per run, mailbox cap 250/IST day, quiet hours
 * IST, ledger claim before every send. Test mode (the default) sends one
 * preview per candidate to the admin address only and consumes nothing.
 */
class Dehub_NL2_Dispatch
{
    const CRON_HOOK = 'dehub_nl2_dispatch';
    const SCHEDULE = 'dehub_nl2_five_minutes';

    public static function register_hooks()
    {
        add_filter('cron_schedules', array(__CLASS__, 'cron_schedules'));
        add_action(self::CRON_HOOK, array(__CLASS__, 'run'));
        add_action('init', array(__CLASS__, 'schedule'));
    }

    public static function cron_schedules($schedules)
    {
        $schedules[self::SCHEDULE] = array(
            'interval' => 5 * MINUTE_IN_SECONDS,
            'display' => 'Every 5 minutes (DEHub newsletter)',
        );
        return $schedules;
    }

    public static function schedule()
    {
        if (!wp_next_scheduled(self::CRON_HOOK)) {
            wp_schedule_event(time() + MINUTE_IN_SECONDS, self::SCHEDULE, self::CRON_HOOK);
        }
    }

    public static function unschedule()
    {
        $timestamp = wp_next_scheduled(self::CRON_HOOK);
        while ($timestamp) {
            wp_unschedule_event($timestamp, self::CRON_HOOK);
            $timestamp = wp_next_scheduled(self::CRON_HOOK);
        }
    }

    public static function sent_today_count()
    {
        global $wpdb;
        $day_start = Dehub_NL2_Settings::now_ist()->setTime(0, 0, 0)->format('Y-m-d H:i:s');
        return (int) $wpdb->get_var($wpdb->prepare(
            'SELECT COUNT(*) FROM ' . Dehub_NL2_Schema::ledger_table() .
            " WHERE status = 'sent' AND type <> 'seed_test' AND sent_at >= %s",
            $day_start
        ));
    }

    public static function run()
    {
        self::purge_expired_pendings();
        self::maybe_assemble_friday();

        if (Dehub_NL2_Settings::send_blocker() !== '') {
            return; // postal/from not set: nothing leaves, queue waits
        }
        if (Dehub_NL2_Settings::is_quiet_hours()) {
            return;
        }
        if (!Dehub_NL2_Settings::is_live()) {
            self::run_test_previews();
            return;
        }
        self::run_live_batch();
    }

    /** Friday from 07:00 IST: assemble the Weekly candidate (gate still applies). */
    private static function maybe_assemble_friday()
    {
        $now = Dehub_NL2_Settings::now_ist();
        if ((int) $now->format('N') === 5 && (int) $now->format('G') >= 7) {
            Dehub_NL2_Candidates::assemble_friday($now);
        }
    }

    /**
     * Test mode: one preview per due queued candidate to admin_email,
     * subject prefixed [TEST]. Queue rows and ledger are untouched, so
     * flipping to live later sends the real thing exactly once.
     */
    /** Delete pending rows 7 days past confirm expiry; stamp NULL legacy first. */
    public static function purge_expired_pendings()
    {
        global $wpdb;
        $table = Dehub_NL2_Schema::subscribers_table();
        $now = Dehub_NL2_Settings::now_ist();
        $stamp = Dehub_NL2_Settings::mysql_ist($now->modify('+' . (int) Dehub_NL2_Settings::get('confirm_expiry_hours') . ' hours'));
        $wpdb->query($wpdb->prepare("UPDATE {$table} SET confirm_expires = %s WHERE status = 'pending' AND (confirm_expires IS NULL OR confirm_expires = '')", $stamp));
        $cutoff = Dehub_NL2_Settings::mysql_ist($now->modify('-7 days'));
        return (int) $wpdb->query($wpdb->prepare("DELETE FROM {$table} WHERE status = 'pending' AND confirm_expires IS NOT NULL AND confirm_expires < %s", $cutoff));
    }

    private static function run_test_previews()
    {
        global $wpdb;
        $due = $wpdb->get_results($wpdb->prepare(
            'SELECT * FROM ' . Dehub_NL2_Schema::candidates_table() . "
             WHERE status = 'queued' AND test_sent_at IS NULL
               AND (scheduled_for IS NULL OR scheduled_for <= %s)
             ORDER BY id ASC LIMIT 5",
            Dehub_NL2_Settings::mysql_ist()
        ));
        foreach ((array) $due as $candidate) {
            // Seed test1. token, not a dead preview-token: footer links and
            // List-Unsubscribe headers in the preview work and write nothing.
            $admin = (object) array(
                'id' => 0,
                'email' => get_option('admin_email'),
                'first_name' => '',
                'token' => self::make_test_token((string) get_option('admin_email'), $candidate->type),
                'frequency' => 'both',
                'topics' => '[]',
                'status' => 'active',
                'suppressed_at' => null,
                'is_test' => true,
            );
            $payload = Dehub_NL2_Candidates::payload_of($candidate);
            $also = isset($payload['_also_items']) && is_array($payload['_also_items']) ? $payload['_also_items'] : array();
            $rendered = Dehub_NL2_Renderer::render($candidate->type, $payload, $admin, $candidate->subject, $candidate->preheader, $also, array('candidate_id' => (int) $candidate->id));
            if (is_wp_error($rendered)) {
                continue;
            }
            if (self::mail($admin->email, '[TEST] ' . $rendered['subject'], $rendered['html'], $rendered['text'], $admin->token)) {
                $wpdb->update(
                    Dehub_NL2_Schema::candidates_table(),
                    array('test_sent_at' => Dehub_NL2_Settings::mysql_ist()),
                    array('id' => (int) $candidate->id)
                );
            }
        }
    }

    private static function run_live_batch()
    {
        global $wpdb;
        $cap = (int) Dehub_NL2_Settings::get('daily_cap');
        $remaining = $cap - self::sent_today_count();
        if ($remaining <= 0) {
            return; // mailbox cap reached; tomorrow's runs continue the queue
        }
        $batch = min((int) Dehub_NL2_Settings::get('batch_size'), $remaining);
        $queue = Dehub_NL2_Schema::queue_table();
        $cand = Dehub_NL2_Schema::candidates_table();
        $subs = Dehub_NL2_Schema::subscribers_table();
        $rows = $wpdb->get_results($wpdb->prepare(
            "SELECT q.id AS queue_id, q.candidate_id, q.subscriber_id, q.attempts,
                    c.type, c.status AS candidate_status, c.item_key, c.subject,
                    c.preheader, c.topics, c.payload, c.title,
                    s.email, s.frequency, s.topics AS sub_topics, s.status AS sub_status,
                    s.suppressed_at, s.token, s.first_name
             FROM {$queue} q
             INNER JOIN {$cand} c ON c.id = q.candidate_id
             INNER JOIN {$subs} s ON s.id = q.subscriber_id
             WHERE q.status = 'pending'
               AND c.status IN ('queued','sending')
               AND (q.scheduled_for IS NULL OR q.scheduled_for <= %s)
             ORDER BY q.id ASC LIMIT %d",
            Dehub_NL2_Settings::mysql_ist(),
            $batch
        ));

        $touched_candidates = array();
        foreach ((array) $rows as $row) {
            $touched_candidates[(int) $row->candidate_id] = true;
            self::dispatch_row($row);
        }
        foreach (array_keys($touched_candidates) as $candidate_id) {
            self::maybe_complete_candidate($candidate_id);
        }
    }

    private static function dispatch_row($row)
    {
        global $wpdb;
        $queue = Dehub_NL2_Schema::queue_table();
        $candidate = (object) array(
            'id' => (int) $row->candidate_id,
            'type' => $row->type,
            'item_key' => $row->item_key,
            'topics' => $row->topics,
            'subject' => $row->subject,
            'preheader' => $row->preheader,
            'payload' => $row->payload,
            'title' => $row->title,
            'status' => $row->candidate_status,
        );
        $subscriber = (object) array(
            'id' => (int) $row->subscriber_id,
            'email' => $row->email,
            'frequency' => $row->frequency,
            'topics' => $row->sub_topics,
            'status' => $row->sub_status,
            'suppressed_at' => $row->suppressed_at,
            'token' => $row->token,
            'first_name' => $row->first_name,
        );

        // Dispatch-time re-filter, fail-closed. This is where a subscriber
        // who switched to weekly_only after queue-build is protected.
        $reason = Dehub_NL2_Policy::eligibility($subscriber, $candidate, true);
        if ($reason !== '') {
            // Cap holds are temporary: retry tomorrow. Everything else is final.
            if ($reason === 'cap_day' || $reason === 'cap_week') {
                $retry = Dehub_NL2_Settings::next_allowed_time(
                    Dehub_NL2_Settings::now_ist()->modify('+1 day')->setTime(8, 0, 0)
                );
                $wpdb->update($queue, array(
                    'scheduled_for' => Dehub_NL2_Settings::mysql_ist($retry),
                    'last_error' => $reason,
                ), array('id' => (int) $row->queue_id));
            } else {
                $wpdb->update($queue, array(
                    'status' => 'skipped',
                    'last_error' => $reason,
                ), array('id' => (int) $row->queue_id));
            }
            return;
        }

        // Ledger claim: the unique key is the dedupe guarantee.
        if (!self::ledger_claim($subscriber->id, $candidate->item_key, $candidate->type, $candidate->id)) {
            $wpdb->update($queue, array(
                'status' => 'skipped',
                'last_error' => 'ledger_duplicate',
            ), array('id' => (int) $row->queue_id));
            return;
        }

        $payload = Dehub_NL2_Candidates::payload_of($candidate);
        $also = isset($payload['_also_items']) && is_array($payload['_also_items']) ? $payload['_also_items'] : array();
        $rendered = Dehub_NL2_Renderer::render($candidate->type, $payload, $subscriber, $candidate->subject, $candidate->preheader, $also, array('candidate_id' => (int) $candidate->id));
        if (is_wp_error($rendered)) {
            self::ledger_release($subscriber->id, $candidate->item_key, $candidate->type);
            $wpdb->update($queue, array(
                'status' => 'failed',
                'last_error' => substr($rendered->get_error_message(), 0, 255),
            ), array('id' => (int) $row->queue_id));
            $fresh = Dehub_NL2_Candidates::get($candidate->id);
            if ($fresh && in_array($fresh->status, array('queued', 'sending'), true)) {
                // queued/sending -> blocked is allowed for queued; sending
                // candidates go through the same map.
                Dehub_NL2_Candidates::transition($fresh, 'blocked', array(
                    'block_reason' => substr($rendered->get_error_message(), 0, 255),
                ));
            }
            return;
        }

        $sent = self::mail($subscriber->email, $rendered['subject'], $rendered['html'], $rendered['text'], $subscriber->token);
        if ($sent) {
            self::ledger_mark_sent($subscriber->id, $candidate->item_key, $candidate->type);
            // Coalesced items get their own ledger rows so they can never
            // be re-sent individually later.
            foreach ($also as $item) {
                if (!empty($item['item_key'])) {
                    self::ledger_claim($subscriber->id, $item['item_key'], 'article', $candidate->id);
                    self::ledger_mark_sent($subscriber->id, $item['item_key'], 'article');
                }
            }
            $wpdb->update($queue, array(
                'status' => 'sent',
                'sent_at' => Dehub_NL2_Settings::mysql_ist(),
                'attempts' => (int) $row->attempts + 1,
            ), array('id' => (int) $row->queue_id));
        } else {
            self::ledger_release($subscriber->id, $candidate->item_key, $candidate->type);
            $attempts = (int) $row->attempts + 1;
            if ($attempts >= 3) {
                $wpdb->update($queue, array(
                    'status' => 'failed',
                    'attempts' => $attempts,
                    'last_error' => 'wp_mail_failed',
                ), array('id' => (int) $row->queue_id));
            } else {
                $wpdb->update($queue, array(
                    'attempts' => $attempts,
                    'scheduled_for' => Dehub_NL2_Settings::mysql_ist(
                        Dehub_NL2_Settings::next_allowed_time(Dehub_NL2_Settings::now_ist()->modify('+15 minutes'))
                    ),
                    'last_error' => 'wp_mail_failed',
                ), array('id' => (int) $row->queue_id));
            }
        }
    }

    private static function maybe_complete_candidate($candidate_id)
    {
        global $wpdb;
        $pending = (int) $wpdb->get_var($wpdb->prepare(
            'SELECT COUNT(*) FROM ' . Dehub_NL2_Schema::queue_table() .
            " WHERE candidate_id = %d AND status = 'pending'",
            (int) $candidate_id
        ));
        $candidate = Dehub_NL2_Candidates::get($candidate_id);
        if (!$candidate || $pending > 0) {
            return;
        }
        if ($candidate->status === 'queued') {
            $candidate = Dehub_NL2_Candidates::transition($candidate, 'sending');
            if (is_wp_error($candidate)) {
                return;
            }
        }
        if ($candidate->status === 'sending') {
            Dehub_NL2_Candidates::transition($candidate, 'sent', array(
                'sent_at' => Dehub_NL2_Settings::mysql_ist(),
            ));
        }
    }

    // ------------------------------------------------------------------
    // Ledger
    // ------------------------------------------------------------------

    /**
     * Claim (subscriber, item, type). True only for the first claimer.
     * A previous 'failed' claim may be reclaimed; a 'sent' or fresh
     * 'claimed' row refuses. Stale claims (>1h, crashed run) may reclaim.
     */
    public static function ledger_claim($subscriber_id, $item_key, $type, $candidate_id = null)
    {
        global $wpdb;
        $ledger = Dehub_NL2_Schema::ledger_table();
        $wpdb->query($wpdb->prepare(
            "INSERT IGNORE INTO {$ledger} (subscriber_id, item_key, type, candidate_id, status, created_at)
             VALUES (%d, %s, %s, %d, 'claimed', %s)",
            (int) $subscriber_id,
            $item_key,
            $type,
            $candidate_id ? (int) $candidate_id : null,
            Dehub_NL2_Settings::mysql_ist()
        ));
        if ((int) $wpdb->rows_affected === 1) {
            return true;
        }
        $existing = $wpdb->get_row($wpdb->prepare(
            "SELECT id, status, created_at FROM {$ledger}
             WHERE subscriber_id = %d AND item_key = %s AND type = %s",
            (int) $subscriber_id,
            $item_key,
            $type
        ));
        if (!$existing || $existing->status === 'sent') {
            return false;
        }
        $stale = strtotime($existing->created_at) < time() - HOUR_IN_SECONDS;
        if ($existing->status === 'failed' || $stale) {
            $wpdb->update($ledger, array(
                'status' => 'claimed',
                'created_at' => Dehub_NL2_Settings::mysql_ist(),
            ), array('id' => (int) $existing->id));
            return true;
        }
        return false;
    }

    public static function ledger_mark_sent($subscriber_id, $item_key, $type)
    {
        global $wpdb;
        $wpdb->update(Dehub_NL2_Schema::ledger_table(), array(
            'status' => 'sent',
            'sent_at' => Dehub_NL2_Settings::mysql_ist(),
        ), array(
            'subscriber_id' => (int) $subscriber_id,
            'item_key' => $item_key,
            'type' => $type,
        ));
    }

    public static function ledger_release($subscriber_id, $item_key, $type)
    {
        global $wpdb;
        $wpdb->update(Dehub_NL2_Schema::ledger_table(), array(
            'status' => 'failed',
        ), array(
            'subscriber_id' => (int) $subscriber_id,
            'item_key' => $item_key,
            'type' => $type,
            'status' => 'claimed',
        ));
    }

    // ------------------------------------------------------------------
    // Transactional G mail + the one mail() path
    // ------------------------------------------------------------------

    /** Subject/preheader per G type; shared with the hosted /view copy. */
    public static function transactional_copy()
    {
        return array(
            array(
                'confirm' => 'Confirm your subscription — one click',
                'welcome' => "You're in — here's what happens next",
            ),
            array(
                'confirm' => 'One click to confirm. Ignore this if it was not you.',
                'welcome' => 'Friday Weekly by default. Set your topics in a minute.',
            ),
        );
    }

    /**
     * G welcome variables: saved editorial vars over built-in defaults, so
     * a first real confirm can never scan-block (and silently send no
     * welcome) just because nobody saved dehub_nl2_welcome_vars yet.
     * Counts are the 29 Dec 2026 verified defaults; the seed welcome-vars
     * endpoint overrides any of them when they move.
     */
    public static function welcome_vars()
    {
        $site = Dehub_NL2_Settings::public_site();
        $defaults = array(
            'count_guides' => '316', 'count_practice' => '1,995',
            'count_practice_tracks' => '15', 'count_tools' => '120',
            'count_tool_categories' => '12', 'count_dictionary' => '311',
            'count_skills' => '60', 'count_concepts' => '101',
            'counts_verified_label' => 'December 2026',
            'guides_url' => $site . '/articles/',
            'practice_url' => $site . '/practice/',
            'tools_url' => 'https://stackpile.dev/tools',
            'dictionary_url' => $site . '/technical-dictionary/',
            'skills_url' => 'https://stackpile.dev/skills',
            'concepts_url' => $site . '/concepts/',
            'first_issue_headline' => "Friday's cover story, previewed",
            'first_issue_preview' => 'One cover story, short reads across Snowflake, dbt, Airflow and SQL, a shelf to keep, and one practice question to argue with. Four minutes to scan, a week of checks to steal.',
        );
        $saved = get_option('dehub_nl2_welcome_vars', array());
        return array_merge($defaults, is_array($saved) ? $saved : array());
    }

    /**
     * Confirm/welcome. Same blockers and test-mode rule as marketing mail:
     * in test mode the copy goes to the admin, never the subscriber.
     * Welcome is ledger-deduped once per subscriber; confirm may resend.
     */
    public static function send_transactional($type, $subscriber, array $vars = array())
    {
        $blocker = Dehub_NL2_Settings::send_blocker();
        if ($blocker !== '') {
            return new WP_Error('dehub_nl2_blocked', 'Send blocked: ' . $blocker);
        }
        $reason = Dehub_NL2_Policy::suppression_reason((string) $subscriber->email);
        if ($reason !== '' && $reason !== 'unsubscribe') {
            return new WP_Error('dehub_nl2_suppressed', 'Suppressed address');
        }
        if (isset($subscriber->status) && $subscriber->status === 'unsubscribed') {
            return new WP_Error('dehub_nl2_suppressed', 'Unsubscribed address');
        }
        if (Dehub_NL2_Settings::postal_is_placeholder()) {
            return new WP_Error('dehub_nl2_blocked', 'Send blocked: postal address not saved');
        }
        list($subjects, $preheaders) = self::transactional_copy();
        if (!isset($subjects[$type])) {
            return new WP_Error('dehub_nl2_type', 'Unknown transactional type: ' . $type);
        }
        if ($type === 'welcome') {
            $vars = array_merge(self::welcome_vars(), $vars);
        }
        // TEST + real postal: transactional confirm/welcome go to the real
        // subscriber (double opt-in must complete); marketing stays held.
        // Postal blank never reaches here (blocked above).
        if ($type === 'welcome') {
            if (!self::ledger_claim((int) $subscriber->id, 'welcome-' . (int) $subscriber->id, 'welcome')) {
                return false; // already welcomed; never twice
            }
        }
        $rendered = Dehub_NL2_Renderer::render($type, $vars, $subscriber, $subjects[$type], $preheaders[$type], array(), array('candidate_id' => 0));
        if (is_wp_error($rendered)) {
            if ($type === 'welcome') {
                self::ledger_release((int) $subscriber->id, 'welcome-' . (int) $subscriber->id, 'welcome');
            }
            return $rendered;
        }
        $sent = self::mail($subscriber->email, $rendered['subject'], $rendered['html'], $rendered['text'], $subscriber->token);
        if ($type === 'welcome') {
            if ($sent) {
                self::ledger_mark_sent((int) $subscriber->id, 'welcome-' . (int) $subscriber->id, 'welcome');
            } else {
                self::ledger_release((int) $subscriber->id, 'welcome-' . (int) $subscriber->id, 'welcome');
            }
        }
        return $sent;
    }

    // ------------------------------------------------------------------
    // Seed test send (v0.1.2): TEST only, one receiver, no subscriber rows
    // ------------------------------------------------------------------

    public static function make_test_token($receiver, $template)
    {
        $payload = rtrim(strtr(base64_encode(wp_json_encode(array(
            'v' => 1, 'purpose' => 'seed_test', 'template' => $template,
            'exp' => time() + 7 * DAY_IN_SECONDS,
            'jti' => bin2hex(random_bytes(8)),
            'email_hash' => hash('sha256', strtolower($receiver)),
        ))), '+/', '-_'), '=');
        $sig = rtrim(strtr(base64_encode(hash_hmac('sha256', $payload, wp_salt('auth'), true)), '+/', '-_'), '=');
        return 'test1.' . $payload . '.' . $sig;
    }

    /** Synthetic subscriber for a valid signed seed token, else null. */
    public static function test_subscriber_from_token($token)
    {
        $token = sanitize_text_field((string) $token);
        $parts = explode('.', $token);
        if (count($parts) !== 3 || $parts[0] !== 'test1') {
            return null;
        }
        $expected = rtrim(strtr(base64_encode(hash_hmac('sha256', $parts[1], wp_salt('auth'), true)), '+/', '-_'), '=');
        if (!hash_equals($expected, $parts[2])) {
            return null;
        }
        $json = base64_decode(strtr($parts[1], '-_', '+/'), true);
        $data = $json ? json_decode($json, true) : null;
        if (!is_array($data) || ($data['purpose'] ?? '') !== 'seed_test'
            || (int) ($data['exp'] ?? 0) < time()) {
            return null;
        }
        return (object) array(
            'id' => 0, 'email' => 'Seed test (no subscriber)', 'first_name' => '',
            'token' => $token, 'frequency' => 'weekly_only', 'topics' => '[]',
            'status' => 'active', 'suppressed_at' => null, 'is_test' => true,
            'template' => (string) ($data['template'] ?? ''), 'exp' => (int) $data['exp'],
        );
    }

    /**
     * Signed, scoped browser-copy token: view1.<payload>.<hmac wp_salt>.
     * Grants ONLY rendering the sanitised hosted copy of one type/candidate
     * until exp. Deliberately separate from the permanent subscriber token
     * (preferences/unsubscribe/confirm) and from seed test1. tokens.
     * Salt rotation invalidates outstanding view links (generic expired
     * page); it never invalidates subscriber/preferences links.
     */
    public static function make_view_token($type, $candidate_id, $subscriber_id, $ttl, $preview)
    {
        $payload = rtrim(strtr(base64_encode(wp_json_encode(array(
            'v' => 1, 'purpose' => 'view_in_browser', 'type' => $type,
            'candidate_id' => (int) $candidate_id, 'subscriber_id' => (int) $subscriber_id,
            'preview' => $preview ? 1 : 0, 'exp' => time() + (int) $ttl,
            'jti' => bin2hex(random_bytes(8)),
        ))), '+/', '-_'), '=');
        $sig = rtrim(strtr(base64_encode(hash_hmac('sha256', $payload, wp_salt('auth'), true)), '+/', '-_'), '=');
        return 'view1.' . $payload . '.' . $sig;
    }

    /** Decoded view-token payload for a valid, unexpired token, else null.
     *  Tampered, expired and malformed are indistinguishable to callers. */
    public static function view_token_data($token)
    {
        $parts = explode('.', sanitize_text_field((string) $token));
        if (count($parts) !== 3 || $parts[0] !== 'view1') {
            return null;
        }
        $expected = rtrim(strtr(base64_encode(hash_hmac('sha256', $parts[1], wp_salt('auth'), true)), '+/', '-_'), '=');
        if (!hash_equals($expected, $parts[2])) {
            return null;
        }
        $json = base64_decode(strtr($parts[1], '-_', '+/'), true);
        $data = $json ? json_decode($json, true) : null;
        if (!is_array($data) || ($data['purpose'] ?? '') !== 'view_in_browser'
            || !in_array($data['type'] ?? '', array('weekly', 'article', 'confirm', 'welcome'), true)
            || (int) ($data['exp'] ?? 0) < time()) {
            return null;
        }
        return $data;
    }

    public static function seed_sample($type)
    {
        $site = Dehub_NL2_Settings::public_site();
        $sponsor = array(
            'sponsor_headline' => '[TEST] Sample sponsor headline',
            'sponsor_body' => 'Seed-only sample slot, not a real advertiser or claim. A sold sponsor gets this labelled space and one link.',
            'sponsor_cta' => 'See the sponsor',
            'sponsor_url' => $site . '/advertise/',
        );
        if ($type === 'weekly') {
            return array(array_merge($sponsor, array(
                'campaign' => 'seed-test-weekly', 'issue_number' => '3',
                'issue_date' => 'Friday, 1 January 2027',
                'item_1_kicker' => 'Cover story', 'item_1_topic' => 'Snowflake',
                'item_1_title' => 'Check the bill before you cluster',
                'item_1_body' => 'Clustering pays when pruning savings beat reclustering credits — week after week, not in the demo query. That sounds obvious, yet most clustering keys are chosen from a slow dashboard, switched on, and never audited again. The table grows, the churn pattern changes, and the quiet background meter keeps running.',
                'cover_body' => 'Prove it in three passes. First, show the predicate: which filters actually prune micro-partitions, and how often do they run? Second, watch both meters together — query credits saved against automatic reclustering credits spent, over a full business cycle, not a quiet weekend. Third, revisit after churn: bulk loads, merges and deletes are exactly what make a good key go stale.',
                'cover_pull_quote' => 'If nobody can show the saving, cancel the key. A clustering key without a bill attached is just a hope with a schedule.',
                'item_1_url' => $site . '/articles/',
                'item_2_kicker' => 'dbt', 'item_2_topic' => 'Modelling',
                'item_2_title' => 'Contracts other teams can trust',
                'item_2_body' => 'Pin the names and types on shared models, so a breaking rename fails in the pull request — not in a dashboard at 2 a.m. The useful contract is small: the columns downstream actually depends on, the types they expect, and a version bump when either changes on purpose. Everything else is documentation pretending to be a guarantee.',
                'item_2_url' => $site . '/articles/',
                'item_3_kicker' => 'Airflow', 'item_3_topic' => 'Orchestration',
                'item_3_title' => 'Count the workers that are only waiting',
                'item_3_body' => 'Poke-mode sensors hold a worker slot while they wait, so a busy DAG can look capacity-starved when it is mostly just standing in line. Deferrable operators hand the wait to the triggerer and free real capacity — but only if you count waiting, running and queued separately before you buy bigger workers.',
                'item_3_url' => $site . '/articles/',
                'item_4_kicker' => 'SQL', 'item_4_topic' => 'Correctness',
                'item_4_title' => 'The join that quietly multiplied revenue',
                'item_4_body' => 'A join on a non-unique key does not error. It duplicates rows, inflates sums, and still looks plausible in a chart. Before you trust any aggregate, check the grain on both sides, count rows before and after, and make the duplicate impossible to miss in tests — not in a finance review.',
                'item_4_url' => $site . '/articles/',
                'item_5_kicker' => 'Interview', 'item_5_topic' => 'Practice',
                'item_5_title' => '"Design a backfill" tests trust',
                'item_5_body' => 'Strong answers lead with grain, partitions and idempotent writes, then prove reruns are bounded, observable and safe to stop. Weak answers start with the scheduler. The question is really asking: when history has to be rewritten, can you do it without rewriting the truth twice?',
                'item_5_url' => $site . '/articles/',
                'editor_take_headline' => 'Boring checks beat clever tuning',
                'editor_take_body' => 'Three of this week\'s reads are the same lesson wearing different clothes: a contract that fails early, a worker count that separates waiting from working, and a row count before and after a join. None of them is glamorous. All of them catch the expensive mistake while it is still cheap. My rule for the year ahead is simple — before adding a new optimisation, add the check that would prove the last one worked. If the check feels tedious, that is usually the point: tedious checks are the ones still running when everyone has forgotten the launch.',
                'shelf_dictionary_term' => 'Backfill',
                'shelf_dictionary_body' => 'Re-running a pipeline for a past window so history is rebuilt correctly — bounded, idempotent, and safe to stop. If a rerun can double-count, it is not a backfill yet; it is a second incident.',
                'shelf_dictionary_url' => $site . '/technical-dictionary/',
                'shelf_tool_body' => 'Paste a DDL or a schema file and get the checks a reviewer would ask for — grain, keys, nullability and naming — before the model reaches production.',
                'shelf_tool_url' => 'https://stackpile.dev/tools',
                'shelf_skill_body' => 'A production-depth skill for auditing clustering and warehouse cost, written for agents but readable as a checklist by humans.',
                'shelf_skill_url' => 'https://stackpile.dev/skills',
                'practice_question' => 'Your table doubled after a join. Now what?',
                'practice_body' => 'A revenue model joins orders to payments and the total jumps 38%. No error, no failed test. In two minutes, name the first three checks you run — and the one test you add so it can never ship quietly again. Answer it before you open the guide; the gap between your list and the guide\'s is the lesson.',
                'practice_url' => $site . '/practice/',
                'closing_next_issue' => 'Next Friday: incremental models that survive late-arriving data, and when a stream is really just a batch in a hurry. Reply and tell me which check your team actually runs — I read every reply.',
            )), 'Data Stack Weekly No. {{issue_number}}', 'Clustering bills, dbt contracts, waiting workers, a multiplying join.');
        }
        if ($type === 'article') {
            return array(array_merge($sponsor, array(
                'campaign' => 'seed-test-article', 'publish_date' => 'Seed test',
                'topic' => 'Snowflake', 'topic_1' => 'Cost', 'topic_2' => 'Performance',
                'reading_time' => '8-minute',
                'article_title' => 'Check the bill before you cluster',
                'article_intro' => 'Clustering pays when pruning savings beat reclustering credits — week after week, not in the demo query.',
                'article_tldr' => 'A clustering key is a recurring bill, not a one-time tune-up. Keep it only while the query credits it saves — measured over a full business cycle, on the filters that actually prune — stay comfortably ahead of the reclustering credits it spends. When nobody can show that gap in numbers, cancel the key.',
                'takeaway_1' => 'Clustering is a subscription, not a one-time fix: reclustering credits recur whenever churn rewrites micro-partitions.',
                'takeaway_2' => 'Prove the predicate first — a key only helps filters that actually prune, run often, and scan enough to matter.',
                'takeaway_3' => 'Judge savings over a full business cycle, with query credits and reclustering credits on the same page.',
                'takeaway_4' => 'Bulk loads, merges and deletes stale a good key; schedule the audit when you create the key, not after the bill.',
                'takeaway_5' => 'If nobody can show the saving in numbers, cancel the key and spend the credits on the query instead.',
                'passes_headline' => 'Three passes, in order',
                'pass_1_title' => 'Prove the predicate.',
                'pass_1_body' => 'List the filters that run against the table every day, how selective they are, and how much they scan. A key aligned to a monthly report cannot pay a nightly reclustering bill.',
                'pass_2_title' => 'Watch both meters together.',
                'pass_2_body' => 'Query credits saved and automatic reclustering credits spent belong on one page, over the same window, including month-end and campaign spikes — the weeks when both numbers move.',
                'pass_3_title' => 'Revisit after churn.',
                'pass_3_body' => 'Bulk loads, merges and deletes rewrite micro-partitions and quietly stale a key that was right at launch. Put the audit date in the same change request that creates the key.',
                'article_url' => $site . '/articles/',
                'tool_title' => 'Audit the DDL before the warehouse does',
                'tool_body' => 'Paste a table definition and check grain, keys and clustering candidates against the filters you really run — in the browser, before a credit is spent.',
                'tool_url' => 'https://stackpile.dev/tools',
                'skill_title' => 'Warehouse cost audit, as a checklist',
                'skill_body' => 'The production-depth skill behind this article: meters to watch, questions to ask, and the evidence to demand before keeping a clustering key.',
                'skill_url' => 'https://stackpile.dev/skills',
                'practice_question' => 'When would you cancel a clustering key?',
                'practice_body' => 'A table is clustered on order date, queries filter on customer, and reclustering runs nightly. Decide: keep, change, or cancel — and defend it with two numbers.',
                'practice_url' => $site . '/practice/',
                'related_1_title' => 'dbt contracts other teams can trust',
                'related_1_description' => 'Pin shared models so breaking renames fail in review.',
                'related_1_url' => $site . '/articles/',
                'related_2_title' => 'Count the Airflow workers that are only waiting',
                'related_2_description' => 'Separate waiting from working before buying capacity.',
                'related_2_url' => $site . '/articles/',
                'related_3_title' => 'The join that quietly multiplied revenue',
                'related_3_description' => 'Grain checks that catch duplication before finance does.',
                'related_3_url' => $site . '/articles/',
            )), 'New guide: {{article_title}}', 'TL;DR: keep a clustering key only while savings beat credits.');
        }
        if ($type === 'welcome') {
            return array(self::welcome_vars(), "You're in — see you Friday", 'Friday Weekly by default. Set your topics in a minute.');
        }
        return array(array(), 'Confirm your subscription — one click', 'One click to confirm. Ignore this if it was not you.');
    }

    /**
     * Send one [TEST] seed to an admin-specified receiver. TEST enforced,
     * placeholder scan mandatory, ledger marked type=seed_test with
     * subscriber_id=0, subscriber/queue/candidate rows untouched.
     */
    public static function send_seed_test($type, $receiver)
    {
        if (Dehub_NL2_Settings::is_live()) {
            return new WP_Error('dehub_nl2_seed_live', 'Seed test refused: mode is LIVE. Flip to TEST first.');
        }
        if (!in_array($type, array('weekly', 'article', 'confirm', 'welcome'), true)) {
            return new WP_Error('dehub_nl2_seed_type', 'Unknown seed template: ' . $type);
        }
        $receiver = strtolower(sanitize_email((string) $receiver));
        if (!is_email($receiver)) {
            return new WP_Error('dehub_nl2_seed_receiver', 'Seed receiver is not a valid email address.');
        }
        $blocker = Dehub_NL2_Settings::send_blocker();
        if ($blocker !== '') {
            return new WP_Error('dehub_nl2_blocked', 'Send blocked: ' . $blocker);
        }
        $user_key = 'dehub_nl2_seed_test_u' . get_current_user_id();
        $day_key = 'dehub_nl2_seed_test_day';
        if ((int) get_transient($user_key) >= 5 || (int) get_transient($day_key) >= 30) {
            return new WP_Error('dehub_nl2_seed_rate', 'Seed test rate limit reached. Wait and retry.');
        }
        list($vars, $subject, $preheader) = self::seed_sample($type);
        $url_error = Dehub_NL2_Renderer::validate_payload_urls($vars);
        if ($url_error !== '') {
            return new WP_Error('dehub_nl2_seed_urls', $url_error);
        }
        $token = self::make_test_token($receiver, $type);
        $subscriber = (object) array(
            'id' => 0, 'email' => $receiver, 'first_name' => '', 'token' => $token,
            'frequency' => 'weekly_only', 'topics' => '[]', 'status' => 'active',
            'suppressed_at' => null, 'is_test' => true,
        );
        $rendered = Dehub_NL2_Renderer::render($type, $vars, $subscriber, $subject, $preheader);
        if (is_wp_error($rendered)) {
            return $rendered;
        }
        set_transient($user_key, (int) get_transient($user_key) + 1, 10 * MINUTE_IN_SECONDS);
        set_transient($day_key, (int) get_transient($day_key) + 1, DAY_IN_SECONDS);
        $sent = self::mail($receiver, '[TEST] ' . $rendered['subject'], $rendered['html'], $rendered['text'], $token);
        global $wpdb;
        $wpdb->insert(Dehub_NL2_Schema::ledger_table(), array(
            'subscriber_id' => 0,
            'item_key' => 'seed-' . $type . '-' . bin2hex(random_bytes(6)),
            'type' => 'seed_test', 'candidate_id' => null,
            'status' => $sent ? 'sent' : 'failed',
            'created_at' => Dehub_NL2_Settings::mysql_ist(),
            'sent_at' => $sent ? Dehub_NL2_Settings::mysql_ist() : null,
        ));
        error_log('DEHUB NL2 seed test ' . $type . ' to ' . hash('sha256', $receiver) . ' sent=' . ($sent ? '1' : '0'));
        return $sent;
    }

    /**
     * The single wp_mail path. SMTP transport is configured outside
     * the plugin (any phpmailer_init / wp-config / mail plugin on any host);
     * this sets identity headers and the plain-text alternative part.
     */
    public static function mail($to, $subject, $html, $text, $token = '')
    {
        $from_email = (string) Dehub_NL2_Settings::get('from_email');
        $from_name = (string) Dehub_NL2_Settings::get('from_name');
        $headers = array(
            'Content-Type: text/html; charset=UTF-8',
            'From: ' . $from_name . ' <' . $from_email . '>',
            'Reply-To: ' . Dehub_NL2_Settings::reply_to(),
        );
        if ($token !== '' && $token !== 'preview-token') {
            $unsubscribe = add_query_arg('token', $token, rest_url('dehub-nl2/v1/unsubscribe'));
            $headers[] = 'List-Unsubscribe: <' . $unsubscribe . '>';
            $headers[] = 'List-Unsubscribe-Post: List-Unsubscribe=One-Click';
        }
        $alt = function ($phpmailer) use ($text) {
            $phpmailer->AltBody = $text;
        };
        add_action('phpmailer_init', $alt, 20);
        $sent = wp_mail($to, $subject, $html, $headers);
        remove_action('phpmailer_init', $alt, 20);
        return $sent;
    }
}
