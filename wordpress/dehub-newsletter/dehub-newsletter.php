<?php
/**
 * Plugin Name:       DataEngineer Hub Newsletter (native)
 * Plugin URI:        https://dataengineerhub.blog/newsletter
 * Description:       Native WP/MySQL newsletter: E Weekly magazine, D article changelog, G founder welcome/preferences. Approval-gated, weekly-only fail-closed, WP-Cron queue, send ledger. No third-party ESP.
 * Version:           0.1.4
 * Author:            Sainath
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * License:           GPL-2.0-or-later
 * Text Domain:       dehub-newsletter
 *
 * Collision contract: every class is Dehub_NL2_*, every option/hook/meta key
 * is dehub_nl2_*, REST namespace is dehub-nl2/v1. Nothing here redeclares the
 * legacy dehub_newsletter_* functions or dehub/v1 routes in functions.php, so
 * the plugin can be activated beside them during cutover. On activation the
 * plugin supersedes the legacy auto-send: it reflection-removes the theme
 * functions.php transition_post_status closures, clears the legacy batch
 * cron, and defaults to mode=test (admin-only) — no double-send window.
 * Removing the now-inert legacy code from functions.php is optional cleanup,
 * not a cutover requirement (see README).
 */

if (!defined('ABSPATH')) {
    exit;
}

define('DEHUB_NL2_VERSION', '0.1.4');
define('DEHUB_NL2_DIR', plugin_dir_path(__FILE__));
define('DEHUB_NL2_SCHEMA_VERSION', '1');
define('DEHUB_NL2_BATCH', 40);        // queue rows per cron run
define('DEHUB_NL2_DAILY_CAP', 250);   // mailbox sends per IST day, all types
define('DEHUB_NL2_TZ', 'Asia/Kolkata');

require_once DEHUB_NL2_DIR . 'includes/class-dehub-nl2-schema.php';
require_once DEHUB_NL2_DIR . 'includes/class-dehub-nl2-settings.php';
require_once DEHUB_NL2_DIR . 'includes/class-dehub-nl2-policy.php';
require_once DEHUB_NL2_DIR . 'includes/class-dehub-nl2-renderer.php';
require_once DEHUB_NL2_DIR . 'includes/class-dehub-nl2-candidates.php';
require_once DEHUB_NL2_DIR . 'includes/class-dehub-nl2-dispatch.php';
require_once DEHUB_NL2_DIR . 'includes/class-dehub-nl2-rest.php';
require_once DEHUB_NL2_DIR . 'includes/class-dehub-nl2-admin.php';
require_once DEHUB_NL2_DIR . 'includes/class-dehub-nl2-portability.php';

register_activation_hook(__FILE__, array('Dehub_NL2_Schema', 'activate'));
register_deactivation_hook(__FILE__, array('Dehub_NL2_Dispatch', 'unschedule'));

// Idempotent migration also runs on plugins_loaded so a schema bump shipped
// in an update applies without a deactivate/reactivate cycle. It is a no-op
// (one option read) once the stored version matches.
add_action('plugins_loaded', array('Dehub_NL2_Schema', 'maybe_migrate'), 5);
add_action('plugins_loaded', array('Dehub_NL2_Candidates', 'register_hooks'));
add_action('plugins_loaded', array('Dehub_NL2_Dispatch', 'register_hooks'));
add_action('plugins_loaded', array('Dehub_NL2_Rest', 'register_hooks'));
add_action('plugins_loaded', array('Dehub_NL2_Admin', 'register_hooks'));
add_action('plugins_loaded', array('Dehub_NL2_Portability', 'register_hooks'));
