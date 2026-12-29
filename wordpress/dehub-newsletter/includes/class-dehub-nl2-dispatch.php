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
            " WHERE status = 'sent' AND sent_at >= %s",
            $day_start
        ));
    }

    public static function run()
    {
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
            $admin = (object) array(
                'id' => 0,
                'email' => get_option('admin_email'),
                'first_name' => '',
                'token' => 'preview-token',
                'frequency' => 'both',
                'topics' => '[]',
                'status' => 'active',
                'suppressed_at' => null,
            );
            $payload = Dehub_NL2_Candidates::payload_of($candidate);
            $also = isset($payload['_also_items']) && is_array($payload['_also_items']) ? $payload['_also_items'] : array();
            $rendered = Dehub_NL2_Renderer::render($candidate->type, $payload, $admin, $candidate->subject, $candidate->preheader, $also);
            if (is_wp_error($rendered)) {
                continue;
            }
            if (self::mail($admin->email, '[TEST] ' . $rendered['subject'], $rendered['html'], $rendered['text'], '')) {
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
        $rendered = Dehub_NL2_Renderer::render($candidate->type, $payload, $subscriber, $candidate->subject, $candidate->preheader, $also);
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
        $subjects = array(
            'confirm' => 'Confirm your subscription — one click',
            'welcome' => "You're in — here's what happens next",
        );
        $preheaders = array(
            'confirm' => 'One click to confirm. Ignore this if it was not you.',
            'welcome' => 'Friday Weekly by default. Set your topics in a minute.',
        );
        if (!isset($subjects[$type])) {
            return new WP_Error('dehub_nl2_type', 'Unknown transactional type: ' . $type);
        }
        if (!Dehub_NL2_Settings::is_live()) {
            $rendered = Dehub_NL2_Renderer::render($type, $vars, $subscriber, $subjects[$type], $preheaders[$type]);
            if (is_wp_error($rendered)) {
                return $rendered;
            }
            return self::mail(get_option('admin_email'), '[TEST] ' . $rendered['subject'], $rendered['html'], $rendered['text'], '');
        }
        if ($type === 'welcome') {
            if (!self::ledger_claim((int) $subscriber->id, 'welcome-' . (int) $subscriber->id, 'welcome')) {
                return false; // already welcomed; never twice
            }
        }
        $rendered = Dehub_NL2_Renderer::render($type, $vars, $subscriber, $subjects[$type], $preheaders[$type]);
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
            $unsubscribe = rest_url('dehub-nl2/v1/unsubscribe') . '?token=' . rawurlencode($token);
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
