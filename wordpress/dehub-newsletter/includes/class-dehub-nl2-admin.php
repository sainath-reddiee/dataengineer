<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * wp-admin surface: per-post opt-in checkbox (default OFF), settings, and
 * the approval gate list. Slug dehub-nl2-newsletter never collides with the
 * legacy dehub-newsletter-subscribers page.
 */
class Dehub_NL2_Admin
{
    public static function register_hooks()
    {
        add_action('add_meta_boxes', array(__CLASS__, 'meta_box'));
        add_action('save_post_post', array(__CLASS__, 'save_meta_box'));
        add_action('admin_menu', array(__CLASS__, 'menu'));
        add_action('admin_notices', array(__CLASS__, 'legacy_page_notice'));
        add_action('admin_post_dehub_nl2_settings', array(__CLASS__, 'save_settings'));
        add_action('admin_post_dehub_nl2_gate', array(__CLASS__, 'gate_action'));
    }

    public static function meta_box()
    {
        add_meta_box(
            'dehub_nl2_opt_in',
            'Newsletter',
            array(__CLASS__, 'render_meta_box'),
            'post',
            'side',
            'default'
        );
    }

    public static function render_meta_box($post)
    {
        wp_nonce_field('dehub_nl2_opt_in', 'dehub_nl2_opt_in_nonce');
        $checked = get_post_meta($post->ID, Dehub_NL2_Candidates::OPT_IN_META, true) === '1';
        echo '<label><input type="checkbox" name="dehub_nl2_opt_in" value="1" '
            . checked($checked, true, false) . '> '
            . 'Create a newsletter candidate when this post is published</label>';
        echo '<p class="description">Default off. A candidate still needs approval '
            . 'before anything is emailed. Tag <code>no-newsletter</code> or category '
            . '<code>announcements</code> always excludes a post.</p>';
    }

