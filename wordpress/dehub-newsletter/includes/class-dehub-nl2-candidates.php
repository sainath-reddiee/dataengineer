<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Candidates and the approval gate. Nothing is emailed because a post was
 * published: publishing an opted-in post only creates a candidate in
 * pending_approval. A human (or the authenticated seed) must approve it,
 * approval runs the placeholder scan + segment count, and only then is a
 * queue built. Rejection is final for that item_key.
 */
class Dehub_NL2_Candidates
{
    const OPT_IN_META = '_dehub_nl2_opt_in';

    /** Allowed status transitions. Anything else is refused. */
    const TRANSITIONS = array(
        'draft' => array('pending_approval', 'rejected'),
        'pending_approval' => array('approved', 'rejected', 'friday_only', 'blocked', 'expired'),
        'blocked' => array('pending_approval', 'rejected', 'expired'),
        'approved' => array('queued', 'coalesced', 'friday_only', 'rejected', 'blocked'),
        'queued' => array('sending', 'blocked'),
        'sending' => array('sent', 'blocked'),
        'friday_only' => array('expired'), // consumed by Friday assembly payload
        'coalesced' => array(),            // rides inside the lead article email
        'sent' => array(),
        'rejected' => array(),
        'expired' => array(),
    );

    public static function register_hooks()
    {
        add_action('transition_post_status', array(__CLASS__, 'on_post_transition'), 10, 3);
    }

    // ------------------------------------------------------------------
    // Candidate creation: opt-in on publish
    // ------------------------------------------------------------------

    /**
     * Opt-in is per post (meta checkbox, default OFF). Excluded always:
     * 'no-newsletter' tag, 'announcements' category, bulk edits, imports,
     * and backfill (post dated more than 48h before it is published —
     * archive migrations must never become a mail blast).
     */
    public static function on_post_transition($new_status, $old_status, $post)
    {
        if ($new_status !== 'publish' || $old_status === 'publish' || !$post) {
            return;
        }
        if ($post->post_type !== 'post' || wp_is_post_revision($post->ID) || wp_is_post_autosave($post->ID)) {
            return;
        }
        if (defined('WP_IMPORTING') && WP_IMPORTING) {
            return;
        }
        if (!empty($_REQUEST['bulk_edit'])) { // phpcs:ignore WordPress.Security.NonceVerification
            return;
        }
        if (get_post_meta($post->ID, self::OPT_IN_META, true) !== '1') {
            return; // default off: no checkbox, no candidate
        }
        if (has_tag('no-newsletter', $post) || has_category('announcements', $post)) {
            return;
        }
        $post_time = strtotime($post->post_date_gmt . ' UTC');
        if ($post_time && $post_time < time() - 48 * HOUR_IN_SECONDS) {
            return; // backfill / archive publish
        }
        self::create_from_post($post);
    }

    public static function topics_from_post($post)
    {
        $names = array();
        foreach (array_merge((array) get_the_tags($post->ID), (array) get_the_category($post->ID)) as $term) {
            if ($term && isset($term->slug)) {
                $names[] = $term->slug;
            }
        }
        return Dehub_NL2_Policy::normalize_topics($names);
    }

    /**
     * Derivable payload defaults (Phase 1 G9): shelf/hub URLs and honest
     * house-fill sponsor copy that are true for every issue. Counts,
     * takeaways, figures, practice questions and per-item E copy are
     * editorial and deliberately NOT defaulted — the placeholder scan
     * blocks approval until they are supplied, never faked.
     */
    public static function payload_defaults($type)
    {
        $site = Dehub_NL2_Settings::public_site();
        $house = array(
            'sponsor_headline' => 'From the Hub: tools that run in your browser',
            'sponsor_body' => 'House note, not a paid sponsor. The DE tools run client-side, free.',
            'sponsor_cta' => 'Browse the tools', 'sponsor_link_text' => 'Browse the tools',
            'sponsor_url' => $site . '/tools/',
        );
        if ($type === 'weekly') {
            return array_merge($house, array(
                'tools_url' => $site . '/tools/',
                'dictionary_url' => $site . '/technical-dictionary/',
                'skills_url' => 'https://stackpile.dev/skills',
                'practice_url' => $site . '/practice/',
                'practice_question_url' => $site . '/practice/',
                'archive_url' => $site . '/weekly/',
                'forward_url' => $site . '/newsletter/',
            ));
        }
        return array_merge($house, array(
            'tool_title' => 'DE tools that run in your browser',
            'tool_description' => 'Calculators and playgrounds for the stack in this guide, client-side and free.',
            'tool_url' => $site . '/tools/',
            'skill_title' => 'DE agent skills',
            'skill_url' => 'https://stackpile.dev/skills',
            'practice_url' => $site . '/practice/',
            'practice_track_url' => $site . '/practice/',
        ));
    }

