<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Who may receive what. Pure decisions, no sending. Every rule fails
 * closed: an unknown frequency is weekly-only, a suppressed or non-active
 * subscriber receives nothing, caps count from the ledger.
 *
 * Types: 'weekly' (E), 'article' (D), 'welcome'/'confirm' (G, transactional).
 */
class Dehub_NL2_Policy
{
    const FREQUENCIES = array('weekly_only', 'every_article', 'both');
    const TOPICS = array('snowflake', 'dbt', 'airflow', 'sql', 'spark', 'kafka', 'aws');
    const PER_DAY_CAP = 1;    // marketing emails per subscriber per IST day
    const PER_WEEK_CAP = 3;   // marketing emails per subscriber per ISO week
    const FRIDAY_THRESHOLD = 5; // >5 article items in a week roll to Friday
    const COALESCE_HOURS = 4;   // article candidates approved within 4h merge

    public static function normalize_frequency($frequency)
    {
        return in_array($frequency, self::FREQUENCIES, true) ? $frequency : 'weekly_only';
    }

    public static function normalize_topics($topics)
    {
        if (is_string($topics)) {
            $decoded = json_decode($topics, true);
            $topics = is_array($decoded) ? $decoded : array_filter(array_map('trim', explode(',', $topics)));
        }
        if (!is_array($topics)) {
            return array();
        }
        $topics = array_map(function ($t) {
            return sanitize_key((string) $t);
        }, $topics);
        return array_values(array_intersect(array_unique($topics), self::TOPICS));
    }

    /**
     * Frequency gate. THE weekly-only promise lives here and is re-checked
     * at dispatch time, not only when the queue is built:
     *  - weekly  -> weekly_only + both
     *  - article -> every_article + both   (weekly_only NEVER)
     *  - confirm/welcome -> any (transactional, tied to the signup itself)
     */
    public static function frequency_allows($frequency, $type)
    {
        $frequency = self::normalize_frequency($frequency);
        if ($type === 'weekly') {
            return $frequency === 'weekly_only' || $frequency === 'both';
        }
        if ($type === 'article') {
            return $frequency === 'every_article' || $frequency === 'both';
        }
        return $type === 'welcome' || $type === 'confirm';
    }

    /**
     * Topic gate. Empty subscriber topics = editor's choice (all topics,
     * as the G preferences page states). Empty candidate topics = the item
     * could not be classified, so it matches everyone in the frequency
     * segment rather than silently reaching nobody; the candidate records
     * its topics so this is visible at approval.
     */
    public static function topics_match($subscriber_topics, $candidate_topics)
    {
        $sub = self::normalize_topics($subscriber_topics);
        $cand = self::normalize_topics($candidate_topics);
        if (!$sub || !$cand) {
            return true;
        }
        return (bool) array_intersect($sub, $cand);
    }

    public static function is_suppressed($email)
    {
        global $wpdb;
        $table = Dehub_NL2_Schema::suppressions_table();
        $hash = hash('sha256', strtolower(trim((string) $email)));
        return (bool) $wpdb->get_var($wpdb->prepare(
            "SELECT id FROM {$table} WHERE email_hash = %s",
            $hash
        ));
    }

    /** Suppression reason for an address, or '' when not suppressed. */
    public static function suppression_reason($email)
    {
        global $wpdb;
        $table = Dehub_NL2_Schema::suppressions_table();
        $hash = hash('sha256', strtolower(trim((string) $email)));
        return (string) $wpdb->get_var($wpdb->prepare(
            "SELECT reason FROM {$table} WHERE email_hash = %s",
            $hash
        ));
    }

    /**
     * Clear an 'unsubscribe' suppression after an explicit resubscribe has
     * been double-opt-in confirmed. Scoped hard: a complaint, hard bounce
     * or manual suppression is never cleared by this path.
     */
    public static function unsuppress_unsubscribe_only($email)
    {
        global $wpdb;
        $email = strtolower(trim((string) $email));
        if (self::suppression_reason($email) !== 'unsubscribe') {
            return false;
        }
        $wpdb->delete(
            Dehub_NL2_Schema::suppressions_table(),
            array('email_hash' => hash('sha256', $email), 'reason' => 'unsubscribe')
        );
        $wpdb->query($wpdb->prepare(
            'UPDATE ' . Dehub_NL2_Schema::subscribers_table() .
            " SET suppressed_at = NULL, suppression_reason = NULL
              WHERE email = %s AND suppression_reason = 'unsubscribe'",
            $email
        ));
        return true;
    }