    public static function save_meta_box($post_id)
    {
        if (!isset($_POST['dehub_nl2_opt_in_nonce'])
            || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['dehub_nl2_opt_in_nonce'])), 'dehub_nl2_opt_in')) {
            return;
        }
        if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) {
            return;
        }
        if (!current_user_can('edit_post', $post_id)) {
            return;
        }
        if (!empty($_POST['dehub_nl2_opt_in'])) {
            update_post_meta($post_id, Dehub_NL2_Candidates::OPT_IN_META, '1');
        } else {
            delete_post_meta($post_id, Dehub_NL2_Candidates::OPT_IN_META);
        }
    }

    public static function menu()
    {
        add_management_page(
            'Newsletter gate',
            'Newsletter gate',
            'manage_options',
            'dehub-nl2-newsletter',
            array(__CLASS__, 'page')
        );
    }

    /**
     * Correction banner on the legacy subscribers page only. That page is
     * theme code and still prints "Sending is live..." from the old
     * DEHUB_NEWSLETTER_MODE constant; the plugin superseded legacy
     * auto-send, so state the real mode here, above the stale line.
     * Legacy list/delete/export stay untouched.
     */
    public static function legacy_page_notice()
    {
        $screen = get_current_screen();
        if (!$screen || $screen->id !== 'tools_page_dehub-newsletter-subscribers') {
            return;
        }
        if (!current_user_can('manage_options')) {
            return;
        }
        $live = Dehub_NL2_Settings::is_live();
        echo '<div class="notice ' . ($live ? 'notice-warning' : 'notice-success') . '"><p><strong>'
            . esc_html($live
                ? 'Legacy auto-send superseded by DataEngineer Hub Newsletter plugin — mode LIVE, subscribers receive approved mail only.'
                : 'Legacy auto-send superseded by DataEngineer Hub Newsletter plugin — mode TEST, subscribers receive nothing.')
            . '</strong> The "Sending is live" line below is stale legacy wording and does not '
            . 'reflect the current mode. Manage mode and approvals in '
            . '<a href="' . esc_url(admin_url('tools.php?page=dehub-nl2-newsletter')) . '">Tools → Newsletter gate</a>.'
            . ' This page remains for subscriber list/delete/export.</p></div>';
    }

    public static function save_settings()
    {
        if (!current_user_can('manage_options')) {
            wp_die('Not allowed.');
        }
        check_admin_referer('dehub_nl2_settings');
        Dehub_NL2_Settings::update(array(
            'mode' => sanitize_key(wp_unslash($_POST['mode'] ?? 'test')),
            'from_name' => sanitize_text_field(wp_unslash($_POST['from_name'] ?? '')),
            'from_email' => sanitize_email(wp_unslash($_POST['from_email'] ?? '')),
            'reply_to' => sanitize_email(wp_unslash($_POST['reply_to'] ?? '')),
            'postal_address' => sanitize_textarea_field(wp_unslash($_POST['postal_address'] ?? '')),
        ));
        wp_safe_redirect(admin_url('tools.php?page=dehub-nl2-newsletter&saved=1'));
        exit;
    }

    public static function gate_action()
    {
        if (!current_user_can('manage_options')) {
            wp_die('Not allowed.');
        }
        check_admin_referer('dehub_nl2_gate');
        $id = (int) ($_POST['candidate_id'] ?? 0);
        $action = sanitize_key(wp_unslash($_POST['gate_action'] ?? ''));
        $result = null;
        if ($action === 'approve') {
            $result = Dehub_NL2_Candidates::approve($id, get_current_user_id());
        } elseif ($action === 'reject') {
            $result = Dehub_NL2_Candidates::reject($id, 'Rejected in wp-admin');
        }
        $notice = is_wp_error($result) ? $result->get_error_message() : 'Done: candidate ' . $id . ' is now ' . $result->status;
        wp_safe_redirect(admin_url('tools.php?page=dehub-nl2-newsletter&notice=' . rawurlencode($notice)));
        exit;
    }

    public static function page()
    {
        if (!current_user_can('manage_options')) {
            wp_die('Not allowed.');
        }
        global $wpdb;
        $settings = Dehub_NL2_Settings::all();
        $blocker = Dehub_NL2_Settings::send_blocker();
        echo '<div class="wrap"><h1>Newsletter gate</h1>';
        if (!empty($_GET['notice'])) {
            echo '<div class="notice notice-info"><p>' . esc_html(sanitize_text_field(wp_unslash($_GET['notice']))) . '</p></div>';
        }
        echo '<div class="notice ' . (Dehub_NL2_Settings::is_live() ? 'notice-warning' : 'notice-success') . '"><p><strong>MODE: ' . esc_html(Dehub_NL2_Settings::is_live() ? 'LIVE — subscribers receive approved mail' : 'TEST — admin only, subscribers receive nothing') . '</strong> · Legacy auto-send superseded by plugin. Change mode in Settings below.</p></div>';
        echo '<p>Mode: <strong>' . esc_html(Dehub_NL2_Settings::is_live() ? 'LIVE' : 'TEST (admin only)') . '</strong>'
            . ' · Sent today: ' . (int) Dehub_NL2_Dispatch::sent_today_count()
            . ' / ' . (int) $settings['daily_cap']
            . ' · Batch: ' . (int) $settings['batch_size']
            . ($blocker !== '' ? ' · <strong style="color:#b32d2e;">Send blocked: ' . esc_html($blocker) . '</strong>' : '')
            . '</p>';

        echo '<h2>Settings</h2><form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        wp_nonce_field('dehub_nl2_settings');
        echo '<input type="hidden" name="action" value="dehub_nl2_settings">';
        echo '<table class="form-table">';
        echo '<tr><th>Mode</th><td><select name="mode">'
            . '<option value="test"' . selected($settings['mode'], 'test', false) . '>test — admin only</option>'
            . '<option value="live"' . selected($settings['mode'], 'live', false) . '>live — subscribers</option>'
            . '</select></td></tr>';
        foreach (array('from_name' => 'From name', 'from_email' => 'From email (monitored)', 'reply_to' => 'Reply-To') as $key => $label) {
            echo '<tr><th>' . esc_html($label) . '</th><td><input type="text" class="regular-text" name="'
                . esc_attr($key) . '" value="' . esc_attr($settings[$key]) . '"></td></tr>';
        }
        echo '<tr><th>Postal address</th><td><textarea class="regular-text" rows="3" name="postal_address">'
            . esc_textarea($settings['postal_address']) . '</textarea>'
            . '<p class="description">Required before any send. Appears in every footer.</p></td></tr>';
        echo '</table>';
        submit_button('Save settings');
        echo '</form>';

        $candidates = $wpdb->get_results(
            'SELECT * FROM ' . Dehub_NL2_Schema::candidates_table() . ' ORDER BY id DESC LIMIT 50'
        );
        echo '<h2>Candidates</h2><table class="widefat striped"><thead><tr>'
            . '<th>ID</th><th>Type</th><th>Status</th><th>Item</th><th>Title</th>'
            . '<th>Segment</th><th>Created (IST)</th><th>Gate</th></tr></thead><tbody>';
        foreach ((array) $candidates as $candidate) {
            $segment = '';
            if ($candidate->status === 'pending_approval') {
                $counts = Dehub_NL2_Candidates::segment_counts($candidate);
                $segment = $counts['eligible'] . ' eligible ('
                    . $counts['by_frequency']['weekly_only'] . ' weekly-only, '
                    . $counts['by_frequency']['every_article'] . ' every-article, '
                    . $counts['by_frequency']['both'] . ' both; '
                    . $counts['held_by_cap'] . ' held by cap)';
            } elseif (!empty($candidate->segment_counts)) {
                $counts = json_decode($candidate->segment_counts, true);
                $segment = isset($counts['eligible']) ? $counts['eligible'] . ' eligible at approval' : '';
            }
            echo '<tr><td>' . (int) $candidate->id . '</td>'
                . '<td>' . esc_html($candidate->type) . '</td>'
                . '<td>' . esc_html($candidate->status)
                . (!empty($candidate->block_reason) ? '<br><small>' . esc_html($candidate->block_reason) . '</small>' : '')
                . '</td>'
                . '<td><code>' . esc_html($candidate->item_key) . '</code></td>'
                . '<td>' . esc_html($candidate->title) . '</td>'
                . '<td>' . esc_html($segment) . '</td>'
                . '<td>' . esc_html($candidate->created_at) . '</td><td>';
            if ($candidate->status === 'pending_approval') {
                echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" style="display:inline;">';
                wp_nonce_field('dehub_nl2_gate');
                echo '<input type="hidden" name="action" value="dehub_nl2_gate">'
                    . '<input type="hidden" name="candidate_id" value="' . (int) $candidate->id . '">'
                    . '<button class="button button-primary" name="gate_action" value="approve">Approve</button> '
                    . '<button class="button" name="gate_action" value="reject">Reject</button></form>';
            }
            echo '</td></tr>';
        }
        echo '</tbody></table>';
        $export = wp_nonce_url(admin_url('admin-post.php?action=dehub_nl2_export'), 'dehub_nl2_export');
        echo '<h2>Export (portability)</h2><p>One-click export of subscribers, preferences, suppressions and send ledger for backup or Cloudflare D1 migration. Personal data — store privately.</p><p><a class="button" href="' . esc_url($export . '&format=json') . '">Download JSON (all tables)</a> <a class="button" href="' . esc_url($export . '&format=csv') . '">Download subscribers CSV</a></p></div>';
    }
}
