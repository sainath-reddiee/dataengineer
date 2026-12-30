<?php
if (!defined('ABSPATH')) { exit; }

/**
 * Portability + legacy supersede (integrator, 29 Dec 2026).
 * Bridge to Cloudflare later: plain tables, UUID public ids, ISO-8601
 * timestamps in export, REST contracts, transport behind one filter.
 */
interface Dehub_NL2_Transport {
    /** @return bool */
    public function send($to, $subject, $html, $text, $headers);
}
class Dehub_NL2_WpMail_Transport implements Dehub_NL2_Transport {
    public function send($to, $subject, $html, $text, $headers) {
        $alt = function ($phpmailer) use ($text) { $phpmailer->AltBody = $text; };
        add_action('phpmailer_init', $alt, 20);
        $sent = wp_mail($to, $subject, $html, $headers);
        remove_action('phpmailer_init', $alt, 20);
        return (bool) $sent;
    }
}

class Dehub_NL2_Portability
{
    public static function register_hooks()
    {
        // Theme functions.php loads after plugins, before init. Supersede at
        // after_setup_theme:999 (first hook after theme load) and again at
        // init:999: remove ONLY legacy theme auto-send callbacks, never
        // plugin hooks.
        add_action('after_setup_theme', array(__CLASS__, 'supersede_legacy_autosend'), 999);
        add_action('init', array(__CLASS__, 'supersede_legacy_autosend'), 999);
        // Refuse legacy cron scheduling at the source, any caller, any
        // timing (registered on plugins_loaded, before theme load).
        add_filter('pre_schedule_event', array(__CLASS__, 'block_legacy_schedule'), 10, 2);
        add_filter('pre_reschedule_event', array(__CLASS__, 'block_legacy_schedule'), 10, 2);
        add_action('admin_post_dehub_nl2_export', array(__CLASS__, 'handle_export'));
        // Legacy subscribe/confirm/unsubscribe/stats aliases, registered
        // last with override so plugin handlers win over functions.php.
        add_action('rest_api_init', array('Dehub_NL2_Rest', 'register_legacy_aliases'), 999);
    }

    public static function block_legacy_schedule($pre, $event = null)
    {
        $hook = is_object($event) && isset($event->hook) ? $event->hook : '';
        if ($hook === 'dehub_newsletter_send_batch'
            || $hook === 'dehub_newsletter_retry_forwards') {
            return false;
        }
        return $pre;
    }

    public static function supersede_legacy_autosend()
    {
        global $wp_filter;
        if (isset($wp_filter['transition_post_status'])) {
            foreach ($wp_filter['transition_post_status']->callbacks as $priority => $callbacks) {
                foreach ($callbacks as $id => $cb) {
                    $fn = $cb['function'];
                    if ($fn instanceof Closure) {
                        $ref = new ReflectionFunction($fn);
                        $file = str_replace('\\', '/', (string) $ref->getFileName());
                        // Legacy closure lives in theme functions.php; plugin
                        // candidate hook is a class method, never a closure.
                        if (substr($file, -13) === 'functions.php'
                            && strpos($file, 'dehub-newsletter') === false) {
                            remove_action('transition_post_status', $fn, $priority);
                        }
                    }
                }
            }
        }
        // Legacy newsletter REST registrations (named callbacks).
        remove_action('rest_api_init', 'register_newsletter_endpoint', 10);
        remove_action('rest_api_init', 'register_newsletter_export_endpoint', 10);
        remove_action('rest_api_init', 'register_newsletter_brevo_status_endpoint', 10);
        if (function_exists('dehub_newsletter_send_batch')) {
            remove_action('dehub_newsletter_send_batch', 'dehub_newsletter_send_batch', 10);
        }
        if (function_exists('dehub_newsletter_process_forward_queue')) {
            remove_action('dehub_newsletter_retry_forwards', 'dehub_newsletter_process_forward_queue', 10);
        }
        // Clear any legacy queued batch/forward cron so activation cannot
        // double-send. Plugin cron hook is dehub_nl2_dispatch (different).
        if (function_exists('wp_clear_scheduled_hook')) {
            wp_clear_scheduled_hook('dehub_newsletter_send_batch');
            wp_clear_scheduled_hook('dehub_newsletter_retry_forwards');
        }
    }

    /** One-click export: subscribers+prefs+suppressions+ledger. Admin only. */
    public static function handle_export()
    {
        if (!current_user_can('manage_options')) { wp_die('Forbidden'); }
        check_admin_referer('dehub_nl2_export');
        $format = isset($_GET['format']) ? sanitize_key(wp_unslash($_GET['format'])) : 'json';
        $data = self::export_data();
        $stamp = gmdate('Ymd-His');
        if ($format === 'csv') {
            header('Content-Type: text/csv; charset=UTF-8');
            header('Content-Disposition: attachment; filename="dehub-newsletter-subscribers-' . $stamp . '.csv"');
            $out = fopen('php://output', 'w');
            $rows = $data['subscribers'];
            if ($rows) {
                fputcsv($out, array_keys($rows[0]));
                foreach ($rows as $row) { fputcsv($out, $row); }
            }
            fclose($out);
            exit;
        }
        header('Content-Type: application/json; charset=UTF-8');
        header('Content-Disposition: attachment; filename="dehub-newsletter-export-' . $stamp . '.json"');
        echo wp_json_encode($data);
        exit;
    }

    public static function export_data()
    {
        global $wpdb;
        $tables = array(
            'subscribers' => Dehub_NL2_Schema::subscribers_table(),
            'candidates' => Dehub_NL2_Schema::candidates_table(),
            'queue' => Dehub_NL2_Schema::queue_table(),
            'send_ledger' => Dehub_NL2_Schema::ledger_table(),
            'suppressions' => Dehub_NL2_Schema::suppressions_table(),
        );
        $data = array(
            'exported_at' => gmdate('c'),
            'schema' => 'dehub-newsletter/1',
            'note' => 'Timestamps are ISO-8601 UTC in *_iso fields where present; topics is JSON text. Import 1:1 to Cloudflare D1 tables of same names.',
        );
        foreach ($tables as $key => $table) {
            $rows = $wpdb->get_results("SELECT * FROM {$table}", ARRAY_A);
            $data[$key] = is_array($rows) ? $rows : array();
        }
        return $data;
    }
}
