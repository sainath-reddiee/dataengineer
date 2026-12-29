<?php
/**
 * Uninstall removes plugin options and cron only. Subscriber, candidate,
 * queue, ledger and suppression tables are deliberately KEPT: the list and
 * its send history are the owner's data, and deleting them on uninstall
 * would destroy the dedupe/suppression record. Drop them manually if ever
 * truly intended.
 */
if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

delete_option('dehub_nl2_settings');
delete_option('dehub_nl2_schema_version');
delete_option('dehub_nl2_welcome_vars');
delete_option('dehub_nl2_seed_secret_hash');

$timestamp = wp_next_scheduled('dehub_nl2_dispatch');
while ($timestamp) {
    wp_unschedule_event($timestamp, 'dehub_nl2_dispatch');
    $timestamp = wp_next_scheduled('dehub_nl2_dispatch');
}