    public static function suppress($email, $reason, $detail = '')
    {
        global $wpdb;
        $email = strtolower(trim((string) $email));
        if (!is_email($email)) {
            return false;
        }
        $wpdb->query($wpdb->prepare(
            'INSERT INTO ' . Dehub_NL2_Schema::suppressions_table() .
            ' (email, email_hash, reason, detail, created_at) VALUES (%s, %s, %s, %s, %s)
             ON DUPLICATE KEY UPDATE
               reason = IF(reason IN (\'complaint\',\'hard_bounce\',\'manual\'), reason, VALUES(reason)),
               detail = IF(reason IN (\'complaint\',\'hard_bounce\',\'manual\'), detail, VALUES(detail))',
            $email,
            hash('sha256', $email),
            sanitize_key($reason),
            substr((string) $detail, 0, 255),
            Dehub_NL2_Settings::mysql_ist()
        ));
        // Stamp the subscriber row too, unless a stronger suppression
        // (complaint/hard_bounce/manual) already owns the address.
        if (!in_array(self::suppression_reason($email), array('complaint', 'hard_bounce', 'manual'), true)
            || in_array(sanitize_key($reason), array('complaint', 'hard_bounce', 'manual'), true)) {
            $wpdb->update(
                Dehub_NL2_Schema::subscribers_table(),
                array(
                    'suppressed_at' => Dehub_NL2_Settings::mysql_ist(),
                    'suppression_reason' => sanitize_key($reason),
                    'updated_at' => Dehub_NL2_Settings::mysql_ist(),
                ),
                array('email' => $email)
            );
        }
        return true;
    }

    /**
     * Full eligibility for one subscriber row + candidate. Returns '' when
     * eligible, else a short machine-readable skip reason. $check_caps
     * reads the ledger; queue-build uses it too so counts shown at approval
     * already respect caps, and dispatch re-runs it as the final word.
     */
    public static function eligibility($subscriber, $candidate, $check_caps = true)
    {
        if (!$subscriber || $subscriber->status !== 'active') {
            return 'not_active';
        }
        if (!empty($subscriber->suppressed_at) || self::is_suppressed($subscriber->email)) {
            return 'suppressed';
        }
        if (!self::frequency_allows($subscriber->frequency, $candidate->type)) {
            return 'frequency';
        }
        if (!self::topics_match($subscriber->topics, $candidate->topics)) {
            return 'topics';
        }
        if ($check_caps && ($candidate->type === 'weekly' || $candidate->type === 'article')) {
            $cap = self::cap_blocker((int) $subscriber->id);
            if ($cap !== '') {
                return $cap;
            }
        }
        return '';
    }

    /** '' if under both caps, else 'cap_day' / 'cap_week'. IST boundaries. */
    public static function cap_blocker($subscriber_id)
    {
        global $wpdb;
        $ledger = Dehub_NL2_Schema::ledger_table();
        $now = Dehub_NL2_Settings::now_ist();
        $day_start = $now->setTime(0, 0, 0)->format('Y-m-d H:i:s');
        // ISO week: Monday 00:00 IST.
        $week_start = $now->modify('monday this week')->setTime(0, 0, 0)->format('Y-m-d H:i:s');

        $today = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT COUNT(*) FROM {$ledger}
             WHERE subscriber_id = %d AND status = 'sent'
               AND type IN ('weekly','article') AND sent_at >= %s",
            $subscriber_id,
            $day_start
        ));
        if ($today >= self::PER_DAY_CAP) {
            return 'cap_day';
        }
        $week = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT COUNT(*) FROM {$ledger}
             WHERE subscriber_id = %d AND status = 'sent'
               AND type IN ('weekly','article') AND sent_at >= %s",
            $subscriber_id,
            $week_start
        ));
        if ($week >= self::PER_WEEK_CAP) {
            return 'cap_week';
        }
        return '';
    }

    /**
     * Article items already committed this ISO week (approved/queued/sending/
     * sent candidates). When this reaches the threshold, further article
     * candidates become Friday-only instead of individual D emails, so a
     * publishing burst cannot become an inbox burst.
     */
    public static function article_items_this_week()
    {
        global $wpdb;
        $cand = Dehub_NL2_Schema::candidates_table();
        $now = Dehub_NL2_Settings::now_ist();
        $week_start = $now->modify('monday this week')->setTime(0, 0, 0)->format('Y-m-d H:i:s');
        return (int) $wpdb->get_var($wpdb->prepare(
            "SELECT COUNT(*) FROM {$cand}
             WHERE type = 'article'
               AND status IN ('approved','queued','sending','sent')
               AND COALESCE(approved_at, created_at) >= %s",
            $week_start
        ));
    }

    public static function should_roll_to_friday()
    {
        return self::article_items_this_week() >= self::FRIDAY_THRESHOLD;
    }
}
