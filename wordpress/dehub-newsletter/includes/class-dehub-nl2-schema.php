<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Schema: extends the EXISTING {prefix}newsletter_subscribers table in place
 * (dbDelta adds columns, never drops or rewrites rows) and adds candidates,
 * queue, send_ledger and suppressions tables beside it.
 */
class Dehub_NL2_Schema
{
    public static function subscribers_table()
    {
        global $wpdb;
        return $wpdb->prefix . 'newsletter_subscribers';
    }

    public static function candidates_table()
    {
        global $wpdb;
        return $wpdb->prefix . 'dehub_nl2_candidates';
    }

    public static function queue_table()
    {
        global $wpdb;
        return $wpdb->prefix . 'dehub_nl2_queue';
    }

    public static function ledger_table()
    {
        global $wpdb;
        return $wpdb->prefix . 'dehub_nl2_send_ledger';
    }

    public static function suppressions_table()
    {
        global $wpdb;
        return $wpdb->prefix . 'dehub_nl2_suppressions';
    }

    public static function activate()
    {
        self::migrate();
        Dehub_NL2_Settings::seed_defaults();
        Dehub_NL2_Dispatch::schedule();
    }

    public static function maybe_migrate()
    {
        if (get_option('dehub_nl2_schema_version') !== DEHUB_NL2_SCHEMA_VERSION) {
            self::migrate();
        }
    }