    /** Reading time from real word count (~200 wpm, minimum 1). */
    private static function reading_time($post)
    {
        $words = str_word_count(wp_strip_all_tags(strip_shortcodes((string) $post->post_content)));
        return max(1, (int) ceil($words / 200)) . ' min';
    }

    public static function create_from_post($post)
    {
        $slug = $post->post_name;
        $title = html_entity_decode(wp_strip_all_tags(get_the_title($post)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $summary = html_entity_decode(
            wp_strip_all_tags(has_excerpt($post) ? $post->post_excerpt : wp_trim_words(wp_strip_all_tags(strip_shortcodes($post->post_content)), 60)),
            ENT_QUOTES | ENT_HTML5,
            'UTF-8'
        );
        $topics = self::topics_from_post($post);
        // Payload starts deliberately incomplete (takeaways, counts, sponsor
        // house-fill are editorial). The placeholder scan at approval blocks
        // until the seed/editor completes it — that is the gate working.
        $vars = array_merge(self::payload_defaults('article'), array(
            'article_title' => $title,
            'article_title_short' => $title,
            'article_intro' => $summary,
            'article_tldr' => $summary,
            'article_url' => Dehub_NL2_Settings::public_site() . '/articles/' . $slug . '/', // SSG canonical
            'article_label' => 'New guide',
            'campaign' => 'article-' . $slug,
            'publish_date' => Dehub_NL2_Settings::now_ist()->format('D j M Y'),
            'version_tag' => 'v' . Dehub_NL2_Settings::now_ist()->format('Y.m.d'),
            'topic_1' => isset($topics[0]) ? ucfirst($topics[0]) : 'Data engineering',
            'topic_2' => isset($topics[1]) ? ucfirst($topics[1]) : 'Guide',
            'reading_time' => self::reading_time($post),
            'practice_track' => isset($topics[0]) ? ucfirst($topics[0]) : 'Data engineering',
            'practice_topic' => isset($topics[1]) ? ucfirst($topics[1]) : 'Guide',
        ));
        // Related guides from real recent posts (never invented): title,
        // canonical URL, excerpt and reading time per post. Fewer than 3
        // available leaves the rest unresolved and scan-blocked.
        $related = get_posts(array(
            'post_type' => 'post', 'post_status' => 'publish',
            'posts_per_page' => 3, 'post__not_in' => array((int) $post->ID),
            'orderby' => 'date', 'order' => 'DESC',
        ));
        foreach ((array) $related as $i => $rel) {
            $n = $i + 1;
            $vars['related_' . $n . '_label'] = 'Guide';
            $vars['related_' . $n . '_reading_time'] = self::reading_time($rel);
            $vars['related_' . $n . '_title'] = html_entity_decode(wp_strip_all_tags(get_the_title($rel)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $vars['related_' . $n . '_description'] = html_entity_decode(
                wp_strip_all_tags(has_excerpt($rel) ? $rel->post_excerpt : wp_trim_words(wp_strip_all_tags(strip_shortcodes($rel->post_content)), 24)),
                ENT_QUOTES | ENT_HTML5, 'UTF-8'
            );
            $vars['related_' . $n . '_url'] = Dehub_NL2_Settings::public_site() . '/articles/' . $rel->post_name . '/';
        }
        return self::create(array(
            'type' => 'article',
            'item_key' => 'article-' . $slug,
            'post_id' => (int) $post->ID,
            'title' => $title,
            'subject' => 'New guide: ' . $title,
            'topics' => $topics,
            'payload' => $vars,
            'source' => 'post_opt_in',
        ));
    }

    /**
     * Create a candidate (seed registration and post opt-in share this).
     * item_key+type is unique: re-registering the same item returns the
     * existing candidate instead of a duplicate that could double-send.
     */
    public static function create(array $data)
    {
        global $wpdb;
        $type = sanitize_key($data['type'] ?? '');
        if (!in_array($type, array('weekly', 'article'), true)) {
            return new WP_Error('dehub_nl2_type', 'Candidate type must be weekly or article', array('status' => 400));
        }
        $item_key = sanitize_text_field($data['item_key'] ?? '');
        if ($item_key === '') {
            return new WP_Error('dehub_nl2_item_key', 'item_key is required', array('status' => 400));
        }
        $existing = self::get_by_item_key($item_key, $type);
        if ($existing) {
            return $existing;
        }
        $payload = isset($data['payload']) && is_array($data['payload']) ? $data['payload'] : array();
        $url_error = Dehub_NL2_Renderer::validate_payload_urls($payload);
        if ($url_error !== '') {
            return new WP_Error('dehub_nl2_payload', $url_error, array('status' => 400));
        }
        $wpdb->insert(Dehub_NL2_Schema::candidates_table(), array(
            'type' => $type,
            'status' => 'pending_approval',
            'item_key' => $item_key,
            'post_id' => isset($data['post_id']) ? (int) $data['post_id'] : null,
            'title' => substr(sanitize_text_field($data['title'] ?? ''), 0, 255),
            'subject' => substr(sanitize_text_field($data['subject'] ?? ''), 0, 255),
            'preheader' => substr(sanitize_text_field($data['preheader'] ?? ($payload['preheader'] ?? '')), 0, 160),
            'topics' => wp_json_encode(Dehub_NL2_Policy::normalize_topics($data['topics'] ?? array())),
            'payload' => wp_json_encode($payload),
            'source' => sanitize_key($data['source'] ?? 'seed'),
            'created_by' => get_current_user_id() ?: null,
            'created_at' => Dehub_NL2_Settings::mysql_ist(),
            'updated_at' => Dehub_NL2_Settings::mysql_ist(),
        ));
        if (!$wpdb->insert_id) {
            return new WP_Error('dehub_nl2_insert', 'Candidate insert failed: ' . $wpdb->last_error, array('status' => 500));
        }
        return self::get((int) $wpdb->insert_id);
    }

    public static function get($id)
    {
        global $wpdb;
        return $wpdb->get_row($wpdb->prepare(
            'SELECT * FROM ' . Dehub_NL2_Schema::candidates_table() . ' WHERE id = %d',
            (int) $id
        ));
    }

    public static function get_by_item_key($item_key, $type)
    {
        global $wpdb;
        return $wpdb->get_row($wpdb->prepare(
            'SELECT * FROM ' . Dehub_NL2_Schema::candidates_table() . ' WHERE item_key = %s AND type = %s',
            $item_key,
            $type
        ));
    }

    public static function payload_of($candidate)
    {
        $payload = json_decode((string) $candidate->payload, true);
        return is_array($payload) ? $payload : array();
    }

    /** Merge editorial variables into a not-yet-approved candidate. */
    public static function update_payload($id, array $vars, $subject = null, $preheader = null)
    {
        global $wpdb;
        $candidate = self::get($id);
        if (!$candidate) {
            return new WP_Error('dehub_nl2_not_found', 'Candidate not found', array('status' => 404));
        }
        if (!in_array($candidate->status, array('draft', 'pending_approval', 'blocked'), true)) {
            return new WP_Error('dehub_nl2_state', 'Payload can only change before approval (now: ' . $candidate->status . ')', array('status' => 409));
        }
        $payload = array_merge(self::payload_of($candidate), $vars);
        $url_error = Dehub_NL2_Renderer::validate_payload_urls($payload);
        if ($url_error !== '') {
            return new WP_Error('dehub_nl2_payload', $url_error, array('status' => 400));
        }
        $update = array(
            'payload' => wp_json_encode($payload),
            'status' => 'pending_approval',
            'block_reason' => null,
            'updated_at' => Dehub_NL2_Settings::mysql_ist(),
        );
        if ($subject !== null) {
            $update['subject'] = substr(sanitize_text_field($subject), 0, 255);
        }
        if ($preheader !== null) {
            $update['preheader'] = substr(sanitize_text_field($preheader), 0, 160);
        }
        $wpdb->update(Dehub_NL2_Schema::candidates_table(), $update, array('id' => (int) $id));
        return self::get($id);
    }

    // ------------------------------------------------------------------
    // Gate state machine
    // ------------------------------------------------------------------

    public static function transition($candidate, $to, array $extra = array())
    {
        global $wpdb;
        $from = $candidate->status;
        $allowed = self::TRANSITIONS[$from] ?? array();
        if (!in_array($to, $allowed, true)) {
            return new WP_Error(
                'dehub_nl2_transition',
                "Candidate {$candidate->id}: {$from} -> {$to} is not an allowed transition",
                array('status' => 409)
            );
        }
        $update = array_merge($extra, array(
            'status' => $to,
            'updated_at' => Dehub_NL2_Settings::mysql_ist(),
        ));
        $wpdb->update(Dehub_NL2_Schema::candidates_table(), $update, array('id' => (int) $candidate->id));
        return self::get((int) $candidate->id);
    }

    public static function reject($id, $reason = '')
    {
        $candidate = self::get($id);
        if (!$candidate) {
            return new WP_Error('dehub_nl2_not_found', 'Candidate not found', array('status' => 404));
        }
        return self::transition($candidate, 'rejected', array(
            'block_reason' => $reason !== '' ? substr($reason, 0, 255) : null,
        ));
    }

    /**
     * Segment counts for the approval screen: who WOULD receive this,
     * split by frequency, plus how many are held back by caps right now.
     * Weekly-only subscribers are never counted for an article candidate.
     */
    public static function segment_counts($candidate)
    {
        global $wpdb;
        $subs = Dehub_NL2_Schema::subscribers_table();
        $rows = $wpdb->get_results(
            "SELECT id, email, frequency, topics, status, suppressed_at, token, first_name
             FROM {$subs} WHERE status = 'active' AND suppressed_at IS NULL"
        );
        $counts = array(
            'active_total' => count((array) $rows),
            'eligible' => 0,
            'eligible_now' => 0,
            'held_by_cap' => 0,
            'by_frequency' => array('weekly_only' => 0, 'every_article' => 0, 'both' => 0),
            'excluded_frequency' => 0,
            'excluded_topics' => 0,
            'excluded_suppressed' => 0,
        );
        foreach ((array) $rows as $row) {
            $reason = Dehub_NL2_Policy::eligibility($row, $candidate, false);
            if ($reason === 'frequency') {
                $counts['excluded_frequency']++;
                continue;
            }
            if ($reason === 'topics') {
                $counts['excluded_topics']++;
                continue;
            }
            if ($reason !== '') {
                $counts['excluded_suppressed']++;
                continue;
            }
            $counts['eligible']++;
            $counts['by_frequency'][Dehub_NL2_Policy::normalize_frequency($row->frequency)]++;
            if (Dehub_NL2_Policy::cap_blocker((int) $row->id) === '') {
                $counts['eligible_now']++;
            } else {
                $counts['held_by_cap']++;
            }
        }
        return $counts;
    }

    /**
     * Approve: the gate. Order matters and every step can block:
     *  1. state must be pending_approval
     *  2. postal/from options must be set
     *  3. rendered preview (admin as stand-in subscriber) must pass the
     *     placeholder scan
     *  4. article burst rule: 6th+ article item this week -> friday_only
     *  5. coalescing: an article approved within 4h of an earlier queued
     *     article rides inside that email instead of sending its own
     *  6. otherwise build the queue (eligible subscribers only) and move
     *     to queued with a scheduled time outside quiet hours
     */
    public static function approve($id, $approved_by = 0)
    {
        global $wpdb;
        $candidate = self::get($id);
        if (!$candidate) {
            return new WP_Error('dehub_nl2_not_found', 'Candidate not found', array('status' => 404));
        }
        if ($candidate->status !== 'pending_approval') {
            return new WP_Error('dehub_nl2_state', 'Only pending_approval candidates can be approved (now: ' . $candidate->status . ')', array('status' => 409));
        }
        $blocker = Dehub_NL2_Settings::send_blocker();
        if ($blocker !== '') {
            self::transition($candidate, 'blocked', array('block_reason' => $blocker));
            return new WP_Error('dehub_nl2_blocked', 'Send blocked: ' . $blocker, array('status' => 422));
        }
        // Approval render uses a seed test1. token so any preview copy of
        // this render carries working no-write footer links (G13), never a
        // real subscriber token and never a dead preview-token.
        $preview_subscriber = (object) array(
            'id' => 0,
            'email' => get_option('admin_email'),
            'first_name' => '',
            'token' => Dehub_NL2_Dispatch::make_test_token((string) get_option('admin_email'), $candidate->type),
            'frequency' => 'both',
            'topics' => '[]',
            'status' => 'active',
            'suppressed_at' => null,
            'is_test' => true,
        );
        $rendered = Dehub_NL2_Renderer::render(
            $candidate->type,
            self::payload_of($candidate),
            $preview_subscriber,
            $candidate->subject,
            $candidate->preheader,
            array(),
            array('candidate_id' => (int) $candidate->id)
        );
        if (is_wp_error($rendered)) {
            self::transition($candidate, 'blocked', array('block_reason' => $rendered->get_error_message()));
            return new WP_Error('dehub_nl2_blocked', 'Placeholder scan blocked approval: ' . $rendered->get_error_message(), array('status' => 422));
        }

        $counts = self::segment_counts($candidate);
        $now = Dehub_NL2_Settings::now_ist();
        $approved = self::transition($candidate, 'approved', array(
            'approved_by' => $approved_by ?: (get_current_user_id() ?: null),
            'approved_at' => Dehub_NL2_Settings::mysql_ist($now),
            'segment_counts' => wp_json_encode($counts),
            'block_reason' => null,
        ));
        if (is_wp_error($approved)) {
            return $approved;
        }
        $candidate = $approved;

        if ($candidate->type === 'article' && Dehub_NL2_Policy::should_roll_to_friday()) {
            // Note: this candidate is already counted as approved, so the
            // threshold check is >=6 committed including itself. Roll back
            // its own count: roll only when 5 OTHERS preceded it.
            if (Dehub_NL2_Policy::article_items_this_week() > Dehub_NL2_Policy::FRIDAY_THRESHOLD) {
                return self::transition($candidate, 'friday_only', array(
                    'block_reason' => 'More than 5 article items this week; rolled into Friday Weekly',
                ));
            }
        }

        if ($candidate->type === 'article') {
            $lead = self::coalesce_lead($candidate, $now);
            if ($lead) {
                $lead_payload = self::payload_of($lead);
                $also = isset($lead_payload['_also_items']) && is_array($lead_payload['_also_items'])
                    ? $lead_payload['_also_items'] : array();
                $vars = self::payload_of($candidate);
                $also[] = array(
                    'item_key' => $candidate->item_key,
                    'title' => $candidate->title,
                    'url' => $vars['article_url'] ?? '',
                );
                $lead_payload['_also_items'] = $also;
                $wpdb->update(
                    Dehub_NL2_Schema::candidates_table(),
                    array('payload' => wp_json_encode($lead_payload), 'updated_at' => Dehub_NL2_Settings::mysql_ist()),
                    array('id' => (int) $lead->id)
                );
                return self::transition($candidate, 'coalesced', array(
                    'block_reason' => 'Coalesced into candidate ' . $lead->id . ' (approved within 4 hours)',
                ));
            }
        }

        // 20-minute delay lets the static deploy finish so links work when
        // the email lands; quiet hours push further if needed.
        $scheduled = Dehub_NL2_Settings::next_allowed_time($now->modify('+20 minutes'));
        $queued_rows = self::build_queue($candidate, $scheduled);
        $result = self::transition($candidate, 'queued', array(
            'scheduled_for' => Dehub_NL2_Settings::mysql_ist($scheduled),
        ));
        if (!is_wp_error($result)) {
            $result->queued_rows = $queued_rows;
            $result->segment_counts_decoded = $counts;
        }
        return $result;
    }

    /** Earlier article candidate still queued/sending within the 4h window. */
    private static function coalesce_lead($candidate, DateTimeImmutable $now)
    {
        global $wpdb;
        $window_start = Dehub_NL2_Settings::mysql_ist($now->modify('-' . Dehub_NL2_Policy::COALESCE_HOURS . ' hours'));
        return $wpdb->get_row($wpdb->prepare(
            'SELECT * FROM ' . Dehub_NL2_Schema::candidates_table() . "
             WHERE type = 'article' AND id != %d
               AND status IN ('approved','queued')
               AND approved_at >= %s
             ORDER BY approved_at ASC LIMIT 1",
            (int) $candidate->id,
            $window_start
        ));
    }

    /**
     * Insert one pending queue row per currently-eligible subscriber.
     * INSERT IGNORE + the unique key make re-runs harmless. Dispatch
     * re-checks eligibility, so a row created here is not a promise.
     */
    public static function build_queue($candidate, DateTimeImmutable $scheduled)
    {
        global $wpdb;
        $subs = Dehub_NL2_Schema::subscribers_table();
        $rows = $wpdb->get_results(
            "SELECT id, email, frequency, topics, status, suppressed_at, token, first_name
             FROM {$subs} WHERE status = 'active' AND suppressed_at IS NULL"
        );
        $inserted = 0;
        foreach ((array) $rows as $row) {
            if (Dehub_NL2_Policy::eligibility($row, $candidate, false) !== '') {
                continue;
            }
            $wpdb->query($wpdb->prepare(
                'INSERT IGNORE INTO ' . Dehub_NL2_Schema::queue_table() .
                ' (candidate_id, subscriber_id, item_key, type, status, scheduled_for, created_at)
                 VALUES (%d, %d, %s, %s, %s, %s, %s)',
                (int) $candidate->id,
                (int) $row->id,
                $candidate->item_key,
                $candidate->type,
                'pending',
                Dehub_NL2_Settings::mysql_ist($scheduled),
                Dehub_NL2_Settings::mysql_ist()
            ));
            $inserted += (int) $wpdb->rows_affected;
        }
        return $inserted;
    }

    // ------------------------------------------------------------------
    // Friday assembly
    // ------------------------------------------------------------------

    /**
     * Assemble this Friday's Weekly candidate from the week's friday_only
     * items plus opted-in published posts (max 6, min 3 — below 3 the week
     * is skipped, per the E template rules). Assembly only CREATES a
     * pending_approval candidate; the gate still applies, editorial
     * variables (cover, takes, counts, sponsor) still must be supplied.
     */
    public static function assemble_friday(DateTimeImmutable $friday = null)
    {
        global $wpdb;
        $friday = $friday ?: Dehub_NL2_Settings::now_ist();
        $date_key = $friday->format('Y-m-d');
        $existing = self::get_by_item_key('weekly-' . $date_key, 'weekly');
        if ($existing) {
            return $existing;
        }
        $week_start = $friday->modify('monday this week')->setTime(0, 0, 0)->format('Y-m-d H:i:s');
        $rolled = $wpdb->get_results($wpdb->prepare(
            'SELECT * FROM ' . Dehub_NL2_Schema::candidates_table() . "
             WHERE type = 'article' AND status = 'friday_only' AND created_at >= %s
             ORDER BY created_at ASC LIMIT 6",
            $week_start
        ));
        $items = array();
        foreach ((array) $rolled as $row) {
            $vars = self::payload_of($row);
            $items[] = array('title' => $row->title, 'url' => $vars['article_url'] ?? '', 'item_key' => $row->item_key);
        }
        if (count($items) < 6) {
            $posts = get_posts(array(
                'post_type' => 'post',
                'post_status' => 'publish',
                'posts_per_page' => 6 - count($items),
                'date_query' => array(array('after' => $week_start, 'inclusive' => true)),
                'meta_query' => array(array('key' => self::OPT_IN_META, 'value' => '1')),
                'tag__not_in' => array(),
                'orderby' => 'date',
                'order' => 'DESC',
            ));
            foreach ((array) $posts as $post) {
                if (has_tag('no-newsletter', $post) || has_category('announcements', $post)) {
                    continue;
                }
                $items[] = array(
                    'title' => html_entity_decode(wp_strip_all_tags(get_the_title($post)), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                    'url' => Dehub_NL2_Settings::public_site() . '/articles/' . $post->post_name . '/',
                    'item_key' => 'article-' . $post->post_name,
                );
            }
        }
        if (count($items) < 3) {
            return new WP_Error('dehub_nl2_friday_skip', 'Only ' . count($items) . ' items this week; below the 3-item minimum, week skipped');
        }
        $issue = (int) Dehub_NL2_Settings::get('issue_number') + 1;
        $vars = array_merge(self::payload_defaults('weekly'), array(
            'issue_number' => (string) $issue,
            'issue_date' => $friday->format('D j M Y'),
            'campaign' => 'weekly-' . $date_key,
            '_items' => $items,
        ));
        foreach (array_slice($items, 0, 6) as $i => $item) {
            $vars['item_' . ($i + 1) . '_url'] = $item['url'];
        }
        $candidate = self::create(array(
            'type' => 'weekly',
            'item_key' => 'weekly-' . $date_key,
            'title' => 'Data Stack Weekly No. ' . $issue,
            'subject' => 'Data Stack Weekly No. ' . $issue,
            'topics' => array(),
            'payload' => $vars,
            'source' => 'friday_assembly',
        ));
        if (!is_wp_error($candidate)) {
            Dehub_NL2_Settings::update(array('issue_number' => $issue));
        }
        return $candidate;
    }
}