    /**
     * Idempotent: safe to run on every activation/update. Existing
     * subscriber rows keep id/email/status/token/dates; new columns take
     * their defaults, so every pre-existing subscriber becomes
     * frequency=weekly_only (the fail-closed default) until they choose
     * otherwise in preferences.
     */
    public static function migrate()
    {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $charset = $wpdb->get_charset_collate();
        $subs = self::subscribers_table();
        $cand = self::candidates_table();
        $queue = self::queue_table();
        $ledger = self::ledger_table();
        $supp = self::suppressions_table();

        // Full desired shape of the extended table. dbDelta diffs against
        // what exists: on the live table it only ADDs the new columns/keys.
        dbDelta("CREATE TABLE {$subs} (
            id mediumint(9) NOT NULL AUTO_INCREMENT,
            email varchar(190) NOT NULL,
            subscribed_date datetime DEFAULT CURRENT_TIMESTAMP,
            status varchar(20) DEFAULT 'active',
            token varchar(64) DEFAULT NULL,
            confirmed_date datetime DEFAULT NULL,
            frequency varchar(20) NOT NULL DEFAULT 'weekly_only',
            topics text NULL,
            first_name varchar(80) DEFAULT NULL,
            source varchar(60) DEFAULT NULL,
            confirm_expires datetime DEFAULT NULL,
            suppressed_at datetime DEFAULT NULL,
            suppression_reason varchar(60) DEFAULT NULL,
            unsubscribed_at datetime DEFAULT NULL,
            updated_at datetime DEFAULT NULL,
            public_id char(36) DEFAULT NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY email (email),
            UNIQUE KEY public_id (public_id),
            KEY token (token),
            KEY status_frequency (status, frequency)
        ) {$charset};");

        // One row per thing that might be emailed. The approval gate moves
        // status through the state machine in Dehub_NL2_Candidates.
        dbDelta("CREATE TABLE {$cand} (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            type varchar(20) NOT NULL,
            status varchar(24) NOT NULL DEFAULT 'pending_approval',
            item_key varchar(190) NOT NULL,
            post_id bigint(20) unsigned DEFAULT NULL,
            title varchar(255) NOT NULL DEFAULT '',
            subject varchar(255) NOT NULL DEFAULT '',
            preheader varchar(160) NOT NULL DEFAULT '',
            topics text NULL,
            payload longtext NULL,
            segment_counts text NULL,
            source varchar(60) NOT NULL DEFAULT 'seed',
            created_by bigint(20) unsigned DEFAULT NULL,
            approved_by bigint(20) unsigned DEFAULT NULL,
            approved_at datetime DEFAULT NULL,
            scheduled_for datetime DEFAULT NULL,
            test_sent_at datetime DEFAULT NULL,
            sent_at datetime DEFAULT NULL,
            block_reason varchar(255) DEFAULT NULL,
            created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at datetime DEFAULT NULL,
            public_id char(36) DEFAULT NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY public_id (public_id),
            UNIQUE KEY item_key_type (item_key, type),
            KEY status_type (status, type),
            KEY scheduled_for (scheduled_for)
        ) {$charset};");

        // One row per (candidate, subscriber) decided at queue-build time.
        // Dispatch re-checks eligibility before sending; a row that fails
        // the re-check is marked skipped with the reason, never sent.
        dbDelta("CREATE TABLE {$queue} (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            candidate_id bigint(20) unsigned NOT NULL,
            subscriber_id mediumint(9) NOT NULL,
            item_key varchar(190) NOT NULL,
            type varchar(20) NOT NULL,
            status varchar(20) NOT NULL DEFAULT 'pending',
            scheduled_for datetime DEFAULT NULL,
            attempts tinyint(3) unsigned NOT NULL DEFAULT 0,
            last_error varchar(255) DEFAULT NULL,
            sent_at datetime DEFAULT NULL,
            created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            UNIQUE KEY candidate_subscriber (candidate_id, subscriber_id),
            KEY status_scheduled (status, scheduled_for),
            KEY subscriber_status (subscriber_id, status)
        ) {$charset};");

        // The dedupe guarantee. A send must claim its
        // (subscriber_id, item_key, type) row first; the UNIQUE key makes a
        // second claim impossible even if cron runs overlap or a candidate
        // is re-approved. Also the source for per-subscriber caps.
        dbDelta("CREATE TABLE {$ledger} (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            subscriber_id mediumint(9) NOT NULL,
            item_key varchar(190) NOT NULL,
            type varchar(20) NOT NULL,
            candidate_id bigint(20) unsigned DEFAULT NULL,
            status varchar(20) NOT NULL DEFAULT 'claimed',
            sent_at datetime DEFAULT NULL,
            created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            UNIQUE KEY subscriber_item_type (subscriber_id, item_key, type),
            KEY subscriber_sent (subscriber_id, sent_at),
            KEY sent_at (sent_at)
        ) {$charset};");

        // Address-level suppression independent of the subscriber row, so a
        // bounce/complaint survives deletion or re-signup of the row.
        dbDelta("CREATE TABLE {$supp} (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            email varchar(190) NOT NULL,
            email_hash char(64) NOT NULL,
            reason varchar(60) NOT NULL,
            detail varchar(255) DEFAULT NULL,
            created_at datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY  (id),
            UNIQUE KEY email_hash (email_hash)
        ) {$charset};");

        self::backfill_subscribers();
        update_option('dehub_nl2_schema_version', DEHUB_NL2_SCHEMA_VERSION, false);
    }

    /** Fill only empty values; never overwrite a subscriber's choices. */
    private static function backfill_subscribers()
    {
        global $wpdb;
        $subs = self::subscribers_table();
        $wpdb->query(
            "UPDATE {$subs} SET frequency = 'weekly_only'
             WHERE frequency IS NULL OR frequency = ''
                OR frequency NOT IN ('weekly_only','every_article','both')"
        );
        $pids = $wpdb->get_col("SELECT id FROM {$subs} WHERE public_id IS NULL OR public_id = ''");
        foreach ((array) $pids as $pid) {
            $wpdb->update($subs, array('public_id' => wp_generate_uuid4()), array('id' => (int) $pid));
        }
        $ids = $wpdb->get_col("SELECT id FROM {$subs} WHERE token IS NULL OR token = ''");
        foreach ((array) $ids as $id) {
            $wpdb->update(
                $subs,
                array('token' => bin2hex(random_bytes(24))),
                array('id' => (int) $id)
            );
        }
    }
}
