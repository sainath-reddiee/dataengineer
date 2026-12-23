<?php
/**
 * COMPLETE FINAL functions.php for DataEngineer Hub
 * All functionality preserved with auto-categorization meta boxes RESTORED
 * This is the complete working version - replace your entire functions.php with this
 */

// ============================================================================
// CORS HANDLING
// ============================================================================

function dehub_cors_allowed_origin() {
    $origin = isset($_SERVER['HTTP_ORIGIN']) ? trim((string) $_SERVER['HTTP_ORIGIN']) : '';
    if ($origin === '') {
        return '';
    }

    $allowed = [
        'https://dataengineerhub.blog',
        'https://www.dataengineerhub.blog',
        'https://app.dataengineerhub.blog',
        'http://localhost:3000',
        'http://localhost:5173',
        'http://127.0.0.1:3000',
        'http://127.0.0.1:5173',
    ];
    if (in_array($origin, $allowed, true)) {
        return $origin;
    }

    // Any localhost port only on a local WordPress, never in production.
    if (function_exists('wp_get_environment_type') && wp_get_environment_type() === 'local'
        && preg_match('#^https?://(localhost|127\.0\.0\.1)(:\d+)?$#', $origin)) {
        return $origin;
    }

    return '';
}

// CORS applies to the REST API only. wp-admin, admin-ajax and wp-login must
// never be readable cross-origin.
function dehub_is_rest_request_uri() {
    $uri = isset($_SERVER['REQUEST_URI']) ? (string) $_SERVER['REQUEST_URI'] : '';
    return strpos($uri, '/wp-json/') !== false || isset($_GET['rest_route']);
}

function dehub_send_cors_headers($exit_on_options = true) {
    if (headers_sent()) {
        if ($exit_on_options && (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS')) {
            status_header(204);
            exit;
        }
        return;
    }

    $origin = dehub_cors_allowed_origin();
    // No Allow-Credentials: the site never sends WordPress cookies
    // cross-origin (admin calls use an Application Password header), and
    // credentialed CORS would let any script on the public site act as a
    // logged-in WordPress user.
    if ($origin) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
    }

    header('Access-Control-Allow-Methods: GET, POST, OPTIONS, PUT, PATCH, DELETE');
    header('Access-Control-Allow-Headers: Authorization, Content-Type, X-WP-Nonce, X-Requested-With, Cache-Control, Pragma');
    header('Access-Control-Max-Age: 86400');
    header('Access-Control-Expose-Headers: X-WP-Total, X-WP-TotalPages');

    if ($exit_on_options && (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS')) {
        status_header(204);
        exit;
    }
}

function handle_cors_requests() {
    if (dehub_is_rest_request_uri()) {
        dehub_send_cors_headers(true);
    }
}

// WordPress core's rest_send_cors_headers() adds Allow-Credentials on every
// REST response; drop it after core runs (priority 10).
add_filter('rest_pre_serve_request', function ($served) {
    if (!headers_sent()) {
        header_remove('Access-Control-Allow-Credentials');
    }
    return $served;
}, 100);

remove_action('init', 'handle_cors_requests');
add_action('init', 'handle_cors_requests', 1);
add_filter('rest_pre_serve_request', function ($served) {
    dehub_send_cors_headers(false);
    return $served;
}, 0);
add_filter('rest_allowed_cors_headers', function ($headers) {
    return array_values(array_unique(array_merge((array) $headers, [
        'Authorization',
        'Content-Type',
        'X-WP-Nonce',
        'X-Requested-With',
        'Cache-Control',
        'Pragma',
    ])));
});

// LiteSpeed caches these public dehub/v1 GET routes and serves one shared
// copy across origins; a copy first generated without an Origin header has
// no Access-Control-Allow-Origin, so the browser blocks it as a CORS
// failure (verified live 23 Dec 2026: bare /contributors and
// /newsletter/stats were cache hits with no ACAO). Same fix as the
// checkout GET routes below: opt out of the page cache, and make any
// copy that is cached valid for any origin. Both routes are public and
// anonymous-only here — an authenticated request (contributors can then
// include emails) keeps the origin allowlist above, never '*'.
function dehub_public_cached_get_routes() {
    return ['/dehub/v1/contributors', '/dehub/v1/newsletter/stats'];
}
add_filter('rest_pre_dispatch', function ($result, $server, $request) {
    if ($request->get_method() === 'GET'
        && in_array($request->get_route(), dehub_public_cached_get_routes(), true)) {
        do_action('litespeed_control_set_nocache', 'dehub public GET is per-origin');
        if (!defined('DONOTCACHEPAGE')) {
            define('DONOTCACHEPAGE', true);
        }
    }
    return $result;
}, 10, 3);
add_filter('rest_pre_serve_request', function ($served, $result, $request) {
    if ($request->get_method() === 'GET'
        && in_array($request->get_route(), dehub_public_cached_get_routes(), true)
        && !is_user_logged_in()
        && empty($_SERVER['HTTP_AUTHORIZATION'])
        && !headers_sent()) {
        header('Access-Control-Allow-Origin: *', true);
        header_remove('Access-Control-Allow-Credentials');
    }
    return $served;
}, 99, 3); // after core's rest_send_cors_headers (10)

// ============================================================================
// GUEST AUTHOR MANAGEMENT SYSTEM (No WP User Accounts Required)
// ============================================================================

/**
 * Get all guest authors stored in 'dehub_guest_authors' option
 */
function dehub_get_guest_authors() {
    $authors = get_option('dehub_guest_authors', []);
    if (!is_array($authors)) {
        return [];
    }
    return array_values($authors);
}

/**
 * Get a single guest author by ID or slug
 */
function dehub_get_guest_author_by($field, $value) {
    $authors = dehub_get_guest_authors();
    foreach ($authors as $author) {
        if (isset($author[$field]) && $author[$field] === $value) {
            return $author;
        }
    }
    return null;
}

/**
 * Save or update a guest author profile in 'dehub_guest_authors' option
 */
function dehub_save_guest_author($data) {
    $authors = get_option('dehub_guest_authors', []);
    if (!is_array($authors)) {
        $authors = [];
    }

    $id = !empty($data['id']) ? sanitize_text_field($data['id']) : 'guest_' . uniqid();
    $name = !empty($data['name']) ? sanitize_text_field($data['name']) : 'Guest Contributor';
    $slug = !empty($data['slug']) ? sanitize_title($data['slug']) : sanitize_title($name);

    $profile = [
        'id'          => $id,
        'name'        => $name,
        'slug'        => $slug,
        'description' => !empty($data['description']) ? wp_kses_post($data['description']) : (!empty($data['bio']) ? wp_kses_post($data['bio']) : ''),
        'url'         => !empty($data['url']) ? esc_url_raw($data['url']) : (!empty($data['website']) ? esc_url_raw($data['website']) : ''),
        'email'       => !empty($data['email']) ? sanitize_email($data['email']) : '',
        'avatar_urls' => [
            '24' => !empty($data['avatar_url']) ? esc_url_raw($data['avatar_url']) : '',
            '48' => !empty($data['avatar_url']) ? esc_url_raw($data['avatar_url']) : '',
            '96' => !empty($data['avatar_url']) ? esc_url_raw($data['avatar_url']) : '',
        ],
        'meta'        => [
            'linkedin_url'      => !empty($data['linkedin_url']) ? esc_url_raw($data['linkedin_url']) : (!empty($data['linkedin']) ? esc_url_raw($data['linkedin']) : ''),
            'twitter_url'       => !empty($data['twitter_url']) ? esc_url_raw($data['twitter_url']) : (!empty($data['twitter']) ? esc_url_raw($data['twitter']) : ''),
            'job_title'         => !empty($data['job_title']) ? sanitize_text_field($data['job_title']) : (!empty($data['jobTitle']) ? sanitize_text_field($data['jobTitle']) : 'Guest Contributor'),
            'github_url'        => !empty($data['github_url']) ? esc_url_raw($data['github_url']) : (!empty($data['github']) ? esc_url_raw($data['github']) : ''),
            'author_avatar_url' => !empty($data['avatar_url']) ? esc_url_raw($data['avatar_url']) : (!empty($data['avatarUrl']) ? esc_url_raw($data['avatarUrl']) : ''),
        ],
        'is_guest'    => true,
        'updated_at'  => time(),
    ];

    $authors[$id] = $profile;
    update_option('dehub_guest_authors', $authors);
    return $profile;
}

/**
 * Delete a guest author from 'dehub_guest_authors' option
 */
function dehub_delete_guest_author($id) {
    $authors = get_option('dehub_guest_authors', []);
    if (is_array($authors) && isset($authors[$id])) {
        unset($authors[$id]);
        update_option('dehub_guest_authors', $authors);
        return true;
    }
    return false;
}

function dehub_rest_delete_guest_author($request) {
    $id = sanitize_text_field((string) $request['id']);
    $deleted = dehub_delete_guest_author($id);
    return rest_ensure_response(['success' => $deleted]);
}

/**
 * Upload an author headshot into the Media Library and return its URL.
 * JPEG, PNG or WebP only, 2 MB max, and the bytes must decode as an image.
 */
function dehub_rest_upload_author_avatar($request) {
    $files = $request->get_file_params();
    $file  = isset($files['file']) ? $files['file'] : null;

    if (!$file || !empty($file['error']) || empty($file['tmp_name'])) {
        return new WP_Error('dehub_no_file', 'No image received. Choose a JPEG, PNG or WebP file.', ['status' => 400]);
    }
    if ((int) $file['size'] > 2 * 1024 * 1024) {
        return new WP_Error('dehub_too_large', 'Image is larger than 2 MB.', ['status' => 413]);
    }

    $mimes = [
        'jpg|jpeg|jpe' => 'image/jpeg',
        'png'          => 'image/png',
        'webp'         => 'image/webp',
    ];
    $check = wp_check_filetype_and_ext($file['tmp_name'], $file['name'], $mimes);
    if (empty($check['type']) || !@getimagesize($file['tmp_name'])) {
        return new WP_Error('dehub_bad_type', 'Only JPEG, PNG or WebP images are allowed.', ['status' => 415]);
    }

    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/image.php';
    require_once ABSPATH . 'wp-admin/includes/media.php';

    $title = sanitize_text_field((string) $request->get_param('name'));
    $attachment_id = media_handle_upload('file', 0, [
        'post_title' => $title !== '' ? $title . ' (author photo)' : 'Author photo',
    ], ['test_form' => false, 'mimes' => $mimes]);

    if (is_wp_error($attachment_id)) {
        return new WP_Error('dehub_upload_failed', $attachment_id->get_error_message(), ['status' => 500]);
    }

    update_post_meta($attachment_id, '_dehub_author_avatar', 1);
    $url = wp_get_attachment_image_url($attachment_id, 'medium') ?: wp_get_attachment_url($attachment_id);

    return rest_ensure_response(['id' => $attachment_id, 'url' => esc_url_raw($url)]);
}

/**
 * Guest-author writes change public author pages, so they need a signed-in
 * WordPress user who can edit users (cookie session or Application Password).
 * Reads stay public.
 */
// Guest author records hold an email for the editor; never expose it publicly.
function dehub_public_guest_author($author) {
    if (is_array($author) && !current_user_can('edit_users')) {
        unset($author['email']);
    }
    return $author;
}

function dehub_can_manage_guest_authors() {
    return current_user_can('edit_users');
}

// Register REST API endpoints for guest authors
add_action('rest_api_init', function () {
    // 1. Guest Authors CRUD Endpoint
    register_rest_route('dehub/v1', '/guest-authors', [
        [
            'methods'  => 'GET',
            'callback' => function ($request) {
                $slug = $request->get_param('slug');
                if (!empty($slug)) {
                    $found = dehub_get_guest_author_by('slug', $slug);
                    return rest_ensure_response($found ? [dehub_public_guest_author($found)] : []);
                }
                return rest_ensure_response(array_map('dehub_public_guest_author', dehub_get_guest_authors()));
            },
            'permission_callback' => '__return_true'
        ],
        [
            'methods'  => 'POST',
            'callback' => function ($request) {
                $params = $request->get_json_params();
                if (empty($params)) {
                    $params = $request->get_body_params();
                }
                if (($params['action'] ?? '') === 'delete' && !empty($params['id'])) {
                    $deleted = dehub_delete_guest_author(sanitize_text_field((string) $params['id']));
                    return rest_ensure_response(['success' => $deleted]);
                }
                $saved = dehub_save_guest_author($params);
                return rest_ensure_response($saved);
            },
            'permission_callback' => 'dehub_can_manage_guest_authors'
        ]
    ]);

    // Avatar upload for the admin Contributor Manager. Registered before the
    // (?P<id>) route below so "avatar" is never read as a guest author id.
    register_rest_route('dehub/v1', '/guest-authors/avatar', [
        'methods'  => 'POST',
        'callback' => 'dehub_rest_upload_author_avatar',
        'permission_callback' => function () {
            return dehub_can_manage_guest_authors() && current_user_can('upload_files');
        },
    ]);

    register_rest_route('dehub/v1', '/guest-authors/(?P<id>[a-zA-Z0-9_-]+)', [
        [
            'methods'  => 'DELETE',
            'callback' => 'dehub_rest_delete_guest_author',
            'permission_callback' => 'dehub_can_manage_guest_authors'
        ],
        [
            // POST delete avoids a CORS preflight. DELETE + Authorization is
            // a non-simple request; LiteSpeed often answers OPTIONS without
            // Access-Control-Allow-Origin, which is what the admin panel hits.
            'methods'  => 'POST',
            'callback' => 'dehub_rest_delete_guest_author',
            'permission_callback' => 'dehub_can_manage_guest_authors'
        ]
    ]);

    // 2. Contributors List (Unified WP Users + Non-WP Guest Authors)
    register_rest_route('dehub/v1', '/contributors', [
        'methods'  => 'GET',
        'callback' => 'dehub_get_contributors_endpoint',
        'permission_callback' => '__return_true'
    ]);

    // 3. Register post meta for guest author assignment
    register_post_meta('post', 'guest_author_id', [
        'show_in_rest' => true,
        'single'       => true,
        'type'         => 'string',
        'auth_callback' => '__return_true'
    ]);
});

/**
 * Endpoint callback for /dehub/v1/contributors
 * Merges WordPress user accounts and guest authors (no WP user required)
 */
function dehub_get_contributors_endpoint($request) {
    $roles = $request->get_param('roles');
    $slug = $request->get_param('slug');

    $data = [];

    // If searching by slug, check guest authors first
    if (!empty($slug)) {
        $guest = dehub_get_guest_author_by('slug', $slug);
        if ($guest) {
            return rest_ensure_response([dehub_public_guest_author($guest)]);
        }
    }

    // Fetch guest authors from option
    $guest_authors = dehub_get_guest_authors();
    foreach ($guest_authors as $g) {
        $data[] = dehub_public_guest_author($g);
    }

    // Fetch WordPress users. Anonymous callers only see people who have
    // published posts; choosing roles (e.g. administrator) needs edit_users.
    $args = [];
    if (current_user_can('edit_users')) {
        if (!empty($roles)) {
            $args['role__in'] = array_map('sanitize_key', explode(',', $roles));
        }
    } else {
        $args['has_published_posts'] = ['post'];
    }
    if (!empty($slug)) {
        $args['search'] = $slug;
        $args['search_columns'] = ['user_nicename'];
    }

    $users = get_users($args);
    $can_edit = current_user_can('edit_users');

    foreach ($users as $user) {
        $user_data = [
            'id'          => $user->ID,
            'name'        => $user->display_name,
            'slug'        => $user->user_nicename,
            'description' => get_user_meta($user->ID, 'description', true),
            'url'         => $user->user_url,
            'avatar_urls' => [
                '24' => get_avatar_url($user->ID, ['size' => 24]),
                '48' => get_avatar_url($user->ID, ['size' => 48]),
                '96' => get_avatar_url($user->ID, ['size' => 96]),
            ],
            'meta'        => [
                'linkedin_url'      => get_user_meta($user->ID, 'linkedin_url', true),
                'twitter_url'       => get_user_meta($user->ID, 'twitter_url', true),
                'job_title'         => get_user_meta($user->ID, 'job_title', true),
                'github_url'        => get_user_meta($user->ID, 'github_url', true),
                'author_avatar_url' => get_user_meta($user->ID, 'author_avatar_url', true),
            ],
            'is_wp_user'  => true,
        ];

        if ($can_edit) {
            $user_data['email'] = $user->user_email;
        }

        $data[] = $user_data;
    }

    return rest_ensure_response($data);
}

/**
 * Filter REST API post responses to attach embedded guest author profile details
 */
add_filter('rest_prepare_post', function ($response, $post, $request) {
    $guest_author_id = get_post_meta($post->ID, 'guest_author_id', true);
    if (!empty($guest_author_id)) {
        $guest_author = dehub_get_guest_author_by('id', $guest_author_id);
        if (!$guest_author) {
            $guest_author = dehub_get_guest_author_by('slug', $guest_author_id);
        }
        if ($guest_author) {
            $response->data['guest_author_details'] = dehub_public_guest_author($guest_author);
        }
    }
    return $response;
}, 10, 3);


add_action( 'rest_api_init', 'dehub_register_author_meta_fields' );
function dehub_register_author_meta_fields() {
    $fields = [
        'linkedin_url'       => 'LinkedIn profile URL for this author.',
        'twitter_url'        => 'Twitter / X profile URL or @handle for this author.',
        'job_title'          => 'Job title or role shown below the author name.',
        'github_url'         => 'GitHub profile URL for this author.',
        'author_avatar_url'  => 'Custom avatar photo URL (overrides Gravatar). Use a direct image URL, 256×256px recommended.',
    ];

    foreach ( $fields as $key => $description ) {
        register_meta( 'user', $key, [
            'show_in_rest'  => true,
            'single'        => true,
            'type'          => 'string',
            'description'   => $description,
            'auth_callback' => function() { return current_user_can( 'edit_users' ); },
        ] );
    }
}

// Add the custom fields to the WP Admin user edit form.
add_action( 'show_user_profile',  'dehub_author_social_fields' );
add_action( 'edit_user_profile',  'dehub_author_social_fields' );
function dehub_author_social_fields( $user ) {
    ?>
    <h3>📝 Author Profile — DataEngineer Hub</h3>
    <table class="form-table">
        <tr>
            <th><label for="linkedin_url">LinkedIn URL</label></th>
            <td>
                <input type="url" name="linkedin_url" id="linkedin_url"
                    value="<?php echo esc_attr( get_user_meta( $user->ID, 'linkedin_url', true ) ); ?>"
                    class="regular-text" placeholder="https://linkedin.com/in/username" />
            </td>
        </tr>
        <tr>
            <th><label for="twitter_url">Twitter / X URL</label></th>
            <td>
                <input type="url" name="twitter_url" id="twitter_url"
                    value="<?php echo esc_attr( get_user_meta( $user->ID, 'twitter_url', true ) ); ?>"
                    class="regular-text" placeholder="https://twitter.com/username" />
            </td>
        </tr>
        <tr>
            <th><label for="github_url">GitHub URL</label></th>
            <td>
                <input type="url" name="github_url" id="github_url"
                    value="<?php echo esc_attr( get_user_meta( $user->ID, 'github_url', true ) ); ?>"
                    class="regular-text" placeholder="https://github.com/username" />
            </td>
        </tr>
        <tr>
            <th><label for="job_title">Job Title / Role</label></th>
            <td>
                <input type="text" name="job_title" id="job_title"
                    value="<?php echo esc_attr( get_user_meta( $user->ID, 'job_title', true ) ); ?>"
                    class="regular-text" placeholder="e.g. Senior Data Engineer at Acme Corp" />
            </td>
        </tr>
        <tr>
            <th><label for="author_avatar_url">Custom Avatar URL</label></th>
            <td>
                <input type="url" name="author_avatar_url" id="author_avatar_url"
                    value="<?php echo esc_attr( get_user_meta( $user->ID, 'author_avatar_url', true ) ); ?>"
                    class="regular-text" placeholder="https://yourdomain.com/photo.jpg" />
                <p class="description">Direct URL to author's headshot. Overrides Gravatar. Use 256×256 px or larger.</p>
            </td>
        </tr>
    </table>
    <?php
}

// Save the custom fields when the user profile is updated.
add_action( 'personal_options_update',  'dehub_save_author_social_fields' );
add_action( 'edit_user_profile_update', 'dehub_save_author_social_fields' );
function dehub_save_author_social_fields( $user_id ) {
    if ( ! current_user_can( 'edit_user', $user_id ) ) return;

    // URL fields accept only http(s): a javascript: link here would run on the
    // public contributors page. twitter_url may also be a bare @handle.
    $url_fields = [ 'linkedin_url', 'github_url', 'author_avatar_url' ];
    foreach ( [ 'linkedin_url', 'twitter_url', 'job_title', 'github_url', 'author_avatar_url' ] as $field ) {
        if ( ! isset( $_POST[ $field ] ) ) {
            continue;
        }
        $raw = trim( wp_unslash( $_POST[ $field ] ) );
        if ( in_array( $field, $url_fields, true ) ) {
            $value = esc_url_raw( $raw, [ 'http', 'https' ] );
        } elseif ( $field === 'twitter_url' ) {
            $value = preg_match( '/^@?[A-Za-z0-9_]{1,30}$/', $raw ) ? $raw : esc_url_raw( $raw, [ 'http', 'https' ] );
        } else {
            $value = sanitize_text_field( $raw );
        }
        update_user_meta( $user_id, $field, $value );
    }
}
// ============================================================================
// CACHE MANAGEMENT SYSTEM
// ============================================================================

function clear_all_caches() {
    if (function_exists('wp_cache_flush')) {
        wp_cache_flush();
    }
    
    delete_transient('category_counts');
    delete_transient('recent_posts');
    
    global $wpdb;
    $wpdb->flush();
    
    error_log("🧹 CACHE: All caches cleared");
}

add_action('save_post', 'clear_cache_on_post_save', 999);
function clear_cache_on_post_save($post_id) {
    if (wp_is_post_revision($post_id)) return;
    clear_all_caches();
    error_log("🧹 CACHE: Cleared cache after post save: $post_id");
}

add_action('edited_category', 'clear_cache_on_category_update', 999);
add_action('create_category', 'clear_cache_on_category_update', 999);
function clear_cache_on_category_update($term_id) {
    clear_all_caches();
    error_log("🧹 CACHE: Cleared cache after category update: $term_id");
}

// ============================================================================
// ENHANCED AUTO CATEGORY ASSIGNMENT SYSTEM
// ============================================================================

function get_or_create_category($category_name, $category_slug) {
    $category = get_term_by('slug', $category_slug, 'category');
    
    if (!$category) {
        $category = get_term_by('name', $category_name, 'category');
    }
    
    if (!$category) {
        $result = wp_insert_term($category_name, 'category', array(
            'slug' => $category_slug,
            'description' => $category_name . ' related content'
        ));
        
        if (!is_wp_error($result)) {
            $category = get_term($result['term_id'], 'category');
            error_log("✅ Created new category: {$category_name} (ID: {$category->term_id})");
        } else {
            error_log("❌ Failed to create category {$category_name}: " . $result->get_error_message());
            return false;
        }
    }
    
    return $category;
}

// ============================================================================
// META BOXES - RESTORED AND WORKING
// ============================================================================

add_action('add_meta_boxes', 'add_category_control_meta_box');
function add_category_control_meta_box() {
    add_meta_box(
        'manual-category-control',
        '🎯 Category Control',
        'category_control_meta_box_callback',
        'post',
        'side',
        'high'
    );
}

function category_control_meta_box_callback($post) {
    wp_nonce_field('category_control_meta_box', 'category_control_nonce');
    
    $auto_categorization = get_post_meta($post->ID, '_auto_categorization_mode', true) ?: 'auto';
    $primary_category = get_post_meta($post->ID, '_primary_category', true);
    $excluded_categories = get_post_meta($post->ID, '_excluded_categories', true) ?: array();
    
    ?>
    <div style="padding: 10px;">
        <h4>Categorization Mode:</h4>
        <label style="display: block; margin: 5px 0;">
            <input type="radio" name="auto_categorization_mode" value="auto" <?php checked($auto_categorization, 'auto'); ?>>
            <strong>Auto</strong> - Assign all matching categories
        </label>
        
        <label style="display: block; margin: 5px 0;">
            <input type="radio" name="auto_categorization_mode" value="primary" <?php checked($auto_categorization, 'primary'); ?>>
            <strong>Primary Only</strong> - Assign only the strongest match
        </label>
        
        <label style="display: block; margin: 5px 0;">
            <input type="radio" name="auto_categorization_mode" value="manual" <?php checked($auto_categorization, 'manual'); ?>>
            <strong>Manual</strong> - Suggest categories, let me choose
        </label>
        
        <label style="display: block; margin: 5px 0;">
            <input type="radio" name="auto_categorization_mode" value="disabled" <?php checked($auto_categorization, 'disabled'); ?>>
            <strong>Disabled</strong> - No auto-categorization
        </label>
        
        <hr style="margin: 15px 0;">
        
        <h4>Primary Category Override:</h4>
        <select name="primary_category" style="width: 100%;">
            <option value="">Auto-detect strongest match</option>
            <option value="snowflake" <?php selected($primary_category, 'snowflake'); ?>>Snowflake</option>
            <option value="aws" <?php selected($primary_category, 'aws'); ?>>AWS</option>
            <option value="azure" <?php selected($primary_category, 'azure'); ?>>Azure</option>
            <option value="sql" <?php selected($primary_category, 'sql'); ?>>SQL</option>
            <option value="python" <?php selected($primary_category, 'python'); ?>>Python</option>
            <option value="airflow" <?php selected($primary_category, 'airflow'); ?>>Airflow</option>
            <option value="dbt" <?php selected($primary_category, 'dbt'); ?>>dbt</option>
            <option value="gcp" <?php selected($primary_category, 'gcp'); ?>>GCP</option>
            <option value="databricks" <?php selected($primary_category, 'databricks'); ?>>Databricks</option>
            <option value="salesforce" <?php selected($primary_category, 'salesforce'); ?>>Salesforce</option>
        </select>
        
        <hr style="margin: 15px 0;">
        
        <h4>Exclude Categories:</h4>
        <div style="max-height: 100px; overflow-y: auto; border: 1px solid #ddd; padding: 5px;">
            <?php
            $categories = array('snowflake', 'aws', 'azure', 'sql', 'python', 'airflow', 'dbt', 'gcp','salesforce','databricks');
            foreach ($categories as $cat) {
                $checked = in_array($cat, (array)$excluded_categories) ? 'checked' : '';
                echo "<label style='display: block;'>";
                echo "<input type='checkbox' name='excluded_categories[]' value='{$cat}' {$checked}> " . ucfirst($cat);
                echo "</label>";
            }
            ?>
        </div>
    </div>
    <?php
}

add_action('save_post', 'save_category_control_settings', 5);
function save_category_control_settings($post_id) {
    if (!isset($_POST['category_control_nonce']) || !wp_verify_nonce($_POST['category_control_nonce'], 'category_control_meta_box')) {
        return;
    }
    
    if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
    if (!current_user_can('edit_post', $post_id)) return;
    
    $mode = sanitize_text_field($_POST['auto_categorization_mode'] ?? 'auto');
    $primary = sanitize_text_field($_POST['primary_category'] ?? '');
    $excluded = array_map('sanitize_text_field', $_POST['excluded_categories'] ?? array());
    
    update_post_meta($post_id, '_auto_categorization_mode', $mode);
    update_post_meta($post_id, '_primary_category', $primary);
    update_post_meta($post_id, '_excluded_categories', $excluded);
}

add_action('add_meta_boxes', 'add_auto_category_detection_meta_box');
function add_auto_category_detection_meta_box() {
    add_meta_box(
        'auto-category-detection',
        '🤖 Auto Category Detection',
        'auto_category_detection_callback',
        'post',
        'side',
        'default'
    );
}

function auto_category_detection_callback($post) {
    $title = $post->post_title;
    $content = $post->post_content;
    $combined_text = strtolower($title . ' ' . $content);
    
    echo '<div style="padding: 10px;">';
    
    $mode = get_post_meta($post->ID, '_auto_categorization_mode', true) ?: 'auto';
    echo '<div style="background: #e3f2fd; padding: 8px; border-radius: 4px; margin-bottom: 10px;">';
    echo '⚙️ <strong>Current Mode:</strong> ' . ucfirst($mode);
    echo '</div>';
    
    $auto_categorized = get_post_meta($post->ID, '_auto_categorized', true);
    $detected_categories = get_post_meta($post->ID, '_detected_categories', true);
    
    if ($auto_categorized === '1') {
        echo '<div style="background: #d4edda; color: #155724; padding: 8px; border-radius: 4px; margin-bottom: 10px;">';
        echo '✅ <strong>Auto-categorized!</strong>';
        
        if ($detected_categories) {
            $categories_data = json_decode($detected_categories, true);
            if ($categories_data) {
                echo '<br><small>Assigned to: ' . implode(', ', $categories_data) . '</small>';
            }
        }
        echo '</div>';
    }
    
    $suggestions = get_post_meta($post->ID, '_category_suggestions', true);
    if ($mode === 'manual' && !empty($suggestions)) {
        echo '<div style="background: #f0f8ff; padding: 10px; border-radius: 4px; margin: 10px 0;">';
        echo '<h4>🤖 Suggested Categories:</h4>';
        
        foreach ($suggestions as $suggestion) {
            $name = $suggestion['mapping']['name'];
            $score = $suggestion['score'];
            $primary_score = $suggestion['primary_score'] ?? 0;
            $keywords = implode(', ', array_slice($suggestion['keywords'], 0, 3));
            
            echo "<div style='margin: 5px 0; padding: 5px; background: white; border-radius: 3px;'>";
            echo "<strong>$name</strong> (total: $score, primary: $primary_score)<br>";
            echo "<small>Keywords: $keywords</small><br>";
            echo "<button type='button' onclick='assignSingleCategory(\"{$suggestion['mapping']['slug']}\", \"$name\", {$post->ID})' class='button button-small'>Assign This Category</button>";
            echo "</div>";
        }
        echo '</div>';
    }
    
    $keyword_tests = array(
    'Snowflake' => array(
        'primary' => array('snowflake'),
        'secondary' => array('data warehouse', 'warehouse')
    ),
    'AWS' => array(
        'primary' => array('aws', 'amazon web services'),
        'secondary' => array('s3', 'lambda')
    ),
    'Azure' => array(
        'primary' => array('azure', 'microsoft azure'),
        'secondary' => array('synapse', 'power bi')
    ),
    'SQL' => array(
        'primary' => array('sql', 'query'),
        'secondary' => array('database')
    ),
    'Python' => array(
        'primary' => array('python'),
        'secondary' => array('pandas', 'jupyter')
    ),
    'Airflow' => array(
        'primary' => array('airflow'),
        'secondary' => array('dag', 'workflow')
    ),
    'dbt' => array(
        'primary' => array('dbt'),
        'secondary' => array('transformation')
    ),
    'GCP' => array(
        'primary' => array('gcp', 'google cloud'),
        'secondary' => array('bigquery', 'dataflow')
    ),
    // ✅ ADD THESE:
    'Databricks' => array(
        'primary' => array('databricks'),
        'secondary' => array('delta lake', 'spark', 'lakehouse')
    ),
    'Salesforce' => array(
        'primary' => array('salesforce'),
        'secondary' => array('apex', 'crm', 'lightning')
    )
);
    
    echo '<h4>Keyword Detection (Improved):</h4>';
    
    $any_detected = false;
    foreach ($keyword_tests as $category => $keyword_groups) {
        $primary_found = array();
        $secondary_found = array();
        $primary_score = 0;
        $secondary_score = 0;
        
        foreach ($keyword_groups['primary'] as $keyword) {
            $count = substr_count($combined_text, $keyword);
            if ($count > 0) {
                $primary_found[] = "$keyword($count×10)";
                $primary_score += $count * 10;
            }
        }
        
        foreach ($keyword_groups['secondary'] as $keyword) {
            $count = substr_count($combined_text, $keyword);
            if ($count > 0) {
                $secondary_found[] = "$keyword($count)";
                $secondary_score += $count;
            }
        }
        
        $total_score = $primary_score + $secondary_score;
        
        if ($total_score > 0) {
            $any_detected = true;
            $bg_color = $primary_score > 0 ? '#d4edda' : '#fff3cd';
            echo "<div style='background: $bg_color; padding: 5px; margin: 2px 0; border-radius: 3px;'>";
            echo "✅ <strong>$category</strong> (total: $total_score";
            if ($primary_score > 0) echo ", primary: $primary_score";
            echo ")<br>";
            
            if (!empty($primary_found)) {
                echo "<small><strong>Primary:</strong> " . implode(', ', $primary_found) . "</small><br>";
            }
            if (!empty($secondary_found)) {
                echo "<small>Secondary: " . implode(', ', $secondary_found) . "</small>";
            }
            echo "</div>";
        }
    }
    
    if (!$any_detected) {
        echo '<div style="background: #fff3cd; padding: 8px; border-radius: 4px;">';
        echo '⚠️ No keywords detected yet.<br>';
        echo '<small>Try including: Snowflake, AWS, Azure, SQL, Python, Airflow, or dbt</small>';
        echo '</div>';
    } else {
        echo '<div style="background: #d1ecf1; padding: 8px; margin-top: 10px; border-radius: 4px;">';
        echo '💡 Categories with primary keywords get priority. Categories will be assigned when you publish/update this post.';
        echo '</div>';
    }
    
    if ($post->ID) {
        echo '<hr style="margin: 10px 0;">';
        echo '<button type="button" onclick="testAutoCategories(' . $post->ID . ')" class="button button-primary" style="width: 100%;">🔄 Test Categorization</button>';
        echo '<button type="button" onclick="clearAllCaches()" class="button" style="width: 100%; margin-top: 5px;">🧹 Clear Caches</button>';
        
        ?>
        <script>
        function testAutoCategories(postId) {
            if (confirm('Test auto-categorization for this post?')) {
                jQuery.post(ajaxurl, {
                    action: 'manual_categorization',
                    post_id: postId,
                    nonce: '<?php echo wp_create_nonce("manual_categorization_" . $post->ID); ?>'
                }, function(response) {
                    if (response.success) {
                        alert('✅ Success!\n\nAssigned categories:\n' + response.data.categories.join('\n'));
                        location.reload();
                    } else {
                        alert('❌ Error: ' + response.data);
                    }
                }).fail(function() {
                    alert('❌ Request failed. Check console for details.');
                });
            }
        }
        
        function clearAllCaches() {
            if (confirm('Clear all caches? This will refresh the data for the frontend.')) {
                jQuery.post(ajaxurl, {
                    action: 'clear_all_caches',
                    nonce: '<?php echo wp_create_nonce("clear_caches"); ?>'
                }, function(response) {
                    if (response.success) {
                        alert('✅ Caches cleared successfully!');
                    } else {
                        alert('❌ Error clearing caches: ' + response.data);
                    }
                }).fail(function() {
                    alert('❌ Cache clear request failed.');
                });
            }
        }
        
        function assignSingleCategory(slug, name, postId) {
            if (confirm('Assign only "' + name + '" category to this post?')) {
                jQuery.post(ajaxurl, {
                    action: 'assign_single_category',
                    post_id: postId,
                    category_slug: slug,
                    nonce: '<?php echo wp_create_nonce("assign_category_" . $post->ID); ?>'
                }, function(response) {
                    if (response.success) {
                        alert('✅ Assigned "' + name + '" category!');
                        location.reload();
                    } else {
                        alert('❌ Error: ' + response.data);
                    }
                });
            }
        }
        </script>
        <?php
    }
    
    echo '</div>';
}

// ============================================================================
// AUTO-CATEGORIZATION ENGINE
// ============================================================================

add_action('save_post', 'enhanced_auto_assign_categories_universal', 10, 2);
function enhanced_auto_assign_categories_universal($post_id, $post) {
    if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
    if (wp_is_post_revision($post_id)) return;
    if ($post->post_status !== 'publish') return;
    if ($post->post_type !== 'post') return;
    
    $mode = get_post_meta($post_id, '_auto_categorization_mode', true) ?: 'auto';
    if ($mode === 'disabled') {
        error_log("🚫 Auto-categorization disabled for post: {$post->post_title}");
        return;
    }
    
    if (get_transient('processing_auto_categories_' . $post_id)) {
        return;
    }
    set_transient('processing_auto_categories_' . $post_id, true, 30);
    
    error_log("🤖 AUTO-CATEGORIZATION: Starting for post '{$post->post_title}' (ID: $post_id, Mode: $mode)");
    
    $excluded_categories = get_post_meta($post_id, '_excluded_categories', true) ?: array();
    
    $title = strtolower($post->post_title);
    $content = strtolower(strip_tags($post->post_content));
    $excerpt = strtolower(strip_tags($post->post_excerpt));
    $combined_text = $title . ' ' . $content . ' ' . $excerpt;
    
    error_log("🔍 Analyzing text: " . substr($combined_text, 0, 200) . "...");
    
    $category_mappings = array(
    array(
        'name' => 'Snowflake',
        'slug' => 'snowflake',
        'primary_keywords' => array('snowflake'),
        'secondary_keywords' => array('data warehouse', 'warehouse', 'snowpipe', 'snowsight', 'snowflake cloud')
    ),
    array(
        'name' => 'AWS', 
        'slug' => 'aws',
        'primary_keywords' => array('aws', 'amazon web services'),
        'secondary_keywords' => array('s3', 'ec2', 'lambda', 'glue', 'redshift', 'amazon s3', 'aws lambda')
    ),
    array(
        'name' => 'Azure',
        'slug' => 'azure',
        'primary_keywords' => array('azure', 'microsoft azure'),
        'secondary_keywords' => array('synapse', 'data factory', 'power bi', 'azure synapse', 'azure sql')
    ),
    array(
        'name' => 'SQL',
        'slug' => 'sql',
        'primary_keywords' => array('sql', 'query', 'queries'),
        'secondary_keywords' => array('select', 'database', 'mysql', 'postgresql', 'sql server')
    ),
    array(
        'name' => 'Python',
        'slug' => 'python',
        'primary_keywords' => array('python'),
        'secondary_keywords' => array('pandas', 'numpy', 'jupyter', 'dataframe', 'python script', 'python code')
    ),
    array(
        'name' => 'Airflow',
        'slug' => 'airflow',
        'primary_keywords' => array('airflow', 'apache airflow'),
        'secondary_keywords' => array('dag', 'dags', 'workflow', 'orchestration')
    ),
    array(
        'name' => 'dbt',
        'slug' => 'dbt',
        'primary_keywords' => array('dbt', 'data build tool'),
        'secondary_keywords' => array('transformation', 'analytics engineering', 'dbt model', 'dbt models')
    ),
    array(
        'name' => 'GCP',
        'slug' => 'gcp',
        'primary_keywords' => array('gcp', 'google cloud'),
        'secondary_keywords' => array('bigquery', 'dataflow', 'dataproc', 'google cloud platform', 'cloud storage')
    ),
    // ✅ ADD THESE TWO MISSING CATEGORIES:
    array(
        'name' => 'Databricks',
        'slug' => 'databricks',
        'primary_keywords' => array('databricks'),
        'secondary_keywords' => array('delta lake', 'delta', 'spark', 'apache spark', 'lakehouse', 'unity catalog', 'databricks sql')
    ),
    array(
        'name' => 'Salesforce',
        'slug' => 'salesforce',
        'primary_keywords' => array('salesforce'),
        'secondary_keywords' => array('apex', 'visualforce', 'lightning', 'crm', 'sfdc', 'salesforce crm', 'salesforce data cloud')
    )
);
    
    $detected_categories = array();
    
    foreach ($category_mappings as $mapping) {
        if (in_array($mapping['slug'], $excluded_categories)) {
            error_log("⭐ Skipping excluded category: {$mapping['name']}");
            continue;
        }
        
        $score = 0;
        $primary_score = 0;
        $secondary_score = 0;
        $found_keywords = array();
        
        foreach ($mapping['primary_keywords'] as $keyword) {
            $count = substr_count($combined_text, strtolower($keyword));
            if ($count > 0) {
                $title_bonus = substr_count($title, strtolower($keyword)) * 5;
                $primary_score += ($count * 10) + $title_bonus;
                $found_keywords[] = $keyword . "(primary:" . (($count * 10) + $title_bonus) . ")";
            }
        }
        
        foreach ($mapping['secondary_keywords'] as $keyword) {
            $count = substr_count($combined_text, strtolower($keyword));
            if ($count > 0) {
                $title_bonus = substr_count($title, strtolower($keyword)) * 2;
                $secondary_score += $count + $title_bonus;
                $found_keywords[] = $keyword . "(secondary:" . ($count + $title_bonus) . ")";
            }
        }
        
        $total_score = $primary_score + $secondary_score;
        
        if ($primary_score > 0 || $secondary_score >= 15) {
            error_log("🎯 Found keywords for {$mapping['name']}: " . implode(', ', $found_keywords) . " (primary: $primary_score, secondary: $secondary_score, total: $total_score)");
            
            $detected_categories[] = array(
                'mapping' => $mapping,
                'score' => $total_score,
                'primary_score' => $primary_score,
                'secondary_score' => $secondary_score,
                'keywords' => $found_keywords
            );
        }
    }
    
    usort($detected_categories, function($a, $b) {
        $primary_diff = $b['primary_score'] - $a['primary_score'];
        if ($primary_diff != 0) {
            return $primary_diff;
        }
        return $b['score'] - $a['score'];
    });
    
    $categories_to_assign = array();
    $assigned_category_names = array();
    
    switch ($mode) {
        case 'manual':
            error_log("💡 MANUAL MODE - Detected categories: " . 
                     implode(', ', array_map(function($cat) {
                         return $cat['mapping']['name'] . " (total: {$cat['score']}, primary: {$cat['primary_score']})";
                     }, $detected_categories)));
            
            update_post_meta($post_id, '_category_suggestions', $detected_categories);
            delete_transient('processing_auto_categories_' . $post_id);
            return;
            
        case 'primary':
            $primary_override = get_post_meta($post_id, '_primary_category', true);
            error_log("🔍 PRIMARY MODE: Override setting = '$primary_override'");
            
            if ($primary_override && $primary_override !== '') {
                $found_override = false;
                foreach ($detected_categories as $cat_data) {
                    if ($cat_data['mapping']['slug'] === $primary_override) {
                        $category = get_or_create_category($cat_data['mapping']['name'], $cat_data['mapping']['slug']);
                        if ($category) {
                            $categories_to_assign[] = $category->term_id;
                            $assigned_category_names[] = $category->name;
                            $found_override = true;
                            error_log("🎯 PRIMARY OVERRIDE: Will assign {$cat_data['mapping']['name']}");
                        }
                        break;
                    }
                }
                
                if (!$found_override) {
                    error_log("⚠️ PRIMARY OVERRIDE: Category '$primary_override' not detected in content, but forcing assignment");
                    $category = get_or_create_category(ucfirst($primary_override), $primary_override);
                    if ($category) {
                        $categories_to_assign[] = $category->term_id;
                        $assigned_category_names[] = $category->name;
                        error_log("🎯 PRIMARY FORCED: Will assign " . ucfirst($primary_override));
                    }
                }
            } else if (!empty($detected_categories)) {
                $strongest = $detected_categories[0];
                $category = get_or_create_category($strongest['mapping']['name'], $strongest['mapping']['slug']);
                if ($category) {
                    $categories_to_assign[] = $category->term_id;
                    $assigned_category_names[] = $category->name;
                    error_log("🏆 PRIMARY AUTO: Will assign {$strongest['mapping']['name']} (total: {$strongest['score']}, primary: {$strongest['primary_score']})");
                }
            }
            break;
            
        case 'auto':
        default:
            error_log("🔄 AUTO MODE: Processing " . count($detected_categories) . " detected categories");
            
            foreach ($detected_categories as $cat_data) {
                $category = get_or_create_category($cat_data['mapping']['name'], $cat_data['mapping']['slug']);
                if ($category) {
                    $categories_to_assign[] = $category->term_id;
                    $assigned_category_names[] = $category->name;
                    error_log("✅ AUTO: Will assign {$category->name} (ID: {$category->term_id}, total: {$cat_data['score']}, primary: {$cat_data['primary_score']})");
                }
            }
            
            if (count($detected_categories) > 1) {
                $top_category = $detected_categories[0];
                $second_category = $detected_categories[1];
                
                if ($top_category['primary_score'] > 0 && $second_category['primary_score'] == 0) {
                    error_log("🎯 AUTO MODE OVERRIDE: Top category has primary keywords, others don't. Assigning only top category.");
                    $categories_to_assign = array();
                    $assigned_category_names = array();
                    
                    $category = get_or_create_category($top_category['mapping']['name'], $top_category['mapping']['slug']);
                    if ($category) {
                        $categories_to_assign[] = $category->term_id;
                        $assigned_category_names[] = $category->name;
                        error_log("✅ AUTO PRIORITY: Will assign only {$category->name} (primary: {$top_category['primary_score']})");
                    }
                }
            }
            break;
    }
    
    if (!empty($categories_to_assign)) {
        remove_action('save_post', 'enhanced_auto_assign_categories_universal', 10, 2);
        
        $result = wp_set_post_categories($post_id, $categories_to_assign, false);
        
        if ($result !== false) {
            error_log("🎉 SUCCESS! Assigned categories in $mode mode: " . implode(', ', $assigned_category_names));
            
            update_post_meta($post_id, '_auto_categorized', '1');
            update_post_meta($post_id, '_detected_categories', json_encode($assigned_category_names));
            
            wp_update_term_count_now($categories_to_assign, 'category');
            clear_all_caches();
        } else {
            error_log("❌ Failed to assign categories");
        }
        
        add_action('save_post', 'enhanced_auto_assign_categories_universal', 10, 2);
    } else {
        error_log("⚠️ No categories detected in $mode mode. Checking existing categories...");
        
        $existing_cats = wp_get_post_categories($post_id);
        if (empty($existing_cats) && $mode !== 'manual') {
            error_log("ℹ️ No existing categories, assigning to Uncategorized");
            $uncategorized = get_category(1);
            if ($uncategorized) {
                remove_action('save_post', 'enhanced_auto_assign_categories_universal', 10, 2);
                wp_set_post_categories($post_id, array($uncategorized->term_id), false);
                add_action('save_post', 'enhanced_auto_assign_categories_universal', 10, 2);
            }
        } else {
            error_log("ℹ️ Post already has categories or is in manual mode: " . implode(', ', $existing_cats));
        }
    }
    
    delete_transient('processing_auto_categories_' . $post_id);
}

add_action('wp_insert_post', 'force_update_category_counts', 999);
function force_update_category_counts($post_id) {
    if (wp_is_post_revision($post_id)) return;
    
    $categories = wp_get_post_categories($post_id);
    if (!empty($categories)) {
        wp_update_term_count_now($categories, 'category');
        error_log("📄 FORCE: Updated category counts for post $post_id");
    }
}

// ============================================================================
// AJAX HANDLERS
// ============================================================================

add_action('wp_ajax_manual_categorization', 'handle_manual_categorization');
function handle_manual_categorization() {
    $post_id = intval($_POST['post_id']);
    $nonce = $_POST['nonce'];
    
    if (!wp_verify_nonce($nonce, 'manual_categorization_' . $post_id)) {
        wp_send_json_error('Security check failed');
        return;
    }
    
    if (!current_user_can('edit_post', $post_id)) {
        wp_send_json_error('Insufficient permissions');
        return;
    }
    
    $post = get_post($post_id);
    if (!$post) {
        wp_send_json_error('Post not found');
        return;
    }
    
    delete_transient('processing_auto_categories_' . $post_id);
    
    enhanced_auto_assign_categories_universal($post_id, $post);
    
    $categories = get_the_category($post_id);
    $category_names = array_map(function($cat) { return $cat->name; }, $categories);
    
    clear_all_caches();
    
    wp_send_json_success(array(
        'message' => 'Categories updated and caches cleared',
        'categories' => $category_names,
        'post_title' => $post->post_title
    ));
}

add_action('wp_ajax_assign_single_category', 'handle_assign_single_category');
function handle_assign_single_category() {
    $post_id = intval($_POST['post_id']);
    $category_slug = sanitize_text_field($_POST['category_slug']);
    $nonce = $_POST['nonce'];
    
    if (!wp_verify_nonce($nonce, 'assign_category_' . $post_id)) {
        wp_send_json_error('Security check failed');
        return;
    }
    
    if (!current_user_can('edit_post', $post_id)) {
        wp_send_json_error('Insufficient permissions');
        return;
    }
    
    $category = get_term_by('slug', $category_slug, 'category');
    if (!$category) {
        wp_send_json_error('Category not found');
        return;
    }
    
    wp_set_post_categories($post_id, array($category->term_id), false);
    
    update_post_meta($post_id, '_auto_categorized', '1');
    update_post_meta($post_id, '_auto_categorization_mode', 'manual');
    delete_post_meta($post_id, '_category_suggestions');
    
    wp_update_term_count_now(array($category->term_id), 'category');
    clear_all_caches();
    
    wp_send_json_success("Assigned category: {$category->name}");
}

add_action('wp_ajax_clear_all_caches', 'handle_clear_all_caches');
function handle_clear_all_caches() {
    $nonce = $_POST['nonce'];
    
    if (!wp_verify_nonce($nonce, 'clear_caches')) {
        wp_send_json_error('Security check failed');
        return;
    }
    
    if (!current_user_can('manage_options')) {
        wp_send_json_error('Insufficient permissions');
        return;
    }
    
    clear_all_caches();
    
    wp_send_json_success(array(
        'message' => 'All caches cleared successfully'
    ));
}

// ============================================================================
// CUSTOM META FIELDS FOR POSTS
// ============================================================================

add_action('init', 'register_custom_post_meta_fields');
function register_custom_post_meta_fields() {
    register_post_meta('post', 'featured', array(
        'type' => 'boolean',
        'single' => true,
        'show_in_rest' => true,
        'auth_callback' => function() {
            return current_user_can('edit_posts');
        }
    ));
    
    register_post_meta('post', 'trending', array(
        'type' => 'boolean',
        'single' => true,
        'show_in_rest' => true,
        'auth_callback' => function() {
            return current_user_can('edit_posts');
        }
    ));
}

add_action('add_meta_boxes', 'add_custom_meta_fields');
function add_custom_meta_fields() {
    add_meta_box(
        'post-meta-fields',
        'Post Settings',
        'show_custom_meta_fields',
        'post',
        'side'
    );
}

function show_custom_meta_fields($post) {
    wp_nonce_field(basename(__FILE__), 'post_meta_nonce');
    
    $featured = get_post_meta($post->ID, 'featured', true);
    $trending = get_post_meta($post->ID, 'trending', true);
    
    echo '<p>';
    echo '<label for="featured">';
    echo '<input type="checkbox" id="featured" name="featured" value="1" ' . checked(1, $featured, false) . '>';
    echo ' Featured Post</label>';
    echo '</p>';
    
    echo '<p>';
    echo '<label for="trending">';
    echo '<input type="checkbox" id="trending" name="trending" value="1" ' . checked(1, $trending, false) . '>';
    echo ' Trending Post</label>';
    echo '</p>';
}

add_action('save_post', 'save_custom_meta_fields');
function save_custom_meta_fields($post_id) {
    if (!isset($_POST['post_meta_nonce']) || !wp_verify_nonce($_POST['post_meta_nonce'], basename(__FILE__))) {
        return;
    }
    
    if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) {
        return;
    }
    
    if (!current_user_can('edit_post', $post_id)) {
        return;
    }
    
    $featured = isset($_POST['featured']) ? '1' : '0';
    $trending = isset($_POST['trending']) ? '1' : '0';
    
    update_post_meta($post_id, 'featured', $featured);
    update_post_meta($post_id, 'trending', $trending);
}

// ============================================================================
// REST API ENHANCEMENTS
// ============================================================================

add_action('rest_api_init', 'add_custom_fields_to_rest_api');
function add_custom_fields_to_rest_api() {
    register_rest_field('post', 'featured', array(
        'get_callback' => function($post) {
            $featured = get_post_meta($post['id'], 'featured', true);
            return $featured === '1' || $featured === 1 || $featured === true;
        }
    ));
    
    register_rest_field('post', 'trending', array(
        'get_callback' => function($post) {
            $trending = get_post_meta($post['id'], 'trending', true);
            return $trending === '1' || $trending === 1 || $trending === true;
        }
    ));
    
    register_rest_field('post', 'auto_categorized', array(
        'get_callback' => function($post) {
            return get_post_meta($post['id'], '_auto_categorized', true) === '1';
        }
    ));
    
    register_rest_field('post', 'excerpt_plain', array(
        'get_callback' => function($post) {
            $excerpt = get_the_excerpt($post['id']);
            return wp_strip_all_tags($excerpt);
        }
    ));
    
    register_rest_field('post', 'featured_image_url', array(
        'get_callback' => function($post) {
            $image_id = get_post_thumbnail_id($post['id']);
            if ($image_id) {
                return wp_get_attachment_image_url($image_id, 'large');
            }
            return null;
        }
    ));
}

// Newsletter subscription endpoint
add_action('rest_api_init', 'register_newsletter_endpoint');
function register_newsletter_endpoint() {
    register_rest_route('wp/v2', '/newsletter/subscribe', array(
        'methods' => 'POST',
        'callback' => 'handle_newsletter_subscription',
        'permission_callback' => '__return_true',
        'args' => array(
            'email' => array(
                'required' => true,
                'validate_callback' => function($param) {
                    return is_email($param);
                }
            )
        )
    ));
}

function dehub_newsletter_table() {
    global $wpdb;
    $table_name = $wpdb->prefix . 'newsletter_subscribers';
    $charset_collate = $wpdb->get_charset_collate();
    $sql = "CREATE TABLE IF NOT EXISTS $table_name (
        id mediumint(9) NOT NULL AUTO_INCREMENT,
        email varchar(190) NOT NULL,
        subscribed_date datetime DEFAULT CURRENT_TIMESTAMP,
        status varchar(20) DEFAULT 'active',
        PRIMARY KEY (id),
        UNIQUE KEY email (email)
    ) $charset_collate;";
    require_once(ABSPATH . 'wp-admin/includes/upgrade.php');
    dbDelta($sql);
    return $table_name;
}

/**
 * Trim and read a wp-config constant safely.
 */
function dehub_newsletter_const($name) {
    if (!defined($name)) {
        return '';
    }
    $value = constant($name);
    if (!is_string($value) && !is_numeric($value)) {
        return '';
    }
    return trim((string) $value);
}

/**
 * Brevo "authorized IPs" is an API-key security setting, not a subscriber check.
 * Visitor IPs must never fail a public signup. Detect those messages so we can
 * log them for the site owner and still return success to the reader.
 */
function dehub_is_esp_ip_restriction($text) {
    $text = strtolower((string) $text);
    return (
        strpos($text, 'authorised_ips') !== false
        || strpos($text, 'authorized_ips') !== false
        || strpos($text, 'unrecognised ip') !== false
        || strpos($text, 'unrecognized ip') !== false
        || strpos($text, 'ip not authorized') !== false
        || strpos($text, 'unauthorized: not verified') !== false
    );
}

function dehub_newsletter_has_esp_key() {
    return dehub_newsletter_const('DEHUB_BREVO_API_KEY') !== ''
        || dehub_newsletter_const('DEHUB_BUTTONDOWN_API_KEY') !== '';
}

function dehub_newsletter_queue_forward($email) {
    $email = strtolower(sanitize_email($email));
    if (!is_email($email) || !dehub_newsletter_has_esp_key()) {
        return;
    }
    $queue = get_option('dehub_newsletter_forward_queue', array());
    if (!is_array($queue)) {
        $queue = array();
    }
    if (!in_array($email, $queue, true)) {
        $queue[] = $email;
        if (count($queue) > 1000) {
            $queue = array_slice($queue, -1000);
        }
        update_option('dehub_newsletter_forward_queue', $queue, false);
    }
}

function dehub_newsletter_dequeue_forward($email) {
    $email = strtolower(sanitize_email($email));
    $queue = get_option('dehub_newsletter_forward_queue', array());
    if (!is_array($queue) || empty($queue)) {
        return;
    }
    $next = array_values(array_filter($queue, function ($row) use ($email) {
        return strtolower((string) $row) !== $email;
    }));
    update_option('dehub_newsletter_forward_queue', $next, false);
}

function dehub_newsletter_process_forward_queue() {
    $queue = get_option('dehub_newsletter_forward_queue', array());
    if (!is_array($queue) || empty($queue)) {
        return;
    }
    $batch = array_slice($queue, 0, 15);
    $rest = array_slice($queue, 15);
    foreach ($batch as $email) {
        $result = dehub_forward_newsletter_subscriber($email, false);
        if (empty($result['forwarded'])) {
            $rest[] = $email;
        }
    }
    update_option('dehub_newsletter_forward_queue', array_values($rest), false);
}

add_action('dehub_newsletter_retry_forwards', 'dehub_newsletter_process_forward_queue');
add_action('init', function () {
    if (!wp_next_scheduled('dehub_newsletter_retry_forwards')) {
        wp_schedule_event(time() + 15 * MINUTE_IN_SECONDS, 'hourly', 'dehub_newsletter_retry_forwards');
    }
});

function dehub_forward_newsletter_subscriber($email, $queue_on_failure = true) {
    $errors = array();
    $forwarded = array();

    $buttondown_key = dehub_newsletter_const('DEHUB_BUTTONDOWN_API_KEY');
    if ($buttondown_key !== '') {
        $response = wp_remote_post('https://api.buttondown.com/v1/subscribers', array(
            'headers' => array(
                'Authorization' => 'Token ' . $buttondown_key,
                'Content-Type' => 'application/json',
            ),
            'body' => wp_json_encode(array(
                'email_address' => $email,
                'type' => 'regular',
            )),
            'timeout' => 12,
        ));
        if (is_wp_error($response)) {
            $errors[] = 'Buttondown: ' . $response->get_error_message();
        } else {
            $code = wp_remote_retrieve_response_code($response);
            if ($code >= 400 && $code !== 409) {
                $body = wp_remote_retrieve_body($response);
                $errors[] = 'Buttondown HTTP ' . $code . ' ' . substr(wp_strip_all_tags($body), 0, 180);
            } else {
                $forwarded[] = 'buttondown';
            }
        }
    }

    $brevo_key = dehub_newsletter_const('DEHUB_BREVO_API_KEY');
    if ($brevo_key !== '') {
        $list_id = intval(dehub_newsletter_const('DEHUB_BREVO_LIST_ID'));
        if ($list_id <= 0) {
            $list_id = 2;
        }
        $response = wp_remote_post('https://api.brevo.com/v3/contacts', array(
            'headers' => array(
                'api-key' => $brevo_key,
                'Accept' => 'application/json',
                'Content-Type' => 'application/json',
            ),
            'body' => wp_json_encode(array(
                'email' => $email,
                'listIds' => array($list_id),
                'updateEnabled' => true,
            )),
            'timeout' => 15,
        ));
        if (is_wp_error($response)) {
            $errors[] = 'Brevo: ' . $response->get_error_message();
        } else {
            $code = wp_remote_retrieve_response_code($response);
            // 201 created, 204 updated are success. 400 duplicate with updateEnabled should be rare.
            if ($code < 200 || $code >= 300) {
                $body = wp_remote_retrieve_body($response);
                $errors[] = 'Brevo HTTP ' . $code . ' (list ' . $list_id . ') ' . substr(wp_strip_all_tags($body), 0, 220);
            } else {
                $forwarded[] = 'brevo';
            }
        }
    } elseif ($buttondown_key === '') {
        $errors[] = 'No ESP configured: define DEHUB_BREVO_API_KEY (and DEHUB_BREVO_LIST_ID) in wp-config.php';
    }

    $ip_blocked = false;
    foreach ($errors as $error) {
        if (dehub_is_esp_ip_restriction($error)) {
            $ip_blocked = true;
            break;
        }
    }

    set_transient('dehub_newsletter_last_forward', array(
        'email' => $email,
        'at' => gmdate('c'),
        'forwarded' => $forwarded,
        'errors' => $errors,
        'ip_restriction' => $ip_blocked,
    ), WEEK_IN_SECONDS);

    if (!empty($errors)) {
        error_log('DEHUB newsletter forward: ' . implode('; ', $errors));
        if ($ip_blocked) {
            error_log('DEHUB newsletter: Brevo blocked the WordPress server IP, not the subscriber. Do not add visitor IPs. Deactivate API IP blocking at https://app.brevo.com/security/authorised_ips (Hostinger outbound IPs rotate). The email is still stored in wp_newsletter_subscribers.');
        }
    }

    if (!empty($forwarded)) {
        dehub_newsletter_dequeue_forward($email);
    } elseif ($queue_on_failure && dehub_newsletter_has_esp_key()) {
        dehub_newsletter_queue_forward($email);
    }

    return array(
        'forwarded' => $forwarded,
        'errors' => $errors,
        'ip_restriction' => $ip_blocked,
    );
}

function handle_newsletter_subscription($request) {
    $email = strtolower(sanitize_email($request->get_param('email')));

    if (!is_email($email)) {
        return new WP_Error('invalid_email', 'Invalid email address', array('status' => 400));
    }

    // Bots fill hidden fields; real forms leave them empty. Pretend success.
    if ((string) $request->get_param('company_url') !== '' || (string) $request->get_param('website') !== '') {
        return array('success' => true, 'already' => false, 'pending' => true, 'message' => 'Check your inbox to confirm.');
    }

    // Each request may send a confirmation email from the site mailbox, so cap
    // both per visitor and per day; a flood could get the mailbox suspended.
    $ip_key = 'dehub_nl_ip_' . md5(dehub_client_ip());
    $day_key = 'dehub_nl_day_' . gmdate('Ymd');
    if ((int) get_transient($ip_key) >= 5 || (int) get_transient($day_key) >= 300) {
        return new WP_Error('rate_limited', 'Too many sign-ups right now. Please try again later.', array('status' => 429));
    }
    set_transient($ip_key, (int) get_transient($ip_key) + 1, HOUR_IN_SECONDS);
    set_transient($day_key, (int) get_transient($day_key) + 1, DAY_IN_SECONDS);

    global $wpdb;
    $table_name = dehub_newsletter_table_name();
    $row = $wpdb->get_row($wpdb->prepare("SELECT id, status, token FROM $table_name WHERE email = %s", $email));

    if ($row && $row->status === 'active') {
        return array('success' => true, 'already' => true, 'pending' => false, 'message' => 'Already subscribed');
    }

    // Double opt-in: new, pending or previously unsubscribed addresses get a
    // confirmation link. At most one confirmation email per address per 10 min.
    $token = ($row && $row->token) ? $row->token : dehub_newsletter_new_token();
    if ($row) {
        $wpdb->update($table_name, array('status' => 'pending', 'token' => $token), array('id' => (int) $row->id));
    } else {
        $inserted = $wpdb->insert($table_name, array(
            'email' => $email,
            'subscribed_date' => current_time('mysql'),
            'status' => 'pending',
            'token' => $token,
        ));
        if ($inserted === false) {
            return new WP_Error('subscription_failed', 'Failed to subscribe', array('status' => 500));
        }
    }

    $throttle = 'dehub_nl_confirm_' . md5($email);
    if (!get_transient($throttle)) {
        set_transient($throttle, 1, 10 * MINUTE_IN_SECONDS);
        dehub_newsletter_send_confirmation($email, $token);
    }

    return array(
        'success' => true,
        'already' => false,
        'pending' => true,
        'message' => 'Check your inbox to confirm your subscription',
    );
}

add_action('rest_api_init', 'register_newsletter_export_endpoint');
function register_newsletter_export_endpoint() {
    register_rest_route('wp/v2', '/newsletter/subscribers', array(
        'methods' => 'GET',
        'callback' => 'handle_newsletter_export',
        'permission_callback' => 'dehub_newsletter_export_allowed',
    ));
}

add_action('rest_api_init', 'register_newsletter_brevo_status_endpoint');
function register_newsletter_brevo_status_endpoint() {
    register_rest_route('wp/v2', '/newsletter/brevo-status', array(
        'methods' => 'GET',
        'callback' => 'handle_newsletter_brevo_status',
        'permission_callback' => 'dehub_newsletter_debug_allowed',
    ));
}

// Brevo diagnostics show account details, so only a logged-in admin (or the
// export token holder) may read them, even with DEHUB_NEWSLETTER_DEBUG on.
function dehub_newsletter_debug_allowed() {
    return dehub_newsletter_export_allowed();
}

/**
 * Diagnose Brevo setup without exposing the API key.
 * Enable temporarily with: define('DEHUB_NEWSLETTER_DEBUG', true);
 */
function handle_newsletter_brevo_status() {
    $key = dehub_newsletter_const('DEHUB_BREVO_API_KEY');
    $list_id = intval(dehub_newsletter_const('DEHUB_BREVO_LIST_ID'));
    if ($list_id <= 0) {
        $list_id = 2;
    }

    $status = array(
        'success' => true,
        'functions_build' => 'newsletter-ip-fix-1',
        'brevo_key_defined' => ($key !== ''),
        'brevo_key_prefix' => $key !== '' ? substr($key, 0, 10) . '…' : '',
        'brevo_key_length' => strlen($key),
        'brevo_list_id' => $list_id,
        'brevo_account_ok' => false,
        'brevo_http_code' => null,
        'brevo_error' => null,
        'ip_restriction' => false,
        'ip_restriction_hint' => 'If Brevo reports an unrecognised IP, deactivate API IP blocking at https://app.brevo.com/security/authorised_ips. Do not add subscriber IPs. Shared hosts rotate outbound IPs. Public signup still succeeds in WordPress.',
        'forward_queue_count' => is_array(get_option('dehub_newsletter_forward_queue', array()))
            ? count(get_option('dehub_newsletter_forward_queue', array()))
            : 0,
        'lists' => array(),
        'last_forward' => get_transient('dehub_newsletter_last_forward'),
    );

    if ($key === '') {
        $status['brevo_error'] = 'DEHUB_BREVO_API_KEY is missing in wp-config.php (must be above “That’s all, stop editing!”).';
        return $status;
    }

    $account = wp_remote_get('https://api.brevo.com/v3/account', array(
        'headers' => array(
            'api-key' => $key,
            'Accept' => 'application/json',
        ),
        'timeout' => 15,
    ));
    if (is_wp_error($account)) {
        $status['brevo_error'] = $account->get_error_message();
        return $status;
    }

    $status['brevo_http_code'] = wp_remote_retrieve_response_code($account);
    $account_body = json_decode(wp_remote_retrieve_body($account), true);
    if ($status['brevo_http_code'] >= 200 && $status['brevo_http_code'] < 300) {
        $status['brevo_account_ok'] = true;
        $status['brevo_email'] = isset($account_body['email']) ? $account_body['email'] : null;
        $status['brevo_company'] = isset($account_body['companyName']) ? $account_body['companyName'] : null;
    } else {
        $status['brevo_error'] = is_array($account_body) && isset($account_body['message'])
            ? $account_body['message']
            : ('HTTP ' . $status['brevo_http_code']);
        $status['ip_restriction'] = dehub_is_esp_ip_restriction($status['brevo_error']);
        return $status;
    }

    $lists = wp_remote_get('https://api.brevo.com/v3/contacts/lists?limit=20&offset=0', array(
        'headers' => array(
            'api-key' => $key,
            'Accept' => 'application/json',
        ),
        'timeout' => 15,
    ));
    if (!is_wp_error($lists) && wp_remote_retrieve_response_code($lists) < 300) {
        $lists_body = json_decode(wp_remote_retrieve_body($lists), true);
        if (!empty($lists_body['lists']) && is_array($lists_body['lists'])) {
            foreach ($lists_body['lists'] as $list) {
                $status['lists'][] = array(
                    'id' => isset($list['id']) ? $list['id'] : null,
                    'name' => isset($list['name']) ? $list['name'] : '',
                    'uniqueSubscribers' => isset($list['uniqueSubscribers']) ? $list['uniqueSubscribers'] : null,
                );
            }
        }
        $list_ids = array_map(function ($row) {
            return intval($row['id']);
        }, $status['lists']);
        $status['configured_list_exists'] = in_array($list_id, $list_ids, true);
        if (!$status['configured_list_exists']) {
            $status['brevo_error'] = 'DEHUB_BREVO_LIST_ID ' . $list_id . ' was not found in your Brevo account. Use one of the list ids below.';
        }
    }

    return $status;
}

function dehub_newsletter_export_allowed() {
    // Subscriber data must never sit in a LiteSpeed or browser cache.
    do_action('litespeed_control_set_nocache', 'dehub newsletter export');
    if (!defined('DONOTCACHEPAGE')) {
        define('DONOTCACHEPAGE', true);
    }
    nocache_headers();
    if (current_user_can('manage_options')) {
        return true;
    }
    // Prefer the X-Export-Token header (kept out of URLs and logs); ?token= still works.
    $header = isset($_SERVER['HTTP_X_EXPORT_TOKEN']) ? (string) $_SERVER['HTTP_X_EXPORT_TOKEN'] : '';
    $token = $header !== '' ? sanitize_text_field(wp_unslash($header)) : (isset($_GET['token']) ? sanitize_text_field(wp_unslash($_GET['token'])) : '');
    return defined('DEHUB_NEWSLETTER_EXPORT_TOKEN')
        && DEHUB_NEWSLETTER_EXPORT_TOKEN
        && hash_equals((string) DEHUB_NEWSLETTER_EXPORT_TOKEN, $token);
}

function handle_newsletter_export() {
    global $wpdb;
    $table_name = dehub_newsletter_table();
    $rows = $wpdb->get_results("SELECT email, subscribed_date, status FROM $table_name ORDER BY subscribed_date DESC LIMIT 5000", ARRAY_A);
    return array(
        'success' => true,
        'count' => is_array($rows) ? count($rows) : 0,
        'subscribers' => $rows ? $rows : array(),
    );
}

// The old /wp/v2/contact/submit route was removed: it mailed any address a
// caller supplied. Site forms post to Web3Forms instead.

// ============================================================================
// THEME SUPPORT & CUSTOMIZATIONS - MUST BE AT TOP
// ============================================================================

// CRITICAL: Enable featured images IMMEDIATELY
add_action('after_setup_theme', 'dataengineer_theme_setup', 1);
function dataengineer_theme_setup() {
    add_theme_support('post-thumbnails');
    add_post_type_support('post', 'thumbnail');
    set_post_thumbnail_size(1200, 630, true);
}

function custom_excerpt_length($length) {
    return 30;
}
add_filter('excerpt_length', 'custom_excerpt_length');

function custom_excerpt_more($more) {
    return '...';
}
add_filter('excerpt_more', 'custom_excerpt_more');

// Category colors
add_action('category_edit_form_fields', 'add_category_color_field');
function add_category_color_field($term) {
    ?>
    <tr class="form-field">
        <th scope="row" valign="top">
            <label for="category_color">Category Color</label>
        </th>
        <td>
            <input type="color" id="category_color" name="category_color" value="<?php echo esc_attr(get_term_meta($term->term_id, 'category_color', true)); ?>" />
            <p class="description">Choose a color for this category</p>
        </td>
    </tr>
    <?php
}

add_action('edited_category', 'save_category_color_field');
function save_category_color_field($term_id) {
    if (isset($_POST['category_color'])) {
        update_term_meta($term_id, 'category_color', sanitize_hex_color($_POST['category_color']));
    }
}

add_action('rest_api_init', 'add_category_color_to_rest_api');
function add_category_color_to_rest_api() {
    register_rest_field('category', 'color', array(
        'get_callback' => function($term) {
            return get_term_meta($term['id'], 'category_color', true) ?: '#3B82F6';
        }
    ));
}

add_filter('rest_pre_serve_request', 'ensure_json_response', 10, 3);
function ensure_json_response($response, $server, $request) {
    if (strpos($request->get_route(), '/wp/v2/') !== false) {
        header('Content-Type: application/json; charset=utf-8');
    }
    return $response;
}

add_filter('rest_post_query', 'add_custom_meta_query_to_rest', 10, 2);
function add_custom_meta_query_to_rest($args, $request) {
    if (!empty($request['is_featured'])) {
        $args['meta_key'] = 'featured';
        $args['meta_value'] = '1';
    }

    if (!empty($request['is_trending'])) {
        $args['meta_key'] = 'trending';
        $args['meta_value'] = '1';
    }

    return $args;
}

add_action('rest_api_init', 'add_custom_query_params_to_rest');
function add_custom_query_params_to_rest() {
    register_rest_field('post', 'is_featured', array(
        'get_callback'    => null,
        'update_callback' => null,
        'schema'          => array(
            'description' => 'Filter by featured posts.',
            'type'        => 'boolean',
        ),
    ));
    register_rest_field('post', 'is_trending', array(
        'get_callback'    => null,
        'update_callback' => null,
        'schema'          => array(
            'description' => 'Filter by trending posts.',
            'type'        => 'boolean',
        ),
    ));
}

// ============================================================================
// GITHUB ACTIONS TRIGGER
// ============================================================================

add_action('save_post', 'trigger_github_action_on_publish', 99, 2);
function trigger_github_action_on_publish($ID, $post) {
    if ((defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) || wp_is_post_revision($ID) || $post->post_type !== 'post' || $post->post_status !== 'publish') {
        return;
    }

    $transient_key = 'github_action_triggered_' . $ID;
    if (get_transient($transient_key)) {
        error_log('GitHub Action trigger for post ' . $ID . ' skipped: Debounce lock is active.');
        return;
    }

    if (!defined('GITHUB_PAT')) {
        error_log('GitHub PAT is not defined in wp-config.php for workflow trigger.');
        return;
    }
    
    set_transient($transient_key, true, 2 * MINUTE_IN_SECONDS);

    $token = GITHUB_PAT;
    $repo = 'sainath-reddiee/dataengineer';
    $url = "https://api.github.com/repos/{$repo}/dispatches";

    $body = wp_json_encode([
        'event_type' => 'post-published',
        'client_payload' => [
            'post_id' => $ID,
            'post_title' => $post->post_title
        ]
    ]);

    $args = [
        'body'    => $body,
        'headers' => [
            'Content-Type'  => 'application/json',
            'Accept'        => 'application/vnd.github.v3+json',
            'Authorization' => 'Bearer ' . $token,
            'User-Agent'    => 'WordPress-GitHub-Action-Trigger'
        ],
        'timeout' => 15,
        // Wait for GitHub to accept the dispatch. Non-blocking requests are
        // often killed when the PHP request ends, so new posts never SSG.
        'blocking' => true
    ];

    $response = wp_remote_post($url, $args);

    if (is_wp_error($response)) {
        error_log('GitHub Action trigger failed to dispatch: ' . $response->get_error_message());
        delete_transient($transient_key);
    } else {
        $code = wp_remote_retrieve_response_code($response);
        if ($code >= 200 && $code < 300) {
            error_log('Successfully dispatched GitHub Action trigger for post: ' . $post->post_title);
        } else {
            error_log('GitHub Action trigger returned HTTP ' . $code . ' for post: ' . $post->post_title);
            delete_transient($transient_key);
        }
    }
}

// App subdomain lockdown phase 1 (23 Dec 2026): app. is the WordPress
// backend only. Public HTML 301s to the main site (logged-in exempt),
// every response carries X-Robots-Tag noindex, robots.txt disallows all.
// wp-json/wp-admin/login/uploads are exempt from the redirect because the
// main site fetches the API at browser runtime and hotlinks uploads.
add_action('template_redirect', 'add_noindex_header');
function add_noindex_header() {
    if (!isset($_SERVER['HTTP_HOST']) || strpos($_SERVER['HTTP_HOST'], 'app.dataengineerhub.blog') === false) {
        return;
    }
    header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet', true);
    if (is_user_logged_in()) {
        return;
    }
    if (is_singular('post')) {
        $slug = get_post_field('post_name', get_post());
        if ($slug) {
            wp_redirect('https://dataengineerhub.blog/articles/' . $slug . '/', 301);
            exit;
        }
    }
    wp_redirect('https://dataengineerhub.blog/', 301);
    exit;
}

add_filter('robots_txt', function ($output) {
    if (isset($_SERVER['HTTP_HOST']) && strpos($_SERVER['HTTP_HOST'], 'app.dataengineerhub.blog') !== false) {
        return "User-agent: *\nDisallow: /\n";
    }
    return $output;
});

add_action('login_init', function () {
    header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet', true);
});

add_filter('rest_pre_serve_request', function ($served) {
    header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet', true);
    return $served;
});

// Yoast still emits index,follow + a canonical to app.dataengineerhub.blog.
// The HTTP header above is not enough — reviewers and Googlebot also read
// the HTML robots/canonical tags. Force both to the public site.
add_filter('wpseo_robots', function ($robots) {
    if (isset($_SERVER['HTTP_HOST']) && strpos($_SERVER['HTTP_HOST'], 'app.dataengineerhub.blog') !== false) {
        return 'noindex, nofollow';
    }
    return $robots;
});

add_filter('wpseo_canonical', function ($canonical) {
    if (!isset($_SERVER['HTTP_HOST']) || strpos($_SERVER['HTTP_HOST'], 'app.dataengineerhub.blog') === false) {
        return $canonical;
    }
    if (is_singular('post')) {
        $slug = get_post_field('post_name', get_post());
        if ($slug) {
            return 'https://dataengineerhub.blog/articles/' . $slug . '/';
        }
    }
    return 'https://dataengineerhub.blog/';
});

// ============================================================================
// RELATED POSTS & TAGS
// ============================================================================

add_action('rest_api_init', 'register_related_posts_endpoint');
function register_related_posts_endpoint() {
    register_rest_route('wp/v2', '/posts/(?P<id>\d+)/related', array(
        'methods' => 'GET',
        'callback' => 'get_related_posts_by_id',
        'permission_callback' => '__return_true',
        'args' => array(
            'id' => array(
                'validate_callback' => function($param, $request, $key) {
                    return is_numeric($param);
                }
            ),
        ),
    ));
}

add_action('rest_api_init', 'add_tags_to_rest_api');
function add_tags_to_rest_api() {
    register_rest_field('post', 'post_tags', array(
        'get_callback' => function($post) {
            $tags = get_the_tags($post['id']);
            if (!$tags || is_wp_error($tags)) {
                return [];
            }
            
            return array_map(function($tag) {
                return array(
                    'id' => $tag->term_id,
                    'name' => $tag->name,
                    'slug' => $tag->slug,
                    'link' => get_tag_link($tag->term_id)
                );
            }, $tags);
        }
    ));
}

function get_related_posts_by_id($data) {
    $post_id = $data['id'];
    $post = get_post($post_id);

    // Same 404 for drafts and private posts, so their IDs cannot be probed.
    if (empty($post) || $post->post_status !== 'publish' || $post->post_password !== '') {
        return new WP_Error('not_found', 'Post not found', array('status' => 404));
    }

    $tags = wp_get_post_tags($post_id, array('fields' => 'ids'));
    $cats = wp_get_post_categories($post_id, array('fields' => 'ids'));

    $args = array(
        'post__not_in' => array($post_id),
        'posts_per_page' => 3,
        'ignore_sticky_posts' => 1,
        'orderby' => 'rand',
    );

    if (!empty($tags)) {
        $args['tag__in'] = $tags;
    } elseif (!empty($cats)) {
        $args['category__in'] = $cats;
    }

    $related_query = new WP_Query($args);

    if (!$related_query->have_posts() && !empty($cats)) {
        $args['tag__in'] = null;
        $args['category__in'] = $cats;
        $related_query = new WP_Query($args);
    }
    
    $related_posts = array();
    while ($related_query->have_posts()) {
        $related_query->the_post();
        $related_post_id = get_the_ID();
        
        $image_url = get_the_post_thumbnail_url($related_post_id, 'large');
        if (!$image_url) {
            $image_url = 'https://images.unsplash.com/photo-1595872018818-97555653a011?w=800&h=600&fit=crop';
        }

        $categories = get_the_category($related_post_id);
        $primary_category = !empty($categories) ? $categories[0]->name : 'Uncategorized';
        
        $post_data = array(
            'id' => $related_post_id,
            'slug' => get_post_field('post_name', $related_post_id),
            'title' => array('rendered' => get_the_title()),
            'excerpt' => array('rendered' => get_the_excerpt()),
            'date' => get_the_date('c'),
            '_embedded' => array(
                'wp:featuredmedia' => array(
                    array('source_url' => $image_url)
                ),
                'wp:term' => array(
                    array(
                        array('name' => $primary_category)
                    )
                ),
                'author' => array(
                    array('name' => get_the_author())
                )
            )
        );
        $related_posts[] = $post_data;
    }
    wp_reset_postdata();

    return new WP_REST_Response($related_posts, 200);
}

// ============================================================================
// PERFORMANCE OPTIMIZATIONS
// ============================================================================

add_filter('rest_prepare_post', 'optimize_rest_post_response', 10, 3);
function optimize_rest_post_response($response, $post, $request) {
    $params = $request->get_params();
    
    if (isset($params['context']) && $params['context'] === 'edit') {
        return $response;
    }
    
    if (!isset($params['slug']) || empty($params['slug'])) {
        return $response;
    }
    
    $data = $response->get_data();
    
    if (!isset($data['featured_image_url'])) {
        $featured_image_id = get_post_thumbnail_id($post->ID);
        if ($featured_image_id) {
            $image_url = wp_get_attachment_image_url($featured_image_id, 'large');
            $data['featured_image_url'] = $image_url ?: null;
            $response->set_data($data);
        }
    }
    
    return $response;
}

add_action('template_redirect', 'enable_http2_server_push');
function enable_http2_server_push() {
    if (is_singular('post')) {
        header('Link: </wp-content/themes/your-theme/style.css>; rel=preload; as=style', false);
    }
}

add_filter('wp_get_attachment_image_src', 'optimize_image_src', 10, 4);
function optimize_image_src($image, $attachment_id, $size, $icon) {
    if (!$image) return $image;
    
    if (is_array($image) && isset($image[0])) {
        $url = $image[0];
        
        if (strpos($url, '?') === false) {
            $image[0] = $url . '?w=' . $image[1] . '&quality=85';
        }
    }
    
    return $image;
}

add_filter('rest_post_dispatch', 'add_rest_cache_headers', 10, 3);
function add_rest_cache_headers($result, $server, $request) {
    $route = $request->get_route();
    
    // Public caching only for anonymous reads; drafts and context=edit
    // responses for logged-in users must never land in a shared cache.
    if (strpos($route, '/wp/v2/posts') !== false && !is_user_logged_in() && $request->get_method() === 'GET') {
        $result->header('Cache-Control', 'public, max-age=300, s-maxage=600');
        $result->header('Vary', 'Accept-Encoding');
    }
    
    return $result;
}

add_action('wp_head', 'preload_featured_image', 1);
function preload_featured_image() {
    if (is_singular('post')) {
        $post_id = get_the_ID();
        $featured_image_id = get_post_thumbnail_id($post_id);
        
        if ($featured_image_id) {
            $image_url = wp_get_attachment_image_url($featured_image_id, 'large');
            if ($image_url) {
                echo '<link rel="preload" as="image" href="' . esc_url($image_url) . '" fetchpriority="high">' . "\n";
            }
        }
    }
}

add_filter('rest_post_query', 'optimize_rest_post_query', 10, 2);
function optimize_rest_post_query($args, $request) {
    $args['update_post_meta_cache'] = false;
    $args['update_post_term_cache'] = true;
    
    $params = $request->get_params();
    if (isset($params['slug']) && !empty($params['slug'])) {
        $args['update_post_term_cache'] = true;
    }
    
    return $args;
}

add_filter('script_loader_tag', 'defer_non_critical_scripts', 10, 3);
function defer_non_critical_scripts($tag, $handle, $src) {
    $defer_scripts = array(
        'wp-embed',
        'comment-reply'
    );
    
    if (in_array($handle, $defer_scripts)) {
        return str_replace(' src', ' defer src', $tag);
    }
    
    return $tag;
}

add_filter('rest_prepare_post', 'limit_rest_api_fields', 10, 3);
function limit_rest_api_fields($response, $post, $request) {
    if (is_admin() || (defined('REST_REQUEST') && REST_REQUEST)) {
        $referer = wp_get_referer();
        if ($referer && strpos($referer, 'wp-admin') !== false) {
            return $response;
        }
    }
    
    $params = $request->get_params();
    
    if (isset($params['context']) && $params['context'] === 'edit') {
        return $response;
    }
    
    if (isset($params['_fields'])) {
        return $response;
    }
    
    if (isset($params['_embed']) || $request->get_param('_embed')) {
        return $response;
    }
    
    if (!isset($params['slug']) || empty($params['slug'])) {
        $data = $response->get_data();
        
        $minimal_data = array(
            'id' => $data['id'],
            'slug' => $data['slug'],
            'title' => $data['title'],
            'excerpt' => $data['excerpt'],
            'date' => $data['date'],
            'featured_image_url' => get_the_post_thumbnail_url($post->ID, 'medium'),
            '_embedded' => isset($data['_embedded']) ? array(
                'wp:featuredmedia' => $data['_embedded']['wp:featuredmedia'] ?? [],
                'wp:term' => $data['_embedded']['wp:term'] ?? []
            ) : []
        );
        
        $response->set_data($minimal_data);
    }
    
    return $response;
}

add_action('init', 'enable_output_buffering');
function enable_output_buffering() {
    if (!is_admin() && !defined('DOING_AJAX')) {
        ob_start('ob_gzhandler');
    }
}

add_filter('rest_endpoints', 'disable_unused_rest_endpoints');
function disable_unused_rest_endpoints($endpoints) {
    $unused_endpoints = array(
        '/wp/v2/users',
        '/wp/v2/comments',
        '/wp/v2/settings',
        '/wp/v2/themes',
        '/wp/v2/plugins',
        '/wp/v2/block-types',
        '/wp/v2/block-renderer'
    );
    
    foreach ($unused_endpoints as $endpoint) {
        if (isset($endpoints[$endpoint])) {
            unset($endpoints[$endpoint]);
        }
    }
    // Also /wp/v2/users/<id> and /wp/v2/users/me (user enumeration). Logged-in
    // editors keep them so the block editor's author picker still works.
    if (!current_user_can('edit_posts')) {
        foreach (array_keys($endpoints) as $route) {
            if (strpos($route, '/wp/v2/users') === 0) {
                unset($endpoints[$route]);
            }
        }
    }
    
    return $endpoints;
}

add_action('pre_get_posts', 'optimize_rest_api_queries');
function optimize_rest_api_queries($query) {
    if (!defined('REST_REQUEST') || !REST_REQUEST) {
        return;
    }
    
    $query->set('no_found_rows', false);
    $query->set('cache_results', true);
    $query->set('update_post_term_cache', true);
    $query->set('update_post_meta_cache', false);
}

add_action('send_headers', 'add_expires_headers');
function add_expires_headers() {
    if (!is_admin()) {
        header('Expires: ' . gmdate('D, d M Y H:i:s', time() + 31536000) . ' GMT');
    }
}

add_filter('rest_pre_serve_request', 'optimize_rest_response', 10, 4);
function optimize_rest_response($served, $result, $request, $server) {
    if (defined('WP_DEBUG') && WP_DEBUG) {
        $time = timer_stop(0, 3);
        header('X-Response-Time: ' . $time . 's');
    }
    
    return $served;
}

add_filter('the_content', 'add_lazy_loading_to_images');
function add_lazy_loading_to_images($content) {
    if (is_feed() || is_admin()) {
        return $content;
    }
    
    $content = preg_replace('/<img(.*?)>/', '<img$1 loading="lazy">', $content);
    
    return $content;
}

add_action('rest_api_init', 'register_minimal_rest_fields');
function register_minimal_rest_fields() {
    register_rest_field('post', 'optimized_image', array(
        'get_callback' => function($post) {
            $image_id = get_post_thumbnail_id($post['id']);
            if (!$image_id) return null;
            
            return array(
                'thumbnail' => wp_get_attachment_image_url($image_id, 'thumbnail'),
                'medium' => wp_get_attachment_image_url($image_id, 'medium'),
                'large' => wp_get_attachment_image_url($image_id, 'large')
            );
        },
        'schema' => array(
            'description' => 'Optimized image URLs',
            'type' => 'object'
        )
    ));
}

// ============================================================================
// CATEGORY FIXES FOR REST API
// ============================================================================

add_filter('rest_prepare_post', 'force_categories_in_rest_response', 999, 3);
function force_categories_in_rest_response($response, $post, $request) {
    $params = $request->get_params();
    
    if (isset($params['context']) && $params['context'] === 'edit') {
        return $response;
    }
    
    $data = $response->get_data();
    
    $categories = get_the_category($post->ID);
    
    error_log("REST API Response for post {$post->ID}: Found " . count($categories) . " categories");
    
    $filtered_categories = $categories;
    if (count($categories) > 1) {
        $filtered_categories = array_filter($categories, function($cat) {
            return $cat->slug !== 'uncategorized';
        });
        $filtered_categories = array_values($filtered_categories);
    }
    
    $category_data = array();
    foreach ($filtered_categories as $category) {
        $category_data[] = array(
            'id' => $category->term_id,
            'name' => $category->name,
            'slug' => $category->slug,
            'link' => get_category_link($category->term_id),
            'taxonomy' => 'category'
        );
    }
    
    if (!isset($data['_embedded'])) {
        $data['_embedded'] = array();
    }
    
    if (!isset($data['_embedded']['wp:term'])) {
        $data['_embedded']['wp:term'] = array();
    }
    
    $data['_embedded']['wp:term'][0] = $category_data;
    
    if (!empty($category_data)) {
        $data['category_name'] = $category_data[0]['name'];
        $data['category_slug'] = $category_data[0]['slug'];
        $data['primary_category'] = $category_data[0];
    } else {
        $data['category_name'] = 'Uncategorized';
        $data['category_slug'] = 'uncategorized';
        $data['primary_category'] = array(
            'id' => 1,
            'name' => 'Uncategorized',
            'slug' => 'uncategorized',
            'link' => get_category_link(1)
        );
    }
    
    $data['all_categories'] = $category_data;
    
    $response->set_data($data);
    
    return $response;
}

add_filter('rest_post_query', 'ensure_embed_works', 10, 2);
function ensure_embed_works($args, $request) {
    $args['update_post_term_cache'] = true;
    
    return $args;
}

add_action('rest_api_init', 'register_explicit_category_fields');
function register_explicit_category_fields() {
    register_rest_field('post', 'category_name', array(
        'get_callback' => function($post) {
            $categories = get_the_category($post['id']);
            
            if (count($categories) > 1) {
                $categories = array_filter($categories, function($cat) {
                    return $cat->slug !== 'uncategorized';
                });
                $categories = array_values($categories);
            }
            
            if (empty($categories)) {
                return 'Uncategorized';
            }
            
            return $categories[0]->name;
        },
        'update_callback' => null,
        'schema' => array(
            'description' => 'Primary category name',
            'type' => 'string',
            'context' => array('view', 'edit', 'embed')
        )
    ));
    
    register_rest_field('post', 'category_slug', array(
        'get_callback' => function($post) {
            $categories = get_the_category($post['id']);
            
            if (count($categories) > 1) {
                $categories = array_filter($categories, function($cat) {
                    return $cat->slug !== 'uncategorized';
                });
                $categories = array_values($categories);
            }
            
            if (empty($categories)) {
                return 'uncategorized';
            }
            
            return $categories[0]->slug;
        },
        'update_callback' => null,
        'schema' => array(
            'description' => 'Primary category slug',
            'type' => 'string',
            'context' => array('view', 'edit', 'embed')
        )
    ));
    
    register_rest_field('post', 'all_categories', array(
        'get_callback' => function($post) {
            $categories = get_the_category($post['id']);
            
            if (count($categories) > 1) {
                $categories = array_filter($categories, function($cat) {
                    return $cat->slug !== 'uncategorized';
                });
                $categories = array_values($categories);
            }
            
            $result = array();
            foreach ($categories as $cat) {
                $result[] = array(
                    'id' => $cat->term_id,
                    'name' => $cat->name,
                    'slug' => $cat->slug,
                    'link' => get_category_link($cat->term_id)
                );
            }
            
            return $result;
        },
        'update_callback' => null,
        'schema' => array(
            'description' => 'All categories for this post',
            'type' => 'array',
            'context' => array('view', 'edit', 'embed')
        )
    ));
}

add_action('save_post', 'auto_remove_uncategorized_if_has_others', 1000, 3);
function auto_remove_uncategorized_if_has_others($post_id, $post, $update) {
    if (wp_is_post_revision($post_id)) return;
    if ($post->post_type !== 'post') return;
    if ($post->post_status !== 'publish') return;
    
    $categories = wp_get_post_categories($post_id);
    
    if (count($categories) > 1 && in_array(1, $categories)) {
        error_log("🧹 Auto-removing Uncategorized from post {$post_id} (has other categories)");
        
        $categories = array_diff($categories, array(1));
        
        remove_action('save_post', 'auto_remove_uncategorized_if_has_others', 1000, 3);
        wp_set_post_categories($post_id, $categories, false);
        add_action('save_post', 'auto_remove_uncategorized_if_has_others', 1000, 3);
        
        clear_all_caches();
    }
}

add_action('set_object_terms', 'clear_rest_cache_on_category_change', 10, 6);
function clear_rest_cache_on_category_change($object_id, $terms, $tt_ids, $taxonomy, $append, $old_tt_ids) {
    if ($taxonomy === 'category') {
        clear_all_caches();
        
        delete_transient('rest_api_post_' . $object_id);
        
        error_log("🧹 Cleared REST cache for post {$object_id} after category change");
    }
}

add_action('rest_api_init', 'register_category_debug_endpoint');
function register_category_debug_endpoint() {
    register_rest_route('wp/v2', '/debug/categories/(?P<id>\d+)', array(
        'methods' => 'GET',
        'callback' => 'debug_post_categories_endpoint',
        'permission_callback' => function ($request) {
            return current_user_can('edit_post', (int) $request['id']);
        },
        'args' => array(
            'id' => array(
                'validate_callback' => function($param) {
                    return is_numeric($param);
                }
            ),
        ),
    ));
}

function debug_post_categories_endpoint($data) {
    $post_id = $data['id'];
    $post = get_post($post_id);
    
    if (!$post) {
        return new WP_Error('not_found', 'Post not found', array('status' => 404));
    }
    
    $categories = get_the_category($post_id);
    $category_ids = wp_get_post_categories($post_id);
    
    return array(
        'post_id' => $post_id,
        'post_title' => $post->post_title,
        'post_status' => $post->post_status,
        'category_ids' => $category_ids,
        'categories_raw' => array_map(function($cat) {
            return array(
                'id' => $cat->term_id,
                'name' => $cat->name,
                'slug' => $cat->slug,
                'count' => $cat->count
            );
        }, $categories),
        'category_count' => count($categories),
        'has_uncategorized' => in_array(1, $category_ids),
        'auto_categorized' => get_post_meta($post_id, '_auto_categorized', true),
        'categorization_mode' => get_post_meta($post_id, '_auto_categorization_mode', true),
        'detected_categories' => get_post_meta($post_id, '_detected_categories', true)
    );
}

add_action('admin_init', 'maybe_run_category_cleanup', 1);
function maybe_run_category_cleanup() {
    $cleanup_done = get_option('rest_api_category_cleanup_done', false);
    
    if (!$cleanup_done && current_user_can('manage_options')) {
        $posts = get_posts(array(
            'post_type' => 'post',
            'post_status' => 'publish',
            'posts_per_page' => -1,
            'fields' => 'ids'
        ));
        
        $cleaned = 0;
        foreach ($posts as $post_id) {
            $cats = wp_get_post_categories($post_id);
            if (count($cats) > 1 && in_array(1, $cats)) {
                $cats = array_diff($cats, array(1));
                wp_set_post_categories($post_id, $cats, false);
                $cleaned++;
            }
        }
        
        if ($cleaned > 0) {
            error_log("🧹 Initial cleanup: Removed Uncategorized from {$cleaned} posts");
            clear_all_caches();
        }
        
        update_option('rest_api_category_cleanup_done', true);
    }
}

// ============================================================================
// CATEGORY CHECKER ADMIN PAGE
// ============================================================================

add_action('admin_menu', 'add_category_checker_menu');
function add_category_checker_menu() {
    add_menu_page(
        'Category Checker',
        'Check Categories',
        'manage_options',
        'category-checker',
        'render_category_checker_page',
        'dashicons-search',
        100
    );
}

function render_category_checker_page() {
    if (!current_user_can('manage_options')) {
        return;
    }
    
    ?>
    <div class="wrap">
        <h1>🔍 Category Checker</h1>
        
        <style>
            .category-table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 20px;
                background: white;
            }
            .category-table th {
                background: #0073aa;
                color: white;
                padding: 12px;
                text-align: left;
            }
            .category-table td {
                padding: 12px;
                border-bottom: 1px solid #ddd;
            }
            .category-table tr:hover {
                background: #f5f5f5;
            }
            .badge {
                display: inline-block;
                padding: 4px 8px;
                border-radius: 3px;
                font-size: 12px;
                margin-right: 5px;
            }
            .badge-success {
                background: #4caf50;
                color: white;
            }
            .badge-error {
                background: #f44336;
                color: white;
            }
            .badge-warning {
                background: #ff9800;
                color: white;
            }
        </style>
        
        <?php
        $posts = get_posts(array(
            'post_type' => 'post',
            'post_status' => 'publish',
            'posts_per_page' => 20,
            'orderby' => 'date',
            'order' => 'DESC'
        ));
        
        echo '<h2>Latest ' . count($posts) . ' Published Posts</h2>';
        echo '<table class="category-table">';
        echo '<thead>';
        echo '<tr>';
        echo '<th>Post Title</th>';
        echo '<th>Categories (Backend)</th>';
        echo '<th>Category IDs</th>';
        echo '<th>REST API Response</th>';
        echo '<th>Status</th>';
        echo '</tr>';
        echo '</thead>';
        echo '<tbody>';
        
        foreach ($posts as $post) {
            $categories = get_the_category($post->ID);
            $category_ids = wp_get_post_categories($post->ID);
            $auto_categorized = get_post_meta($post->ID, '_auto_categorized', true);
            
            $rest_request = new WP_REST_Request('GET', '/wp/v2/posts/' . $post->ID);
            $rest_request->set_param('_embed', true);
            $rest_server = rest_get_server();
            $rest_response = $rest_server->dispatch($rest_request);
            $rest_data = $rest_response->get_data();
            
            $embedded_cats = isset($rest_data['_embedded']['wp:term'][0]) ? $rest_data['_embedded']['wp:term'][0] : [];
            
            $category_name = isset($rest_data['category_name']) ? $rest_data['category_name'] : 'NOT SET';
            $category_slug = isset($rest_data['category_slug']) ? $rest_data['category_slug'] : 'NOT SET';
            
            echo '<tr>';
            
            echo '<td><strong>' . esc_html($post->post_title) . '</strong><br>';
            echo '<small>ID: ' . $post->ID . '</small></td>';
            
            echo '<td>';
            if (empty($categories)) {
                echo '<span class="badge badge-error">NO CATEGORIES</span>';
            } else {
                foreach ($categories as $cat) {
                    $badge_class = $cat->slug === 'uncategorized' ? 'badge-warning' : 'badge-success';
                    echo '<span class="badge ' . $badge_class . '">' . esc_html($cat->name) . '</span>';
                }
            }
            echo '</td>';
            
            echo '<td>' . implode(', ', $category_ids) . '</td>';
            
            echo '<td>';
            echo '<strong>Custom Fields:</strong><br>';
            echo 'category_name: <code>' . esc_html($category_name) . '</code><br>';
            echo 'category_slug: <code>' . esc_html($category_slug) . '</code><br><br>';
            
            echo '<strong>Embedded Categories (' . count($embedded_cats) . '):</strong><br>';
            if (empty($embedded_cats)) {
                echo '<span class="badge badge-error">EMPTY!</span>';
            } else {
                foreach ($embedded_cats as $cat) {
                    echo '<span class="badge badge-success">' . esc_html($cat['name']) . '</span>';
                }
            }
            echo '</td>';
            
            echo '<td>';
            if (empty($categories)) {
                echo '<span class="badge badge-error">❌ NO CATS</span>';
            } elseif (count($categories) === 1 && $categories[0]->slug === 'uncategorized') {
                echo '<span class="badge badge-warning">⚠️ UNCATEGORIZED</span>';
            } elseif (empty($embedded_cats)) {
                echo '<span class="badge badge-error">❌ NOT IN REST</span>';
            } elseif ($category_name === 'Uncategorized' && count($categories) > 1) {
                echo '<span class="badge badge-warning">⚠️ WRONG DISPLAY</span>';
            } else {
                echo '<span class="badge badge-success">✅ OK</span>';
            }
            
            if ($auto_categorized === '1') {
                echo '<br><span class="badge badge-success">🤖 Auto</span>';
            }
            echo '</td>';
            
            echo '</tr>';
        }
        
        echo '</tbody>';
        echo '</table>';
        
        $total = count($posts);
        $uncategorized = 0;
        $properly_categorized = 0;
        
        foreach ($posts as $post) {
            $cats = get_the_category($post->ID);
            if (empty($cats) || (count($cats) === 1 && $cats[0]->slug === 'uncategorized')) {
                $uncategorized++;
            } else {
                $properly_categorized++;
            }
        }
        
        echo '<h2>Summary</h2>';
        echo '<p><strong>Total Posts:</strong> ' . $total . '</p>';
        echo '<p><strong>Properly Categorized:</strong> ' . $properly_categorized . ' (' . round(($properly_categorized/$total)*100, 1) . '%)</p>';
        echo '<p><strong>Uncategorized:</strong> ' . $uncategorized . ' (' . round(($uncategorized/$total)*100, 1) . '%)</p>';
        
        echo '<h2>Quick Tests</h2>';
        echo '<p><a href="' . get_rest_url(null, 'wp/v2/posts?per_page=5&_embed') . '" target="_blank" class="button">View REST API Response</a></p>';
        ?>
        
        <h2>Fix Actions</h2>
        <form method="post" style="margin-top: 20px;">
            <?php wp_nonce_field('fix_categories_action', 'fix_categories_nonce'); ?>
            
            <p>
                <button type="submit" name="remove_uncategorized" class="button button-primary">
                    🧹 Remove "Uncategorized" from Posts with Other Categories
                </button>
            </p>
            
            <p>
                <button type="submit" name="recategorize_all" class="button button-secondary">
                    🔄 Re-run Categorization for All Posts
                </button>
            </p>
        </form>
        
        <?php
        if (isset($_POST['remove_uncategorized']) && check_admin_referer('fix_categories_action', 'fix_categories_nonce')) {
            $fixed = 0;
            foreach ($posts as $post) {
                $cats = wp_get_post_categories($post->ID);
                if (count($cats) > 1 && in_array(1, $cats)) {
                    $cats = array_diff($cats, array(1));
                    wp_set_post_categories($post->ID, $cats, false);
                    $fixed++;
                }
            }
            echo '<div class="notice notice-success"><p>✅ Removed Uncategorized from ' . $fixed . ' posts!</p></div>';
            echo '<script>window.location.reload();</script>';
        }
        
        if (isset($_POST['recategorize_all']) && check_admin_referer('fix_categories_action', 'fix_categories_nonce')) {
            foreach ($posts as $post) {
                delete_transient('processing_auto_categories_' . $post->ID);
                enhanced_auto_assign_categories_universal($post->ID, $post, true);
            }
            echo '<div class="notice notice-success"><p>✅ Re-categorized all posts!</p></div>';
            echo '<script>setTimeout(function(){ window.location.reload(); }, 2000);</script>';
        }
        ?>
    </div>
    <?php
}

// ============================================================================
// FEATURED IMAGE FIX
// ============================================================================

function force_featured_image_metabox() {
    $screen = get_current_screen();
    if ($screen && $screen->id === 'post') {
        remove_meta_box('postimagediv', 'post', 'side');
        add_meta_box('postimagediv', __('Featured Image'), 'post_thumbnail_meta_box', 'post', 'side', 'low');
    }
}
add_action('do_meta_boxes', 'force_featured_image_metabox', 10);

function ensure_featured_image_support() {
    add_theme_support('post-thumbnails');
    add_post_type_support('post', 'thumbnail');
}
add_action('after_setup_theme', 'ensure_featured_image_support', 999);

function add_featured_image_admin_class($classes) {
    global $post_type;
    if ($post_type === 'post') {
        $classes .= ' has-featured-image-support';
    }
    return $classes;
}
add_filter('admin_body_class', 'add_featured_image_admin_class');

// ============================================================================
// ADMIN NOTICES
// ============================================================================

add_action('admin_notices', 'categorization_admin_notice');
function categorization_admin_notice() {
    $screen = get_current_screen();
    if ($screen && in_array($screen->id, array('post', 'edit-post'))) {
        echo '<div class="notice notice-info is-dismissible">';
        echo '<p><strong>✅ Enhanced Auto-Categorization Active:</strong> Meta boxes are enabled! Use "Category Control" and "Auto Category Detection" in the sidebar to manage categorization.</p>';
        echo '</div>';
    }
}

// ============================================================================
// CERTIFICATION HUB IMPLEMENTATION
// ============================================================================

add_action('init', 'register_certification_post_type');
function register_certification_post_type() {
    $labels = array(
        'name' => 'Certifications',
        'singular_name' => 'Certification',
        'menu_name' => 'Cert Hub',
        'add_new' => 'Add New',
        'add_new_item' => 'Add New Certification',
        'edit_item' => 'Edit Certification',
        'new_item' => 'New Certification',
        'view_item' => 'View Certification',
        'search_items' => 'Search Certifications',
        'not_found' => 'No certifications found',
        'not_found_in_trash' => 'No certifications in trash'
    );

    $args = array(
        'labels' => $labels,
        'public' => true,
        'has_archive' => true,
        'rewrite' => array('slug' => 'certifications'),
        'show_in_rest' => true,
        'supports' => array('title', 'editor', 'thumbnail', 'excerpt', 'custom-fields'),
        'menu_icon' => 'dashicons-awards',
        'menu_position' => 20,
        'capability_type' => 'post',
        'hierarchical' => false,
    );

    register_post_type('certification', $args);
}

add_action('init', 'register_certification_taxonomies');
function register_certification_taxonomies() {
    register_taxonomy('cert_provider', 'certification', array(
        'label' => 'Provider',
        'labels' => array(
            'name' => 'Providers',
            'singular_name' => 'Provider',
            'add_new_item' => 'Add New Provider',
        ),
        'rewrite' => array('slug' => 'cert-provider'),
        'hierarchical' => true,
        'show_in_rest' => true,
        'show_admin_column' => true,
    ));

    register_taxonomy('cert_level', 'certification', array(
        'label' => 'Level',
        'labels' => array(
            'name' => 'Levels',
            'singular_name' => 'Level',
        ),
        'rewrite' => array('slug' => 'cert-level'),
        'hierarchical' => true,
        'show_in_rest' => true,
        'show_admin_column' => true,
    ));

    register_taxonomy('resource_type', 'certification', array(
        'label' => 'Resource Type',
        'labels' => array(
            'name' => 'Resource Types',
            'singular_name' => 'Resource Type',
        ),
        'rewrite' => array('slug' => 'resource-type'),
        'hierarchical' => false,
        'show_in_rest' => true,
        'show_admin_column' => true,
    ));
}

add_action('add_meta_boxes', 'add_certification_meta_boxes');
function add_certification_meta_boxes() {
    add_meta_box(
        'certification_details',
        '🎓 Certification Details',
        'render_certification_meta_box',
        'certification',
        'normal',
        'high'
    );
}

function render_certification_meta_box($post) {
    wp_nonce_field('certification_meta_box', 'certification_meta_nonce');
    
    $cert_code = get_post_meta($post->ID, '_cert_code', true);
    $cert_official_name = get_post_meta($post->ID, '_cert_official_name', true);
    $exam_cost = get_post_meta($post->ID, '_cert_exam_cost', true);
    $duration = get_post_meta($post->ID, '_cert_duration', true);
    $passing_score = get_post_meta($post->ID, '_cert_passing_score', true);
    $questions_count = get_post_meta($post->ID, '_cert_questions_count', true);
    $difficulty = get_post_meta($post->ID, '_cert_difficulty', true);
    $download_url = get_post_meta($post->ID, '_cert_download_url', true);
    $premium = get_post_meta($post->ID, '_cert_premium', true);
    $featured = get_post_meta($post->ID, '_cert_featured', true);
    
    ?>
    <style>
        .cert-meta-row {
            margin-bottom: 15px;
            display: flex;
            align-items: center;
        }
        .cert-meta-row label {
            width: 180px;
            font-weight: 600;
        }
        .cert-meta-row input[type="text"],
        .cert-meta-row select {
            flex: 1;
            padding: 8px;
        }
    </style>
    
    <div class="cert-meta-row">
        <label>Certification Code:</label>
        <input type="text" name="cert_code" value="<?php echo esc_attr($cert_code); ?>" placeholder="e.g., SAA-C03" />
        <small style="margin-left: 10px; color: #666;">Official exam code</small>
    </div>
    
    <div class="cert-meta-row">
        <label>Official Name:</label>
        <input type="text" name="cert_official_name" value="<?php echo esc_attr($cert_official_name); ?>" placeholder="e.g., AWS Certified Solutions Architect - Associate" />
    </div>
    
    <div class="cert-meta-row">
        <label>Exam Cost:</label>
        <input type="text" name="cert_exam_cost" value="<?php echo esc_attr($exam_cost); ?>" placeholder="e.g., $150 USD" />
    </div>
    
    <div class="cert-meta-row">
        <label>Exam Duration:</label>
        <input type="text" name="cert_duration" value="<?php echo esc_attr($duration); ?>" placeholder="e.g., 130 minutes" />
    </div>
    
    <div class="cert-meta-row">
        <label>Passing Score:</label>
        <input type="text" name="cert_passing_score" value="<?php echo esc_attr($passing_score); ?>" placeholder="e.g., 720/1000" />
    </div>
    
    <div class="cert-meta-row">
        <label>Number of Questions:</label>
        <input type="text" name="cert_questions_count" value="<?php echo esc_attr($questions_count); ?>" placeholder="e.g., 65" />
    </div>
    
    <div class="cert-meta-row">
        <label>Difficulty Level:</label>
        <select name="cert_difficulty">
            <option value="">Select Difficulty</option>
            <option value="Beginner" <?php selected($difficulty, 'Beginner'); ?>>Beginner</option>
            <option value="Intermediate" <?php selected($difficulty, 'Intermediate'); ?>>Intermediate</option>
            <option value="Advanced" <?php selected($difficulty, 'Advanced'); ?>>Advanced</option>
            <option value="Expert" <?php selected($difficulty, 'Expert'); ?>>Expert</option>
        </select>
    </div>
    
    <div class="cert-meta-row">
        <label>Download URL (PDF):</label>
        <input type="text" name="cert_download_url" value="<?php echo esc_attr($download_url); ?>" placeholder="https://..." />
    </div>
    
    <div class="cert-meta-row">
        <label>
            <input type="checkbox" name="cert_premium" value="1" <?php checked($premium, '1'); ?> />
            Premium Content (requires subscription)
        </label>
    </div>
    
    <div class="cert-meta-row">
        <label>
            <input type="checkbox" name="cert_featured" value="1" <?php checked($featured, '1'); ?> />
            Featured Certification (show on homepage)
        </label>
    </div>
    <?php
}

add_action('save_post', 'save_certification_meta_box');
function save_certification_meta_box($post_id) {
    if (!isset($_POST['certification_meta_nonce']) || !wp_verify_nonce($_POST['certification_meta_nonce'], 'certification_meta_box')) {
        return;
    }
    
    if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
    if (!current_user_can('edit_post', $post_id)) return;
    
    $fields = array(
        'cert_code',
        'cert_official_name',
        'cert_exam_cost',
        'cert_duration',
        'cert_passing_score',
        'cert_questions_count',
        'cert_difficulty',
        'cert_download_url',
    );
    
    foreach ($fields as $field) {
        if (isset($_POST[$field])) {
            update_post_meta($post_id, '_' . $field, sanitize_text_field($_POST[$field]));
        }
    }
    
    update_post_meta($post_id, '_cert_premium', isset($_POST['cert_premium']) ? '1' : '0');
    update_post_meta($post_id, '_cert_featured', isset($_POST['cert_featured']) ? '1' : '0');
    
    if (!get_post_meta($post_id, '_cert_downloads_count', true)) {
        update_post_meta($post_id, '_cert_downloads_count', 0);
    }
}

add_action('rest_api_init', 'register_certification_rest_fields');
function register_certification_rest_fields() {
    $meta_fields = array(
        'cert_code',
        'cert_official_name',
        'cert_exam_cost',
        'cert_duration',
        'cert_passing_score',
        'cert_questions_count',
        'cert_difficulty',
        'cert_download_url',
        'cert_premium',
        'cert_featured',
        'cert_downloads_count',
    );
    
    foreach ($meta_fields as $field) {
        register_rest_field('certification', $field, array(
            'get_callback' => function($post) use ($field) {
                return get_post_meta($post['id'], '_' . $field, true);
            },
            'schema' => array(
                'description' => ucwords(str_replace('_', ' ', $field)),
                'type' => 'string',
            )
        ));
    }
    
    register_rest_field('certification', 'provider', array(
        'get_callback' => function($post) {
            $terms = get_the_terms($post['id'], 'cert_provider');
            if (!$terms || is_wp_error($terms)) return null;
            return array(
                'id' => $terms[0]->term_id,
                'name' => $terms[0]->name,
                'slug' => $terms[0]->slug,
            );
        }
    ));
    
    register_rest_field('certification', 'level', array(
        'get_callback' => function($post) {
            $terms = get_the_terms($post['id'], 'cert_level');
            if (!$terms || is_wp_error($terms)) return null;
            return array(
                'id' => $terms[0]->term_id,
                'name' => $terms[0]->name,
                'slug' => $terms[0]->slug,
            );
        }
    ));
    
    register_rest_field('certification', 'resource_types', array(
        'get_callback' => function($post) {
            $terms = get_the_terms($post['id'], 'resource_type');
            if (!$terms || is_wp_error($terms)) return array();
            return array_map(function($term) {
                return array(
                    'id' => $term->term_id,
                    'name' => $term->name,
                    'slug' => $term->slug,
                );
            }, $terms);
        }
    ));
}

add_action('rest_api_init', 'register_certification_endpoints');
function register_certification_endpoints() {
    register_rest_route('wp/v2', '/certifications/featured', array(
        'methods' => 'GET',
        'callback' => 'get_featured_certifications',
        'permission_callback' => '__return_true',
    ));
    
    register_rest_route('wp/v2', '/certifications/provider/(?P<slug>[a-zA-Z0-9-]+)', array(
        'methods' => 'GET',
        'callback' => 'get_certifications_by_provider',
        'permission_callback' => '__return_true',
    ));
    
    register_rest_route('wp/v2', '/certifications-by-taxonomy/(?P<taxonomy>[a-zA-Z0-9_]+)/(?P<slug>[a-zA-Z0-9-]+)', array(
        'methods' => 'GET',
        'callback' => 'get_certifications_by_taxonomy',
        'permission_callback' => '__return_true',
    ));

    register_rest_route('wp/v2', '/certifications/(?P<id>\d+)/download', array(
        'methods' => 'POST',
        'callback' => 'track_certification_download',
        'permission_callback' => '__return_true',
    ));
    
    register_rest_route('wp/v2', '/certifications/stats', array(
        'methods' => 'GET',
        'callback' => 'get_certification_stats',
        'permission_callback' => '__return_true',
    ));
}

function get_certifications_by_taxonomy($request) {
    $taxonomy = $request['taxonomy'];
    $slug = $request['slug'];

    $args = array(
        'post_type' => 'certification',
        'post_status' => 'publish',
        'posts_per_page' => -1,
        'tax_query' => array(
            array(
                'taxonomy' => $taxonomy,
                'field'    => 'slug',
                'terms'    => $slug,
            ),
        ),
    );

    // Only real taxonomies of this post type, password-protected items skipped,
    // and always the public "view" context: ?context=edit would otherwise
    // return raw content and the post password to anonymous callers.
    if (!in_array($taxonomy, get_object_taxonomies('certification'), true)) {
        return new WP_REST_Response(array(), 200);
    }
    $args['has_password'] = false;
    $request->set_param('context', 'view');

    $query = new WP_Query($args);
    $controller = new WP_REST_Posts_Controller('certification');
    $response = array();

    foreach ($query->posts as $post) {
        $data = $controller->prepare_item_for_response($post, $request);
        $response[] = $controller->prepare_response_for_collection($data);
    }

    return new WP_REST_Response($response, 200);
}

function get_featured_certifications($request) {
    $args = array(
        'post_type' => 'certification',
        'post_status' => 'publish',
        'posts_per_page' => 6,
        'meta_query' => array(
            array(
                'key' => '_cert_featured',
                'value' => '1',
            )
        )
    );
    
    $query = new WP_Query($args);
    $certifications = array();
    
    foreach ($query->posts as $post) {
        $certifications[] = prepare_certification_response($post);
    }
    
    return new WP_REST_Response($certifications, 200);
}

function get_certifications_by_provider($request) {
    $slug = $request['slug'];
    
    $args = array(
        'post_type' => 'certification',
        'post_status' => 'publish',
        'posts_per_page' => -1,
        'tax_query' => array(
            array(
                'taxonomy' => 'cert_provider',
                'field' => 'slug',
                'terms' => $slug,
            )
        )
    );
    
    $query = new WP_Query($args);
    $certifications = array();
    
    foreach ($query->posts as $post) {
        $certifications[] = prepare_certification_response($post);
    }
    
    return new WP_REST_Response($certifications, 200);
}

function track_certification_download($request) {
    $post_id = (int) $request['id'];
    if (get_post_type($post_id) !== 'certification' || get_post_status($post_id) !== 'publish') {
        return new WP_REST_Response(array('success' => false), 404);
    }
    $ip = dehub_client_ip();
    $limit_key = 'dehub_certdl_' . md5($ip . '|' . $post_id);
    if (get_transient($limit_key)) {
        return new WP_REST_Response(array('success' => true, 'counted' => false), 200);
    }
    set_transient($limit_key, 1, HOUR_IN_SECONDS);

    $current_count = get_post_meta($post_id, '_cert_downloads_count', true);
    $new_count = intval($current_count) + 1;
    update_post_meta($post_id, '_cert_downloads_count', $new_count);
    
    return new WP_REST_Response(array(
        'success' => true,
        'downloads' => $new_count
    ), 200);
}

function get_certification_stats($request) {
    $total = wp_count_posts('certification')->publish;
    
    $providers = get_terms(array(
        'taxonomy' => 'cert_provider',
        'hide_empty' => true,
    ));
    
    $provider_stats = array();
    foreach ($providers as $provider) {
        $provider_stats[] = array(
            'name' => $provider->name,
            'slug' => $provider->slug,
            'count' => $provider->count,
        );
    }
    
    $most_downloaded = new WP_Query(array(
        'post_type' => 'certification',
        'posts_per_page' => 5,
        'meta_key' => '_cert_downloads_count',
        'orderby' => 'meta_value_num',
        'order' => 'DESC',
    ));
    
    $popular = array();
    foreach ($most_downloaded->posts as $post) {
        $popular[] = array(
            'id' => $post->ID,
            'title' => $post->post_title,
            'downloads' => get_post_meta($post->ID, '_cert_downloads_count', true),
        );
    }
    
    return new WP_REST_Response(array(
        'total_certifications' => $total,
        'providers' => $provider_stats,
        'most_popular' => $popular,
    ), 200);
}

function prepare_certification_response($post) {
    return array(
        'id' => $post->ID,
        'title' => $post->post_title,
        'slug' => $post->post_name,
        'excerpt' => get_the_excerpt($post->ID),
        'content' => apply_filters('the_content', $post->post_content),
        'featured_image' => get_the_post_thumbnail_url($post->ID, 'large'),
        'cert_code' => get_post_meta($post->ID, '_cert_code', true),
        'cert_official_name' => get_post_meta($post->ID, '_cert_official_name', true),
        'exam_cost' => get_post_meta($post->ID, '_cert_exam_cost', true),
        'duration' => get_post_meta($post->ID, '_cert_duration', true),
        'passing_score' => get_post_meta($post->ID, '_cert_passing_score', true),
        'questions_count' => get_post_meta($post->ID, '_cert_questions_count', true),
        'difficulty' => get_post_meta($post->ID, '_cert_difficulty', true),
        'download_url' => get_post_meta($post->ID, '_cert_download_url', true),
        'premium' => get_post_meta($post->ID, '_cert_premium', true) === '1',
        'featured' => get_post_meta($post->ID, '_cert_featured', true) === '1',
        'downloads_count' => get_post_meta($post->ID, '_cert_downloads_count', true),
        'provider' => get_certification_provider($post->ID),
        'level' => get_certification_level($post->ID),
        'resource_types' => get_certification_resource_types($post->ID),
        'date' => $post->post_date,
    );
}

function get_certification_provider($post_id) {
    $terms = get_the_terms($post_id, 'cert_provider');
    if (!$terms || is_wp_error($terms)) return null;
    return array(
        'id' => $terms[0]->term_id,
        'name' => $terms[0]->name,
        'slug' => $terms[0]->slug,
    );
}

function get_certification_level($post_id) {
    $terms = get_the_terms($post_id, 'cert_level');
    if (!$terms || is_wp_error($terms)) return null;
    return array(
        'id' => $terms[0]->term_id,
        'name' => $terms[0]->name,
        'slug' => $terms[0]->slug,
    );
}

function get_certification_resource_types($post_id) {
    $terms = get_the_terms($post_id, 'resource_type');
    if (!$terms || is_wp_error($terms)) return array();
    return array_map(function($term) {
        return array(
            'id' => $term->term_id,
            'name' => $term->name,
            'slug' => $term->slug,
        );
    }, $terms);
}

// ============================================================================
// CERTIFICATION ADMIN COLUMNS
// ============================================================================

add_filter('manage_certification_posts_columns', 'set_certification_columns');
function set_certification_columns($columns) {
    $new_columns = array();
    $new_columns['cb'] = $columns['cb'];
    $new_columns['title'] = 'Certification';
    $new_columns['cert_code'] = 'Code';
    $new_columns['provider'] = 'Provider';
    $new_columns['level'] = 'Level';
    $new_columns['difficulty'] = 'Difficulty';
    $new_columns['downloads'] = 'Downloads';
    $new_columns['premium'] = 'Premium';
    $new_columns['featured'] = 'Featured';
    $new_columns['date'] = 'Date';
    
    return $new_columns;
}

add_action('manage_certification_posts_custom_column', 'fill_certification_columns', 10, 2);
function fill_certification_columns($column, $post_id) {
    switch ($column) {
        case 'cert_code':
            echo get_post_meta($post_id, '_cert_code', true) ?: '—';
            break;
            
        case 'provider':
            $terms = get_the_terms($post_id, 'cert_provider');
            if ($terms && !is_wp_error($terms)) {
                $provider = $terms[0];
                echo '<span style="background: #0073aa; color: white; padding: 3px 8px; border-radius: 3px; font-size: 11px;">' . esc_html($provider->name) . '</span>';
            } else {
                echo '—';
            }
            break;
            
        case 'level':
            $terms = get_the_terms($post_id, 'cert_level');
            if ($terms && !is_wp_error($terms)) {
                echo esc_html($terms[0]->name);
            } else {
                echo '—';
            }
            break;
            
        case 'difficulty':
            $difficulty = get_post_meta($post_id, '_cert_difficulty', true);
            if ($difficulty) {
                $colors = array(
                    'Beginner' => '#4caf50',
                    'Intermediate' => '#ff9800',
                    'Advanced' => '#f44336',
                    'Expert' => '#9c27b0',
                );
                $color = isset($colors[$difficulty]) ? $colors[$difficulty] : '#999';
                echo '<span style="color: ' . $color . '; font-weight: bold;">⭐ ' . esc_html($difficulty) . '</span>';
            } else {
                echo '—';
            }
            break;
            
        case 'downloads':
            $downloads = get_post_meta($post_id, '_cert_downloads_count', true);
            echo '<strong>' . number_format(intval($downloads)) . '</strong>';
            break;
            
        case 'premium':
            $premium = get_post_meta($post_id, '_cert_premium', true);
            echo $premium === '1' ? '🔒 Yes' : '🆓 Free';
            break;
            
        case 'featured':
            $featured = get_post_meta($post_id, '_cert_featured', true);
            echo $featured === '1' ? '⭐ Yes' : '—';
            break;
    }
}

add_filter('manage_edit-certification_sortable_columns', 'make_certification_columns_sortable');
function make_certification_columns_sortable($columns) {
    $columns['downloads'] = 'downloads';
    $columns['difficulty'] = 'difficulty';
    return $columns;
}

// ============================================================================
// LINK BLOG POSTS TO CERTIFICATIONS
// ============================================================================

add_action('add_meta_boxes', 'add_related_certification_meta_box');
function add_related_certification_meta_box() {
    add_meta_box(
        'related_certification',
        '🎓 Related Certification',
        'render_related_certification_meta_box',
        'post',
        'side',
        'default'
    );
}

function render_related_certification_meta_box($post) {
    wp_nonce_field('related_cert_meta_box', 'related_cert_nonce');
    
    $related_cert = get_post_meta($post->ID, '_related_certification', true);
    
    $certifications = get_posts(array(
        'post_type' => 'certification',
        'posts_per_page' => -1,
        'orderby' => 'title',
        'order' => 'ASC',
    ));
    
    echo '<select name="related_certification" style="width: 100%;">';
    echo '<option value="">None</option>';
    
    foreach ($certifications as $cert) {
        $selected = selected($related_cert, $cert->ID, false);
        echo '<option value="' . $cert->ID . '"' . $selected . '>' . esc_html($cert->post_title) . '</option>';
    }
    
    echo '</select>';
    echo '<p style="margin-top: 10px; font-size: 12px; color: #666;">Link this article to a certification resource</p>';
}

add_action('save_post', 'save_related_certification_meta_box');
function save_related_certification_meta_box($post_id) {
    if (!isset($_POST['related_cert_nonce']) || !wp_verify_nonce($_POST['related_cert_nonce'], 'related_cert_meta_box')) {
        return;
    }
    
    if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
    if (!current_user_can('edit_post', $post_id)) return;
    
    if (isset($_POST['related_certification'])) {
        update_post_meta($post_id, '_related_certification', sanitize_text_field($_POST['related_certification']));
    }
}

add_action('rest_api_init', 'add_related_cert_to_posts_api');
function add_related_cert_to_posts_api() {
    register_rest_field('post', 'related_certification', array(
        'get_callback' => function($post) {
            $cert_id = get_post_meta($post['id'], '_related_certification', true);
            if (!$cert_id) return null;
            
            $cert = get_post($cert_id);
            if (!$cert) return null;
            
            return array(
                'id' => $cert->ID,
                'title' => $cert->post_title,
                'slug' => $cert->post_name,
                'link' => get_permalink($cert->ID),
            );
        },
        'schema' => array(
            'description' => 'Related certification resource',
            'type' => 'object',
        )
    ));
}

// ============================================================================
// CERTIFICATION DASHBOARD WIDGET
// ============================================================================

add_action('wp_dashboard_setup', 'add_certification_dashboard_widget');
function add_certification_dashboard_widget() {
    wp_add_dashboard_widget(
        'certification_hub_stats',
        '🎓 Certification Hub Statistics',
        'render_certification_dashboard_widget'
    );
}

function render_certification_dashboard_widget() {
    $total = wp_count_posts('certification')->publish;
    
    $providers = get_terms(array(
        'taxonomy' => 'cert_provider',
        'hide_empty' => true,
    ));
    
    global $wpdb;
    $total_downloads = $wpdb->get_var("
        SELECT SUM(meta_value) 
        FROM {$wpdb->postmeta} 
        WHERE meta_key = '_cert_downloads_count'
    ");
    
    $most_downloaded = new WP_Query(array(
        'post_type' => 'certification',
        'posts_per_page' => 1,
        'meta_key' => '_cert_downloads_count',
        'orderby' => 'meta_value_num',
        'order' => 'DESC',
    ));
    
    ?>
    <style>
        .cert-stat-box {
            display: flex;
            justify-content: space-between;
            margin-bottom: 15px;
        }
        .cert-stat-item {
            text-align: center;
            flex: 1;
            padding: 10px;
            background: #f0f0f0;
            border-radius: 4px;
            margin: 0 5px;
        }
        .cert-stat-value {
            font-size: 24px;
            font-weight: bold;
            color: #0073aa;
        }
        .cert-stat-label {
            font-size: 12px;
            color: #666;
            margin-top: 5px;
        }
    </style>
    
    <div class="cert-stat-box">
        <div class="cert-stat-item">
            <div class="cert-stat-value"><?php echo $total; ?></div>
            <div class="cert-stat-label">Total Resources</div>
        </div>
        <div class="cert-stat-item">
            <div class="cert-stat-value"><?php echo count($providers); ?></div>
            <div class="cert-stat-label">Providers</div>
        </div>
        <div class="cert-stat-item">
            <div class="cert-stat-value"><?php echo number_format($total_downloads); ?></div>
            <div class="cert-stat-label">Total Downloads</div>
        </div>
    </div>
    
    <?php if ($most_downloaded->have_posts()) : ?>
        <div style="margin-top: 15px; padding: 10px; background: #d4edda; border-radius: 4px;">
            <strong>🔥 Most Popular:</strong>
            <?php while ($most_downloaded->have_posts()) : $most_downloaded->the_post(); ?>
                <div><?php the_title(); ?> (<?php echo get_post_meta(get_the_ID(), '_cert_downloads_count', true); ?> downloads)</div>
            <?php endwhile; wp_reset_postdata(); ?>
        </div>
    <?php endif; ?>
    
    <div style="margin-top: 15px;">
        <strong>Providers:</strong>
        <ul style="margin: 5px 0; padding-left: 20px;">
            <?php foreach ($providers as $provider) : ?>
                <li><?php echo $provider->name; ?> (<?php echo $provider->count; ?> resources)</li>
            <?php endforeach; ?>
        </ul>
    </div>
    
    <p style="margin-top: 15px;">
        <a href="<?php echo admin_url('edit.php?post_type=certification'); ?>" class="button button-primary">
            View All Certifications
        </a>
        <a href="<?php echo admin_url('post-new.php?post_type=certification'); ?>" class="button">
            Add New
        </a>
    </p>
    <?php
}

// ============================================================================
// CREATE DEFAULT CERTIFICATION TERMS
// ============================================================================

add_action('admin_init', 'create_default_certification_terms');
function create_default_certification_terms() {
    $providers = array('AWS', 'Azure', 'Snowflake', 'GCP', 'dbt', 'Databricks', 'Apache','Salesforce');
    foreach ($providers as $provider) {
        if (!term_exists($provider, 'cert_provider')) {
            wp_insert_term($provider, 'cert_provider');
        }
    }
    
    $levels = array('Associate', 'Professional', 'Specialty', 'Practitioner', 'Expert', 'Foundational');
    foreach ($levels as $level) {
        if (!term_exists($level, 'cert_level')) {
            wp_insert_term($level, 'cert_level');
        }
    }
    
    $types = array('Cheat Sheet', 'Practice Questions', 'Study Guide', 'Exam Tips', 'Flashcards', 'Video Guide');
    foreach ($types as $type) {
        if (!term_exists($type, 'resource_type')) {
            wp_insert_term($type, 'resource_type');
        }
    }
}

add_action('admin_notices', 'certification_hub_setup_notice');
function certification_hub_setup_notice() {
    $screen = get_current_screen();
    
    if ($screen && $screen->post_type === 'certification') {
        $cert_count = wp_count_posts('certification')->publish;
        
        if ($cert_count == 0) {
            echo '<div class="notice notice-info">';
            echo '<p><strong>🎓 Welcome to Certification Hub!</strong></p>';
            echo '<p>Get started by creating your first certification resource. Add provider, level, and resource type taxonomies to organize your content.</p>';
            echo '<p><a href="' . admin_url('post-new.php?post_type=certification') . '" class="button button-primary">Create First Certification</a></p>';
            echo '</div>';
        }
    }
}
// Add Flashcards Meta Box
add_action('add_meta_boxes', 'add_flashcards_meta_box');
function add_flashcards_meta_box() {
    add_meta_box(
        'certification_flashcards',
        '🎴 Flashcards',
        'render_flashcards_meta_box',
        'certification',
        'normal',
        'default'
    );
}

function render_flashcards_meta_box($post) {
    wp_nonce_field('flashcards_meta_box', 'flashcards_meta_nonce');
    
    $flashcards = get_post_meta($post->ID, '_flashcards_data', true);
    $flashcards = $flashcards ? json_decode($flashcards, true) : [];
    
    ?>
    <div id="flashcards-container">
        <p>Add flashcard questions and answers for interactive study:</p>
        <div id="flashcards-list">
            <?php foreach ($flashcards as $index => $card) : ?>
                <div class="flashcard-item" data-index="<?php echo $index; ?>" style="margin-bottom: 20px; padding: 15px; background: #f5f5f5; border-radius: 5px;">
                    <h4>Card <?php echo $index + 1; ?></h4>
                    <p><strong>Question:</strong></p>
                    <textarea name="flashcards[<?php echo $index; ?>][question]" rows="2" style="width: 100%; margin-bottom: 10px;"><?php echo esc_textarea($card['question']); ?></textarea>
                    
                    <p><strong>Answer:</strong></p>
                    <textarea name="flashcards[<?php echo $index; ?>][answer]" rows="2" style="width: 100%; margin-bottom: 10px;"><?php echo esc_textarea($card['answer']); ?></textarea>
                    
                    <p><strong>Explanation (optional):</strong></p>
                    <textarea name="flashcards[<?php echo $index; ?>][explanation]" rows="3" style="width: 100%; margin-bottom: 10px;"><?php echo esc_textarea($card['explanation']); ?></textarea>
                    
                    <button type="button" class="button remove-flashcard">Remove Card</button>
                </div>
            <?php endforeach; ?>
        </div>
        <button type="button" id="add-flashcard" class="button button-primary">Add Flashcard</button>
    </div>
    
    <script>
    jQuery(document).ready(function($) {
        let cardIndex = <?php echo count($flashcards); ?>;
        
        $('#add-flashcard').click(function() {
            const html = `
                <div class="flashcard-item" data-index="${cardIndex}" style="margin-bottom: 20px; padding: 15px; background: #f5f5f5; border-radius: 5px;">
                    <h4>Card ${cardIndex + 1}</h4>
                    <p><strong>Question:</strong></p>
                    <textarea name="flashcards[${cardIndex}][question]" rows="2" style="width: 100%; margin-bottom: 10px;"></textarea>
                    
                    <p><strong>Answer:</strong></p>
                    <textarea name="flashcards[${cardIndex}][answer]" rows="2" style="width: 100%; margin-bottom: 10px;"></textarea>
                    
                    <p><strong>Explanation (optional):</strong></p>
                    <textarea name="flashcards[${cardIndex}][explanation]" rows="3" style="width: 100%; margin-bottom: 10px;"></textarea>
                    
                    <button type="button" class="button remove-flashcard">Remove Card</button>
                </div>
            `;
            $('#flashcards-list').append(html);
            cardIndex++;
        });
        
        $(document).on('click', '.remove-flashcard', function() {
            $(this).closest('.flashcard-item').remove();
        });
    });
    </script>
    <?php
}

// Save Flashcards
add_action('save_post', 'save_flashcards_meta_box');
function save_flashcards_meta_box($post_id) {
    if (!isset($_POST['flashcards_meta_nonce']) || !wp_verify_nonce($_POST['flashcards_meta_nonce'], 'flashcards_meta_box')) {
        return;
    }
    
    if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
    if (!current_user_can('edit_post', $post_id)) return;
    
    if (isset($_POST['flashcards'])) {
        $flashcards = array_values($_POST['flashcards']); // Reindex array
        update_post_meta($post_id, '_flashcards_data', json_encode($flashcards));
    } else {
        delete_post_meta($post_id, '_flashcards_data');
    }
}

// Expose flashcards in REST API
add_action('rest_api_init', 'add_flashcards_to_api');
function add_flashcards_to_api() {
    register_rest_field('certification', 'flashcards', array(
        'get_callback' => function($post) {
            $flashcards = get_post_meta($post['id'], '_flashcards_data', true);
            return $flashcards ? json_decode($flashcards, true) : [];
        },
        'schema' => array(
            'description' => 'Flashcards for certification',
            'type' => 'array',
        )
    ));
}

// ============================================================================
// GITHUB AUTO-DEPLOY WEBHOOK
// Fires a repository_dispatch event to GitHub Actions whenever a post is
// published or updated, so the static site rebuilds automatically without
// needing a manual workflow run.
//
// SETUP (one-time):
//  1. Create a GitHub Fine-Grained PAT with "Actions: Write" scope.
//  2. In WordPress: Settings → GitHub Deploy → paste the PAT → Save.
//  3. That's it — every publish/update will now trigger the pipeline.
// ============================================================================

/**
 * Core dispatcher — sends a repository_dispatch event to GitHub Actions.
 *
 * @param int    $post_id  The WP post ID.
 * @param string $slug     The post slug (becomes the article URL path).
 * @param string $title    The post title (for the Actions summary).
 * @param string $action   'published' or 'updated'.
 * @return bool True on success, false on failure.
 */
function dehub_trigger_github_dispatch( int $post_id, string $slug, string $title, string $action ): bool {

    // ── Retrieve config ────────────────────────────────────────────────────
    $token = get_option( 'dehub_gh_pat', '' );
    $repo  = get_option( 'dehub_gh_repo', 'sainath-reddiee/dataengineer' ); // owner/repo

    if ( empty( $token ) || empty( $repo ) ) {
        error_log( '[DEHub] GitHub dispatch skipped: PAT or repo not configured. Visit Settings → GitHub Deploy.' );
        return false;
    }

    // ── Deduplication guard ────────────────────────────────────────────────
    // WordPress fires save_post / transition_post_status multiple times
    // per publish action (autosave, revision, actual save). A 90-second
    // transient prevents duplicate pipeline runs for the same post.
    $dedup_key = 'dehub_gh_dispatch_' . $post_id;
    if ( get_transient( $dedup_key ) ) {
        error_log( "[DEHub] Dispatch skipped (dedup active) for post {$post_id} ({$slug})." );
        return true; // Already fired recently — treat as success.
    }
    set_transient( $dedup_key, 1, 90 ); // 90-second cooldown window.

    // ── Build payload ──────────────────────────────────────────────────────
    $payload = [
        'event_type'     => 'post-published',
        'client_payload' => [
            'post_id'  => $post_id,
            'slug'     => $slug,
            'title'    => $title,
            'action'   => $action,
            'site_url' => 'https://dataengineerhub.blog/articles/' . $slug,
            'fired_at' => gmdate( 'c' ),
        ],
    ];

    // ── Send to GitHub API ─────────────────────────────────────────────────
    $api_url  = "https://api.github.com/repos/{$repo}/dispatches";
    $response = wp_remote_post( $api_url, [
        'timeout'     => 15,
        'redirection' => 0,
        'headers'     => [
            'Accept'               => 'application/vnd.github+json',
            'Authorization'        => 'Bearer ' . $token,
            'X-GitHub-Api-Version' => '2022-11-28',
            'Content-Type'         => 'application/json',
            'User-Agent'           => 'DataEngineerHub-WP/1.0',
        ],
        'body'        => wp_json_encode( $payload ),
    ] );

    // ── Handle response ────────────────────────────────────────────────────
    if ( is_wp_error( $response ) ) {
        $message = $response->get_error_message();
        error_log( "[DEHub] GitHub dispatch HTTP error for post {$post_id}: {$message}" );
        set_transient( 'dehub_gh_dispatch_last_error', $message, 300 );
        return false;
    }

    $http_code = wp_remote_retrieve_response_code( $response );

    // GitHub returns 204 No Content on success.
    if ( 204 === (int) $http_code ) {
        error_log( "[DEHub] ✅ GitHub dispatch sent for post {$post_id} ({$slug}) — action: {$action}." );
        set_transient( 'dehub_gh_dispatch_last_success', [
            'slug'  => $slug,
            'time'  => gmdate( 'c' ),
        ], 3600 );
        delete_transient( 'dehub_gh_dispatch_last_error' );
        return true;
    }

    // Non-204 → log the body for debugging.
    $body = wp_remote_retrieve_body( $response );
    error_log( "[DEHub] GitHub dispatch failed for post {$post_id}: HTTP {$http_code} — {$body}" );
    set_transient( 'dehub_gh_dispatch_last_error', "HTTP {$http_code}: {$body}", 300 );
    return false;
}

/**
 * Hook: fires when a post's status transitions TO 'publish'.
 * Covers both brand-new publishes and updates to existing published posts.
 */
add_action( 'transition_post_status', 'dehub_on_post_status_transition', 10, 3 );
function dehub_on_post_status_transition( string $new_status, string $old_status, WP_Post $post ): void {

    // Only trigger for the 'post' post type.
    if ( 'post' !== $post->post_type ) {
        return;
    }

    // Only trigger when the new status is 'publish'.
    if ( 'publish' !== $new_status ) {
        return;
    }

    // Skip auto-drafts, revisions, autosaves.
    if ( wp_is_post_revision( $post->ID ) || wp_is_post_autosave( $post->ID ) ) {
        return;
    }

    // Determine whether this is a first publish or an update.
    $action = ( 'publish' === $old_status ) ? 'updated' : 'published';

    $success = dehub_trigger_github_dispatch(
        $post->ID,
        $post->post_name,
        wp_strip_all_tags( $post->post_title ),
        $action
    );

    // Store result so the admin notice step can read it.
    if ( $success ) {
        set_transient( 'dehub_gh_dispatch_notice_' . get_current_user_id(), [
            'type'  => 'success',
            'slug'  => $post->post_name,
            'action' => $action,
        ], 60 );
    } else {
        set_transient( 'dehub_gh_dispatch_notice_' . get_current_user_id(), [
            'type' => 'error',
            'slug' => $post->post_name,
        ], 60 );
    }
}

/**
 * Admin notice — shown once after publish/update to confirm the deploy fired.
 */
add_action( 'admin_notices', 'dehub_gh_dispatch_admin_notice' );
function dehub_gh_dispatch_admin_notice(): void {
    if ( ! current_user_can( 'publish_posts' ) ) {
        return;
    }

    $notice_key = 'dehub_gh_dispatch_notice_' . get_current_user_id();
    $notice     = get_transient( $notice_key );
    if ( ! $notice ) {
        return;
    }
    delete_transient( $notice_key ); // Show only once.

    $slug = esc_html( $notice['slug'] );
    $url  = esc_url( 'https://dataengineerhub.blog/articles/' . $notice['slug'] );

    if ( 'success' === $notice['type'] ) {
        $verb = ( 'updated' === $notice['action'] ) ? 'update' : 'publish';
        echo '<div class="notice notice-success is-dismissible">'
            . '<p>🚀 <strong>GitHub deploy triggered!</strong> '
            . "Your article <a href=\"{$url}\" target=\"_blank\"><em>{$slug}</em></a> will be live in ~3 minutes. "
            . '<a href="https://github.com/' . esc_attr( get_option( 'dehub_gh_repo', 'sainath-reddiee/dataengineer' ) ) . '/actions" target="_blank">Watch the build →</a>'
            . '</p></div>';
    } else {
        echo '<div class="notice notice-warning is-dismissible">'
            . '<p>⚠️ <strong>GitHub deploy could not be triggered</strong> for <em>' . $slug . '</em>. '
            . 'Check Settings → <a href="' . esc_url( admin_url( 'options-general.php?page=dehub-github-deploy' ) ) . '">GitHub Deploy</a> or run the workflow manually on GitHub.</p>'
            . '</div>';
    }
}

// ── Settings page: Settings → GitHub Deploy ────────────────────────────────

add_action( 'admin_menu', 'dehub_gh_deploy_settings_menu' );
function dehub_gh_deploy_settings_menu(): void {
    add_options_page(
        'GitHub Auto-Deploy',
        'GitHub Deploy',
        'manage_options',
        'dehub-github-deploy',
        'dehub_gh_deploy_settings_page'
    );
}

add_action( 'admin_init', 'dehub_gh_deploy_settings_init' );
function dehub_gh_deploy_settings_init(): void {
    register_setting( 'dehub_gh_deploy_group', 'dehub_gh_pat', [
        'type'              => 'string',
        'sanitize_callback' => 'sanitize_text_field',
        'default'           => '',
    ] );
    register_setting( 'dehub_gh_deploy_group', 'dehub_gh_repo', [
        'type'              => 'string',
        'sanitize_callback' => 'sanitize_text_field',
        'default'           => 'sainath-reddiee/dataengineer',
    ] );
}

function dehub_gh_deploy_settings_page(): void {
    if ( ! current_user_can( 'manage_options' ) ) {
        return;
    }

    // Handle manual "Test dispatch" button.
    $test_result = '';
    if ( isset( $_POST['dehub_test_dispatch'] ) && check_admin_referer( 'dehub_test_dispatch' ) ) {
        $ok = dehub_trigger_github_dispatch( 0, 'test-dispatch', 'Test Dispatch from WP Admin', 'published' );
        $test_result = $ok
            ? '<div class="notice notice-success inline"><p>✅ Test dispatch sent successfully! Check GitHub Actions.</p></div>'
            : '<div class="notice notice-error inline"><p>❌ Test dispatch failed. Check your PAT and repo below.</p></div>';
    }

    $last_success = get_transient( 'dehub_gh_dispatch_last_success' );
    $last_error   = get_transient( 'dehub_gh_dispatch_last_error' );
    ?>
    <div class="wrap">
        <h1>🚀 GitHub Auto-Deploy Settings</h1>
        <p>When you publish or update a post, WordPress will automatically trigger your GitHub Actions pipeline
        (<code>deploy.yml</code>) via the <code>repository_dispatch</code> event. Articles go live in ~3 minutes.</p>

        <?php echo $test_result; ?>

        <?php if ( $last_success ) : ?>
            <div class="notice notice-success inline">
                <p>✅ Last successful dispatch: <strong><?php echo esc_html( $last_success['slug'] ); ?></strong>
                at <?php echo esc_html( $last_success['time'] ); ?></p>
            </div>
        <?php endif; ?>

        <?php if ( $last_error ) : ?>
            <div class="notice notice-warning inline">
                <p>⚠️ Last dispatch error: <code><?php echo esc_html( $last_error ); ?></code></p>
            </div>
        <?php endif; ?>

        <form method="post" action="options.php">
            <?php settings_fields( 'dehub_gh_deploy_group' ); ?>
            <?php do_settings_sections( 'dehub_gh_deploy_group' ); ?>

            <table class="form-table" role="presentation">
                <tr>
                    <th scope="row"><label for="dehub_gh_pat">GitHub PAT (Fine-Grained)</label></th>
                    <td>
                        <?php $pat = get_option( 'dehub_gh_pat', '' ); ?>
                        <input
                            type="password"
                            id="dehub_gh_pat"
                            name="dehub_gh_pat"
                            value="<?php echo esc_attr( $pat ); ?>"
                            class="regular-text"
                            autocomplete="new-password"
                            placeholder="github_pat_…"
                        />
                        <p class="description">
                            Create a <a href="https://github.com/settings/tokens?type=beta" target="_blank">Fine-Grained PAT</a>
                            with <strong>Actions → Write</strong> permission on your repo. No other scopes needed.
                        </p>
                    </td>
                </tr>
                <tr>
                    <th scope="row"><label for="dehub_gh_repo">GitHub Repository</label></th>
                    <td>
                        <input
                            type="text"
                            id="dehub_gh_repo"
                            name="dehub_gh_repo"
                            value="<?php echo esc_attr( get_option( 'dehub_gh_repo', 'sainath-reddiee/dataengineer' ) ); ?>"
                            class="regular-text"
                            placeholder="owner/repo"
                        />
                        <p class="description">Format: <code>owner/repo</code>. Already pre-filled with your repo.</p>
                    </td>
                </tr>
            </table>

            <?php submit_button( 'Save Settings' ); ?>
        </form>

        <hr />
        <h2>🧪 Test the Connection</h2>
        <p>Sends a test <code>post-published</code> dispatch event to GitHub (slug: <code>test-dispatch</code>).
        Your deploy pipeline will run but won't find a WP post with that slug — it's harmless.</p>
        <form method="post">
            <?php wp_nonce_field( 'dehub_test_dispatch' ); ?>
            <input type="hidden" name="dehub_test_dispatch" value="1" />
            <?php submit_button( '🚀 Send Test Dispatch', 'secondary' ); ?>
        </form>

        <hr />
        <h2>ℹ️ How To Set Up</h2>
        <ol>
            <li>Go to <a href="https://github.com/settings/tokens?type=beta" target="_blank">GitHub → Settings → Fine-grained tokens</a></li>
            <li>Click <strong>Generate new token</strong></li>
            <li>Set <em>Repository access</em> → <strong>Only select repositories</strong> → pick your blog repo</li>
            <li>Under <em>Permissions → Repository → Actions</em> → set to <strong>Read and Write</strong></li>
            <li>Copy the token and paste it into the <strong>GitHub PAT</strong> field above</li>
            <li>Click <strong>Save Settings</strong>, then <strong>Send Test Dispatch</strong> to confirm it works</li>
        </ol>
    </div>
    <?php
}

// ============================================================================
// SPONSOR STATS: server-side impressions and clicks per campaign
// ============================================================================
// The site records a viewable impression (card 50% on screen for 1s, once per
// browser session and page) and each click with a form-encoded beacon. Counts
// are aggregated per campaign per day; no IPs or user data are stored.
// Sponsors read their numbers through a private link signed with
// DEHUB_SPONSOR_SECRET (define it in wp-config.php). Generate a sponsor's link
// with: DEHUB_SPONSOR_SECRET=... node scripts/sponsorDashboardLink.js <campaign>

define('DEHUB_SPONSOR_STATS_DB_VERSION', '1');

function dehub_sponsor_stats_table() {
    global $wpdb;
    return $wpdb->prefix . 'dehub_sponsor_stats';
}

add_action('init', function () {
    if (get_option('dehub_sponsor_stats_db_version') === DEHUB_SPONSOR_STATS_DB_VERSION) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $table = dehub_sponsor_stats_table();
    $charset = $wpdb->get_charset_collate();
    dbDelta("CREATE TABLE {$table} (
        campaign varchar(64) NOT NULL,
        day date NOT NULL,
        impressions int unsigned NOT NULL DEFAULT 0,
        clicks int unsigned NOT NULL DEFAULT 0,
        PRIMARY KEY  (campaign, day)
    ) {$charset};");
    update_option('dehub_sponsor_stats_db_version', DEHUB_SPONSOR_STATS_DB_VERSION);
});

function dehub_sponsor_campaign_param($value) {
    $campaign = sanitize_key((string) $value);
    return preg_match('/^[a-z0-9_-]{3,64}$/', $campaign) ? $campaign : '';
}

function dehub_sponsor_access_key($campaign) {
    if (!defined('DEHUB_SPONSOR_SECRET') || !DEHUB_SPONSOR_SECRET) {
        return '';
    }
    return substr(hash_hmac('sha256', $campaign, DEHUB_SPONSOR_SECRET), 0, 32);
}

add_action('rest_api_init', function () {
    // Public, anonymous counter. Rate limited per visitor so a reload loop
    // cannot inflate a sponsor's numbers.
    register_rest_route('dehub/v1', '/sponsor-event', [
        'methods'  => 'POST',
        'permission_callback' => '__return_true',
        'callback' => function ($request) {
            $campaign = dehub_sponsor_campaign_param($request->get_param('campaign'));
            $type = $request->get_param('type') === 'click' ? 'click' : 'impression';
            if (!$campaign) {
                return new WP_REST_Response(['ok' => false], 400);
            }

            $ua = isset($_SERVER['HTTP_USER_AGENT']) ? (string) $_SERVER['HTTP_USER_AGENT'] : '';
            if ($ua === '' || preg_match('/bot|crawl|spider|slurp|mediapartners|adsbot|preview|headless/i', $ua)) {
                return new WP_REST_Response(['ok' => true, 'counted' => false], 202);
            }

            $ip = dehub_client_ip();
            $context = sanitize_text_field((string) $request->get_param('context'));
            $window = $type === 'click' ? MINUTE_IN_SECONDS : 30 * MINUTE_IN_SECONDS;
            $limit_key = 'dehub_sp_' . md5($ip . '|' . $campaign . '|' . $type . '|' . $context);
            if (get_transient($limit_key)) {
                return new WP_REST_Response(['ok' => true, 'counted' => false], 202);
            }
            // The page context is client-supplied, so also cap each visitor
            // per campaign per day; rotating contexts cannot inflate counts.
            $daily_key = 'dehub_spd_' . md5($ip . '|' . $campaign . '|' . $type . '|' . current_time('Y-m-d'));
            $daily = (int) get_transient($daily_key);
            if ($daily >= ($type === 'click' ? 5 : 20)) {
                return new WP_REST_Response(array('ok' => true, 'counted' => false), 202);
            }
            set_transient($daily_key, $daily + 1, DAY_IN_SECONDS);
            set_transient($limit_key, 1, $window);

            global $wpdb;
            $table = dehub_sponsor_stats_table();
            $column = $type === 'click' ? 'clicks' : 'impressions';
            $wpdb->query($wpdb->prepare(
                "INSERT INTO {$table} (campaign, day, impressions, clicks) VALUES (%s, %s, %d, %d)
                 ON DUPLICATE KEY UPDATE {$column} = {$column} + 1",
                $campaign,
                current_time('Y-m-d'),
                $type === 'impression' ? 1 : 0,
                $type === 'click' ? 1 : 0
            ));
            return new WP_REST_Response(['ok' => true, 'counted' => true], 202);
        },
    ]);

    // Private stats for one campaign. The key is an HMAC of the campaign id,
    // so it cannot be guessed from the public bundle or the campaign id alone.
    register_rest_route('dehub/v1', '/sponsor-stats', [
        'methods'  => 'GET',
        'permission_callback' => '__return_true',
        'callback' => function ($request) {
            $campaign = dehub_sponsor_campaign_param($request->get_param('campaign'));
            $expected = $campaign ? dehub_sponsor_access_key($campaign) : '';
            if ($expected === '') {
                return new WP_REST_Response(['success' => false, 'message' => 'Sponsor stats are not configured.'], 503);
            }
            $key = (string) $request->get_param('key');
            if (!hash_equals($expected, $key)) {
                return new WP_REST_Response(['success' => false, 'message' => 'This dashboard link is not valid.'], 403);
            }

            global $wpdb;
            $table = dehub_sponsor_stats_table();
            $rows = $wpdb->get_results($wpdb->prepare(
                "SELECT day, impressions, clicks FROM {$table}
                 WHERE campaign = %s AND day >= DATE_SUB(%s, INTERVAL 90 DAY)
                 ORDER BY day ASC",
                $campaign,
                current_time('Y-m-d')
            ), ARRAY_A);
            $totals = $wpdb->get_row($wpdb->prepare(
                "SELECT COALESCE(SUM(impressions), 0) AS impressions, COALESCE(SUM(clicks), 0) AS clicks
                 FROM {$table} WHERE campaign = %s",
                $campaign
            ), ARRAY_A);

            $response = rest_ensure_response([
                'success'  => true,
                'campaign' => $campaign,
                'totals'   => [
                    'impressions' => (int) ($totals['impressions'] ?? 0),
                    'clicks'      => (int) ($totals['clicks'] ?? 0),
                ],
                'daily'    => array_map(function ($row) {
                    return [
                        'day'         => $row['day'],
                        'impressions' => (int) $row['impressions'],
                        'clicks'      => (int) $row['clicks'],
                    ];
                }, $rows ?: []),
            ]);
            $response->header('Cache-Control', 'no-store');
            return $response;
        },
    ]);
});


// ============================================================================
// NEWSLETTER: double opt-in, new-post emails, unsubscribe. No third party.
// ============================================================================
// WordPress is the list (wp_newsletter_subscribers). Mail goes out through the
// site's own mailbox over SMTP. wp-config.php settings:
//   DEHUB_SMTP_USER / DEHUB_SMTP_PASS   mailbox login (e.g. sainath@dataengineerhub.blog)
//   DEHUB_SMTP_HOST / DEHUB_SMTP_PORT   default smtp.hostinger.com:465
//   DEHUB_NEWSLETTER_MODE               'test' (default: only admin_email) or 'live'
//   DEHUB_NEWSLETTER_DAILY_CAP          default 250 emails per day
// Statuses: pending (awaiting confirmation), active, unsubscribed.

define('DEHUB_NEWSLETTER_SCHEMA', '2');
define('DEHUB_NEWSLETTER_BATCH', 40);
define('DEHUB_PUBLIC_SITE', 'https://dataengineerhub.blog');

function dehub_newsletter_new_token() {
    return bin2hex(random_bytes(24));
}

function dehub_newsletter_table_name() {
    global $wpdb;
    return $wpdb->prefix . 'newsletter_subscribers';
}

// Adds token + confirmed_date to the existing table. Rows that signed up
// before double opt-in stay active and get an unsubscribe token.
add_action('init', function () {
    if (get_option('dehub_newsletter_schema') === DEHUB_NEWSLETTER_SCHEMA) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $table = dehub_newsletter_table_name();
    $charset = $wpdb->get_charset_collate();
    dbDelta("CREATE TABLE {$table} (
        id mediumint(9) NOT NULL AUTO_INCREMENT,
        email varchar(190) NOT NULL,
        subscribed_date datetime DEFAULT CURRENT_TIMESTAMP,
        status varchar(20) DEFAULT 'active',
        token varchar(64) DEFAULT NULL,
        confirmed_date datetime DEFAULT NULL,
        PRIMARY KEY  (id),
        UNIQUE KEY email (email),
        KEY token (token)
    ) {$charset};");
    $ids = $wpdb->get_col("SELECT id FROM {$table} WHERE token IS NULL OR token = ''");
    foreach ($ids as $id) {
        $wpdb->update($table, array('token' => dehub_newsletter_new_token()), array('id' => (int) $id));
    }
    update_option('dehub_newsletter_schema', DEHUB_NEWSLETTER_SCHEMA);
});

// Send all site mail (newsletter, contact replies) through the real mailbox.
add_action('phpmailer_init', function ($phpmailer) {
    $user = dehub_newsletter_const('DEHUB_SMTP_USER');
    $pass = dehub_newsletter_const('DEHUB_SMTP_PASS');
    if ($user === '' || $pass === '') {
        return;
    }
    $port = (int) (dehub_newsletter_const('DEHUB_SMTP_PORT') ?: 465);
    $phpmailer->isSMTP();
    $phpmailer->Host = dehub_newsletter_const('DEHUB_SMTP_HOST') ?: 'smtp.hostinger.com';
    $phpmailer->Port = $port;
    $phpmailer->SMTPAuth = true;
    $phpmailer->SMTPSecure = $port === 587 ? 'tls' : 'ssl';
    $phpmailer->Username = $user;
    $phpmailer->Password = $pass;
    $phpmailer->setFrom($user, dehub_newsletter_const('DEHUB_NEWSLETTER_FROM_NAME') ?: 'Sainath at DataEngineer Hub', false);
});

function dehub_newsletter_unsubscribe_api_url($token) {
    return rest_url('dehub/v1/newsletter/unsubscribe') . '?token=' . rawurlencode($token);
}

function dehub_newsletter_unsubscribe_page_url($token) {
    return DEHUB_PUBLIC_SITE . '/newsletter?unsubscribe=' . rawurlencode($token);
}

function dehub_newsletter_mail($to, $subject, $html, $text, $token = '') {
    $headers = array('Content-Type: text/html; charset=UTF-8');
    if ($token !== '') {
        // RFC 8058 one-click unsubscribe, shown as a button by Gmail and others.
        $headers[] = 'List-Unsubscribe: <' . dehub_newsletter_unsubscribe_api_url($token) . '>';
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

function dehub_newsletter_wrap_html($inner, $footer) {
    return '<div style="background:#FAF8F4;padding:24px 12px;">'
        . '<div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E4DED3;padding:28px;font-family:Georgia,\'Times New Roman\',serif;color:#1B1A17;line-height:1.6;">'
        . '<p style="margin:0 0 20px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#9C3A1A;">DataEngineer Hub</p>'
        . $inner
        . '<p style="margin:28px 0 0;padding-top:16px;border-top:1px solid #E4DED3;font-family:Arial,sans-serif;font-size:12px;color:#77705F;">' . $footer . '</p>'
        . '</div></div>';
}

function dehub_newsletter_send_confirmation($email, $token) {
    $confirm = rest_url('dehub/v1/newsletter/confirm') . '?token=' . rawurlencode($token);
    $html = dehub_newsletter_wrap_html(
        '<h1 style="font-size:24px;margin:0 0 12px;">Confirm your subscription</h1>'
        . '<p style="margin:0 0 20px;">Tap the button to get an email when a new article is published. Nothing else, and you can leave any time.</p>'
        . '<p style="margin:0 0 20px;"><a href="' . esc_url($confirm) . '" style="display:inline-block;background:#1B1A17;color:#FAF8F4;padding:10px 18px;text-decoration:none;font-family:Arial,sans-serif;font-size:14px;">Confirm subscription</a></p>'
        . '<p style="margin:0;font-size:14px;color:#5E584F;">If you did not sign up at dataengineerhub.blog, ignore this email and nothing happens.</p>',
        'Sent because this address was entered at dataengineerhub.blog.'
    );
    $text = "Confirm your DataEngineer Hub subscription:\n{$confirm}\n\nIf you did not sign up, ignore this email.";
    return dehub_newsletter_mail($email, 'Confirm your DataEngineer Hub subscription', $html, $text);
}

add_action('rest_api_init', function () {
    // Confirmation link from the email. Redirects back to the site.
    register_rest_route('dehub/v1', '/newsletter/confirm', array(
        'methods'  => 'GET',
        'permission_callback' => '__return_true',
        'callback' => function ($request) {
            global $wpdb;
            $table = dehub_newsletter_table_name();
            $token = sanitize_text_field((string) $request->get_param('token'));
            $row = $token !== '' ? $wpdb->get_row($wpdb->prepare("SELECT id, status FROM {$table} WHERE token = %s", $token)) : null;
            $target = DEHUB_PUBLIC_SITE . '/newsletter?confirm=invalid';
            if ($row && $row->status !== 'unsubscribed') {
                $wpdb->update($table, array('status' => 'active', 'confirmed_date' => current_time('mysql')), array('id' => (int) $row->id));
                delete_transient('dehub_newsletter_count');
                $target = DEHUB_PUBLIC_SITE . '/newsletter?confirmed=1';
            }
            $response = new WP_REST_Response(null, 302);
            $response->header('Location', $target);
            return $response;
        },
    ));

    // Unsubscribe: the page button and RFC 8058 one-click both POST here.
    register_rest_route('dehub/v1', '/newsletter/unsubscribe', array(
        'methods'  => 'POST',
        'permission_callback' => '__return_true',
        'callback' => function ($request) {
            global $wpdb;
            $table = dehub_newsletter_table_name();
            $token = sanitize_text_field((string) $request->get_param('token'));
            if ($token === '') {
                return new WP_REST_Response(array('success' => false), 400);
            }
            $updated = $wpdb->update($table, array('status' => 'unsubscribed'), array('token' => $token));
            delete_transient('dehub_newsletter_count');
            return new WP_REST_Response(array('success' => $updated !== false && $updated > 0), 200);
        },
    ));

    // Public, aggregate count of confirmed subscribers (no emails).
    register_rest_route('dehub/v1', '/newsletter/stats', array(
        'methods'  => 'GET',
        'permission_callback' => '__return_true',
        'callback' => function () {
            $count = get_transient('dehub_newsletter_count');
            if ($count === false) {
                global $wpdb;
                $table = dehub_newsletter_table_name();
                $count = (int) $wpdb->get_var("SELECT COUNT(*) FROM {$table} WHERE status = 'active'");
                set_transient('dehub_newsletter_count', $count, 10 * MINUTE_IN_SECONDS);
            }
            return rest_ensure_response(array('subscribers' => (int) $count));
        },
    ));
});

// New article published: queue one newsletter send. The delay lets the
// static site deploy finish so the link works when the email arrives.
// Tag a post "no-newsletter" to skip it.
add_action('transition_post_status', function ($new_status, $old_status, $post) {
    if ($new_status !== 'publish' || $old_status === 'publish' || $post->post_type !== 'post') {
        return;
    }
    if (get_post_meta($post->ID, '_dehub_newsletter_queued', true) || has_tag('no-newsletter', $post) || has_category('announcements', $post)) {
        return;
    }
    update_post_meta($post->ID, '_dehub_newsletter_queued', current_time('mysql'));
    wp_schedule_single_event(time() + 20 * MINUTE_IN_SECONDS, 'dehub_newsletter_send_batch', array((int) $post->ID, 0));
}, 10, 3);

add_action('dehub_newsletter_send_batch', 'dehub_newsletter_send_batch', 10, 2);
function dehub_newsletter_send_batch($post_id, $after_id) {
    $post = get_post($post_id);
    if (!$post || $post->post_status !== 'publish') {
        return;
    }

    // Stay under the mailbox's daily sending limit; continue tomorrow.
    $cap = (int) (dehub_newsletter_const('DEHUB_NEWSLETTER_DAILY_CAP') ?: 250);
    $day_key = 'dehub_newsletter_sent_' . current_time('Ymd');
    $sent_today = (int) get_option($day_key, 0);
    if ($sent_today >= $cap) {
        wp_schedule_single_event(strtotime('tomorrow 08:00', current_time('timestamp')) - (int) (get_option('gmt_offset') * HOUR_IN_SECONDS), 'dehub_newsletter_send_batch', array((int) $post_id, (int) $after_id));
        return;
    }

    $live = dehub_newsletter_const('DEHUB_NEWSLETTER_MODE') === 'live';
    if ($live) {
        global $wpdb;
        $table = dehub_newsletter_table_name();
        $limit = min(DEHUB_NEWSLETTER_BATCH, $cap - $sent_today);
        $rows = $wpdb->get_results($wpdb->prepare(
            "SELECT id, email, token FROM {$table} WHERE status = 'active' AND id > %d ORDER BY id ASC LIMIT %d",
            (int) $after_id,
            $limit
        ));
    } else {
        // Test mode: only the site owner receives it.
        $rows = array((object) array('id' => 0, 'email' => get_option('admin_email'), 'token' => ''));
        $limit = 1;
    }

    $slug = $post->post_name;
    $url = DEHUB_PUBLIC_SITE . '/articles/' . rawurlencode($slug)
        . '?utm_source=newsletter&utm_medium=email&utm_campaign=' . rawurlencode($slug);
    // get_the_title() and trimmed content come back HTML-encoded (&amp;, &#8217;).
    // Decode to plain text once: the subject and plain-text part show it as-is,
    // and esc_html() below re-encodes it for the HTML body.
    $decode = function ($value) {
        return html_entity_decode((string) $value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    };
    $title = $decode(wp_strip_all_tags(get_the_title($post)));
    $summary = $decode(has_excerpt($post) ? wp_strip_all_tags($post->post_excerpt) : wp_trim_words(wp_strip_all_tags(strip_shortcodes($post->post_content)), 60));

    $last_id = (int) $after_id;
    $sent = 0;
    foreach ($rows as $row) {
        $token = (string) $row->token;
        $footer = $token !== ''
            ? 'You get this because you subscribed at dataengineerhub.blog. <a href="' . esc_url(dehub_newsletter_unsubscribe_page_url($token)) . '" style="color:#77705F;">Unsubscribe</a>'
            : 'Test send, delivered to the site owner only.';
        $html = dehub_newsletter_wrap_html(
            '<p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:12px;color:#77705F;">New article</p>'
            . '<h1 style="font-size:26px;line-height:1.2;margin:0 0 14px;"><a href="' . esc_url($url) . '" style="color:#1B1A17;text-decoration:none;">' . esc_html($title) . '</a></h1>'
            . '<p style="margin:0 0 22px;font-size:17px;color:#33302B;">' . esc_html($summary) . '</p>'
            . '<p style="margin:0;"><a href="' . esc_url($url) . '" style="display:inline-block;background:#1B1A17;color:#FAF8F4;padding:10px 18px;text-decoration:none;font-family:Arial,sans-serif;font-size:14px;">Read the article</a></p>'
            . '<p style="margin:22px 0 0;font-size:15px;color:#5E584F;">Reply to this email if something in it is wrong or you want a follow-up. It reaches me directly. Sainath</p>',
            $footer
        );
        $text = "{$title}\n\n{$summary}\n\nRead it: {$url}\n\n" . ($token !== '' ? 'Unsubscribe: ' . dehub_newsletter_unsubscribe_page_url($token) : '');
        if (dehub_newsletter_mail($row->email, $title, $html, $text, $token)) {
            $sent++;
        }
        $last_id = max($last_id, (int) $row->id);
    }
    update_option($day_key, $sent_today + $sent, false);

    if ($live && count($rows) === $limit && $limit > 0) {
        wp_schedule_single_event(time() + 2 * MINUTE_IN_SECONDS, 'dehub_newsletter_send_batch', array((int) $post_id, $last_id));
    } else {
        update_post_meta($post_id, '_dehub_newsletter_sent', current_time('mysql'));
    }
}


// ============================================================================
// NEWSLETTER SUBSCRIBERS ADMIN (Tools > Newsletter subscribers)
// ============================================================================
// Lists the subscriber table with status counts, search and a status filter,
// and deletes rows (one, or ticked in bulk). Use it to clear test addresses
// and addresses that bounce with "user unknown", which hurt sender reputation.
add_action('admin_menu', function () {
    add_management_page(
        'Newsletter subscribers',
        'Newsletter subscribers',
        'manage_options',
        'dehub-newsletter-subscribers',
        'dehub_newsletter_admin_page'
    );
});

function dehub_newsletter_looks_like_test($email) {
    return (bool) preg_match('/@(dataengineerhub\.blog|example\.(com|org|net)|test\.|localhost)|\+nl-/i', (string) $email);
}

function dehub_newsletter_admin_page() {
    if (!current_user_can('manage_options')) {
        wp_die('You do not have permission to manage subscribers.');
    }
    global $wpdb;
    $table = dehub_newsletter_table_name();
    $base = admin_url('tools.php?page=dehub-newsletter-subscribers');
    $notice = '';

    if (isset($_POST['dehub_nl_delete'])) {
        check_admin_referer('dehub_nl_delete');
        $ids = isset($_POST['ids']) ? (array) wp_unslash($_POST['ids']) : array();
        if (!empty($_POST['single'])) {
            $ids = array(wp_unslash($_POST['single']));
        }
        $ids = array_values(array_filter(array_map('intval', $ids)));
        if ($ids) {
            $marks = implode(',', array_fill(0, count($ids), '%d'));
            $deleted = (int) $wpdb->query($wpdb->prepare("DELETE FROM {$table} WHERE id IN ({$marks})", $ids));
            delete_transient('dehub_newsletter_count');
            $notice = $deleted . ' subscriber' . ($deleted === 1 ? '' : 's') . ' deleted.';
        } else {
            $notice = 'Nothing was selected.';
        }
    }

    $status = isset($_GET['status']) ? sanitize_key(wp_unslash($_GET['status'])) : '';
    $search = isset($_GET['s']) ? sanitize_text_field(wp_unslash($_GET['s'])) : '';
    $paged = max(1, (int) (isset($_GET['paged']) ? $_GET['paged'] : 1));
    $per_page = 50;

    $where = array('1=1');
    $args = array();
    if (in_array($status, array('active', 'pending', 'unsubscribed'), true)) {
        $where[] = 'status = %s';
        $args[] = $status;
    } else {
        $status = '';
    }
    if ($search !== '') {
        $where[] = 'email LIKE %s';
        $args[] = '%' . $wpdb->esc_like($search) . '%';
    }
    $where_sql = implode(' AND ', $where);

    $count_sql = "SELECT COUNT(*) FROM {$table} WHERE {$where_sql}";
    $total = (int) ($args ? $wpdb->get_var($wpdb->prepare($count_sql, $args)) : $wpdb->get_var($count_sql));
    $pages = max(1, (int) ceil($total / $per_page));
    $paged = min($paged, $pages);

    $rows_sql = "SELECT id, email, status, subscribed_date, confirmed_date FROM {$table} WHERE {$where_sql} ORDER BY id DESC LIMIT %d OFFSET %d";
    $rows = $wpdb->get_results($wpdb->prepare($rows_sql, array_merge($args, array($per_page, ($paged - 1) * $per_page))), ARRAY_A);

    $by_status = array('active' => 0, 'pending' => 0, 'unsubscribed' => 0);
    foreach ((array) $wpdb->get_results("SELECT status, COUNT(*) AS n FROM {$table} GROUP BY status", ARRAY_A) as $r) {
        $by_status[$r['status']] = (int) $r['n'];
    }
    $live = dehub_newsletter_const('DEHUB_NEWSLETTER_MODE') === 'live';

    echo '<div class="wrap"><h1>Newsletter subscribers</h1>';
    if ($notice !== '') {
        echo '<div class="notice notice-success is-dismissible"><p>' . esc_html($notice) . '</p></div>';
    }
    echo '<p>Sending is <strong>' . ($live ? 'live' : 'in test mode (only the site owner receives articles)') . '</strong>. ';
    echo 'Only <strong>active</strong> (confirmed) subscribers receive new articles. ';
    echo 'Active: <strong>' . (int) $by_status['active'] . '</strong> &middot; Pending: <strong>' . (int) $by_status['pending']
        . '</strong> &middot; Unsubscribed: <strong>' . (int) $by_status['unsubscribed'] . '</strong></p>';

    echo '<form method="get" style="margin:12px 0"><input type="hidden" name="page" value="dehub-newsletter-subscribers">';
    echo '<select name="status"><option value="">All statuses</option>';
    foreach (array('active', 'pending', 'unsubscribed') as $s) {
        echo '<option value="' . esc_attr($s) . '"' . selected($status, $s, false) . '>' . esc_html($s) . '</option>';
    }
    echo '</select> <input type="search" name="s" value="' . esc_attr($search) . '" placeholder="Search email"> <button class="button">Filter</button></form>';

    echo '<form method="post" action="' . esc_url(add_query_arg(array('status' => $status, 's' => $search, 'paged' => $paged), $base)) . '">';
    wp_nonce_field('dehub_nl_delete');
    echo '<p><button class="button button-secondary" name="dehub_nl_delete" value="1" onclick="this.form.querySelector(\'#dehub-nl-single\').value=\'\';return confirm(\'Delete the ticked subscribers permanently?\');">Delete ticked</button> ';
    echo '<span class="description">' . (int) $total . ' match' . ($total === 1 ? '' : 'es') . '. Rows flagged "test address" use your own domain, example.com or a +nl- tag.</span></p>';
    echo '<table class="widefat striped"><thead><tr>';
    echo '<td class="check-column"><input type="checkbox" onclick="document.querySelectorAll(\'.dehub-nl-row\').forEach(function(c){c.checked=this.checked}.bind(this));"></td>';
    echo '<th>Email</th><th>Status</th><th>Signed up (UTC)</th><th>Confirmed (UTC)</th><th></th></tr></thead><tbody>';
    if (!$rows) {
        echo '<tr><td colspan="6">No subscribers match.</td></tr>';
    }
    foreach ((array) $rows as $row) {
        $flag = dehub_newsletter_looks_like_test($row['email']) ? ' <span style="color:#b32d2e">test address</span>' : '';
        echo '<tr>';
        echo '<th class="check-column"><input class="dehub-nl-row" type="checkbox" name="ids[]" value="' . (int) $row['id'] . '"></th>';
        echo '<td>' . esc_html($row['email']) . $flag . '</td>';
        echo '<td>' . esc_html($row['status']) . '</td>';
        echo '<td>' . esc_html((string) $row['subscribed_date']) . '</td>';
        echo '<td>' . esc_html((string) $row['confirmed_date']) . '</td>';
        echo '<td><button class="button-link-delete" name="dehub_nl_delete" value="1" onclick="this.form.querySelector(\'#dehub-nl-single\').value=' . (int) $row['id'] . ';return confirm(\'Delete this subscriber permanently?\');">Delete</button></td>';
        echo '</tr>';
    }
    echo '</tbody></table>';
    echo '<input type="hidden" id="dehub-nl-single" name="single" value="">';
    echo '</form>';

    if ($pages > 1) {
        echo '<p style="margin-top:12px">';
        for ($i = 1; $i <= $pages; $i++) {
            $url = add_query_arg(array('status' => $status, 's' => $search, 'paged' => $i), $base);
            echo $i === $paged ? '<strong>' . $i . '</strong> ' : '<a href="' . esc_url($url) . '">' . $i . '</a> ';
        }
        echo '</p>';
    }
    echo '</div>';
}

// ============================================================================
// SPONSORED ANNOUNCEMENTS (press releases)
// ============================================================================
// Posts in the "announcements" category are paid press releases. They live
// at /announcements/<slug> on the site, are labeled and noindexed there, and
// must never mix into article feeds, the sitemap, RSS or related posts.
// Public REST post lists therefore exclude the category unless a request
// asks for it (categories=<id>, a slug lookup, or include_announcements=1).

function dehub_announcements_category_id() {
    static $id = null;
    if ($id === null) {
        $term = get_category_by_slug('announcements');
        $id = $term ? (int) $term->term_id : 0;
    }
    return $id;
}

add_filter('rest_post_query', function ($args, $request) {
    $cat = dehub_announcements_category_id();
    if (!$cat) {
        return $args;
    }
    if ($request->get_param('slug') || $request->get_param('categories') || $request->get_param('include_announcements')) {
        return $args;
    }
    $existing = isset($args['category__not_in']) ? (array) $args['category__not_in'] : array();
    $args['category__not_in'] = array_values(array_unique(array_merge($existing, array($cat))));
    return $args;
}, 10, 2);


// ============================================================================
// SPONSOR CHECKOUT: Dodo Payments (card checkout for advertise packages)
// ============================================================================
// The site is static, so the browser never talks to Dodo with a key. It asks
// WordPress for a checkout session, WordPress calls Dodo with the secret key
// from wp-config.php, and the buyer is redirected to Dodo's hosted checkout.
// Dodo then calls the signed webhook below, which records the payment and
// queues the order emails (sent by WP-cron, never inside the webhook request).
// wp-config.php settings:
//   DEHUB_DODO_API_KEY         secret API key (Dodo dashboard > Developer > API keys)
//   DEHUB_DODO_WEBHOOK_SECRET  signing secret of the webhook endpoint (whsec_...)
//   DEHUB_DODO_MODE            'test' (default) or 'live'; must match the key
//   DEHUB_DODO_PRODUCTS        array of '<package>:<plan>' => 'pdt_...' product ids
//   DEHUB_SPONSOR_INBOX        optional; where paid-order emails go
// Prices live on the Dodo products, so a buyer cannot change what they pay.
// Order amounts are what Dodo charged the buyer (smallest currency unit,
// tax included, in `currency`); the USD list prices below are for emails.

define('DEHUB_ORDERS_DB_VERSION', '2');

function dehub_checkout_catalog() {
    return array(
        'resource_reference' => array('title' => 'Sponsored card in matching guides', 'plans' => array('monthly' => 39, 'yearly' => 349)),
        'directory'          => array('title' => 'Tools Hub listing', 'plans' => array('yearly' => 79)),
        'content'            => array('title' => 'Co-authored integration guide', 'plans' => array('one_time' => 199)),
        'announcement'       => array('title' => 'Sponsored announcement', 'plans' => array('one_time' => 49)),
    );
}

function dehub_orders_table() {
    global $wpdb;
    return $wpdb->prefix . 'dehub_orders';
}

function dehub_webhook_events_table() {
    global $wpdb;
    return $wpdb->prefix . 'dehub_webhook_events';
}

// dbDelta adds the new columns and table and leaves existing rows alone. The
// version is only recorded once both tables really exist, so a failed
// migration is retried on the next request.
add_action('init', function () {
    if (get_option('dehub_orders_db_version') === DEHUB_ORDERS_DB_VERSION) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $orders = dehub_orders_table();
    $events = dehub_webhook_events_table();
    $charset = $wpdb->get_charset_collate();
    dbDelta("CREATE TABLE {$orders} (
        id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
        ref varchar(48) NOT NULL,
        package varchar(40) NOT NULL,
        plan varchar(20) NOT NULL,
        email varchar(190) NOT NULL,
        name varchar(120) NOT NULL DEFAULT '',
        company varchar(160) NOT NULL DEFAULT '',
        website varchar(255) NOT NULL DEFAULT '',
        notes text,
        status varchar(20) NOT NULL DEFAULT 'created',
        mode varchar(8) NOT NULL DEFAULT 'test',
        session_id varchar(100) NOT NULL DEFAULT '',
        payment_id varchar(100) NOT NULL DEFAULT '',
        amount int(10) unsigned NOT NULL DEFAULT 0,
        tax int(10) unsigned NOT NULL DEFAULT 0,
        currency varchar(8) NOT NULL DEFAULT '',
        refunded_amount int(10) unsigned NOT NULL DEFAULT 0,
        dispute_status varchar(30) NOT NULL DEFAULT '',
        paid_at datetime DEFAULT NULL,
        emails_sent_at datetime DEFAULT NULL,
        created_at datetime NOT NULL,
        updated_at datetime NOT NULL,
        PRIMARY KEY  (id),
        UNIQUE KEY ref (ref),
        KEY session_id (session_id),
        KEY payment_id (payment_id),
        KEY status_created (status,created_at)
    ) {$charset};");
    dbDelta("CREATE TABLE {$events} (
        id varchar(100) NOT NULL,
        type varchar(60) NOT NULL DEFAULT '',
        order_ref varchar(48) NOT NULL DEFAULT '',
        result varchar(40) NOT NULL DEFAULT 'processing',
        received_at datetime NOT NULL,
        PRIMARY KEY  (id),
        KEY received_at (received_at)
    ) {$charset};");
    $ready = $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $events)) === $events
        && $wpdb->get_var("SHOW COLUMNS FROM {$orders} LIKE 'emails_sent_at'");
    if ($ready) {
        update_option('dehub_orders_db_version', DEHUB_ORDERS_DB_VERSION);
    } else {
        error_log('[dehub checkout] orders migration to v' . DEHUB_ORDERS_DB_VERSION . ' incomplete: ' . $wpdb->last_error);
    }
});

function dehub_dodo_mode() {
    return dehub_newsletter_const('DEHUB_DODO_MODE') === 'live' ? 'live' : 'test';
}

function dehub_dodo_products() {
    if (!defined('DEHUB_DODO_PRODUCTS') || !is_array(DEHUB_DODO_PRODUCTS)) {
        return array();
    }
    $catalog = dehub_checkout_catalog();
    $products = array();
    foreach (DEHUB_DODO_PRODUCTS as $key => $product_id) {
        $parts = explode(':', (string) $key);
        if (count($parts) !== 2 || !isset($catalog[$parts[0]]['plans'][$parts[1]])) {
            continue;
        }
        $product_id = trim((string) $product_id);
        if ($product_id !== '') {
            $products[$key] = $product_id;
        }
    }
    return $products;
}

function dehub_dodo_ready() {
    return dehub_newsletter_const('DEHUB_DODO_API_KEY') !== '' && count(dehub_dodo_products()) > 0;
}

function dehub_sponsor_inbox() {
    $inbox = dehub_newsletter_const('DEHUB_SPONSOR_INBOX');
    return is_email($inbox) ? $inbox : get_option('admin_email');
}

function dehub_checkout_list_price($package, $plan) {
    $catalog = dehub_checkout_catalog();
    return isset($catalog[$package]['plans'][$plan]) ? (int) $catalog[$package]['plans'][$plan] : 0;
}

function dehub_checkout_money($minor, $currency) {
    return sprintf('%s %.2f', $currency, ((int) $minor) / 100);
}

function dehub_order_by($field, $value) {
    global $wpdb;
    if (!in_array($field, array('id', 'ref', 'session_id', 'payment_id'), true) || $value === '') {
        return null;
    }
    $table = dehub_orders_table();
    return $wpdb->get_row($wpdb->prepare("SELECT * FROM {$table} WHERE {$field} = %s LIMIT 1", $value), ARRAY_A);
}

function dehub_order_update($id, $fields) {
    global $wpdb;
    $fields['updated_at'] = current_time('mysql', true);
    if ($wpdb->update(dehub_orders_table(), $fields, array('id' => (int) $id)) === false) {
        error_log('[dehub checkout] order #' . (int) $id . ' update failed: ' . $wpdb->last_error);
        return false;
    }
    return true;
}

// Atomic compare-and-set on the status column: of two webhook deliveries that
// race, only one changes the row. Returns 1 (changed), 0 (status not in
// $from) or false (database error).
function dehub_order_transition($id, $to, $from, $fields = array()) {
    global $wpdb;
    $fields['status'] = $to;
    $fields['updated_at'] = current_time('mysql', true);
    $sets = array();
    $args = array();
    foreach ($fields as $column => $value) {
        $sets[] = "`{$column}` = " . (is_int($value) ? '%d' : '%s');
        $args[] = $value;
    }
    $args[] = (int) $id;
    $in = implode(',', array_fill(0, count($from), '%s'));
    $sql = 'UPDATE ' . dehub_orders_table() . ' SET ' . implode(', ', $sets) . " WHERE id = %d AND status IN ({$in})";
    $rows = $wpdb->query($wpdb->prepare($sql, array_merge($args, array_values($from))));
    if ($rows === false) {
        error_log('[dehub checkout] order #' . (int) $id . ' transition to ' . $to . ' failed: ' . $wpdb->last_error);
    }
    return $rows;
}

// Cloudflare's published ranges (cloudflare.com/ips, checked 2026-10-17).
function dehub_cloudflare_ranges() {
    return array(
        '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18',
        '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17',
        '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
        '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32',
        '2a06:98c0::/29', '2c0f:f248::/32',
    );
}

function dehub_ip_in_cidr($ip, $cidr) {
    list($subnet, $bits) = explode('/', $cidr);
    $ip_bin = @inet_pton($ip);
    $net_bin = @inet_pton($subnet);
    if ($ip_bin === false || $net_bin === false || strlen($ip_bin) !== strlen($net_bin)) {
        return false;
    }
    $bits = (int) $bits;
    $bytes = intdiv($bits, 8);
    if ($bytes && substr($ip_bin, 0, $bytes) !== substr($net_bin, 0, $bytes)) {
        return false;
    }
    $rest = $bits % 8;
    if ($rest) {
        $mask = (0xff << (8 - $rest)) & 0xff;
        return (ord($ip_bin[$bytes]) & $mask) === (ord($net_bin[$bytes]) & $mask);
    }
    return true;
}

// The visitor's IP for rate limits. CF-Connecting-IP is only trusted when the
// request really came from Cloudflare; otherwise anyone could forge it.
function dehub_client_ip() {
    $remote = isset($_SERVER['REMOTE_ADDR']) ? (string) $_SERVER['REMOTE_ADDR'] : '';
    $forwarded = isset($_SERVER['HTTP_CF_CONNECTING_IP']) ? trim((string) $_SERVER['HTTP_CF_CONNECTING_IP']) : '';
    if ($forwarded !== '' && filter_var($forwarded, FILTER_VALIDATE_IP)) {
        foreach (dehub_cloudflare_ranges() as $cidr) {
            if (dehub_ip_in_cidr($remote, $cidr)) {
                return $forwarded;
            }
        }
    }
    return $remote;
}

// Standard Webhooks signature: base64(HMAC-SHA256("{id}.{timestamp}.{body}")),
// keyed with the base64-decoded part of the whsec_ secret. Returns '' when the
// signature is valid, otherwise a short reason for the log.
function dehub_dodo_signature_problem($request) {
    $secret = dehub_newsletter_const('DEHUB_DODO_WEBHOOK_SECRET');
    $id = (string) $request->get_header('webhook-id');
    $timestamp = (string) $request->get_header('webhook-timestamp');
    $header = (string) $request->get_header('webhook-signature');
    if ($secret === '') {
        return 'no_secret_configured';
    }
    if ($id === '' || $timestamp === '' || $header === '' || !ctype_digit($timestamp)) {
        return 'missing_headers';
    }
    if (abs(time() - (int) $timestamp) > 5 * MINUTE_IN_SECONDS) {
        return 'stale_timestamp';
    }
    $key = strpos($secret, 'whsec_') === 0 ? base64_decode(substr($secret, 6), true) : $secret;
    if ($key === false || $key === '') {
        return 'bad_secret';
    }
    $expected = base64_encode(hash_hmac('sha256', $id . '.' . $timestamp . '.' . $request->get_body(), $key, true));
    foreach (preg_split('/\s+/', trim($header)) as $part) {
        $pieces = explode(',', $part, 2);
        if (count($pieces) === 2 && $pieces[0] === 'v1' && hash_equals($expected, $pieces[1])) {
            return '';
        }
    }
    return 'mismatch';
}

function dehub_dodo_verify_signature($request) {
    return dehub_dodo_signature_problem($request) === '';
}

// The endpoint receives every event of the Dodo business, including products
// this checkout does not sell. Only ours may trigger owner alerts.
function dehub_dodo_is_our_payment($data) {
    $ref = isset($data['metadata']['order_ref']) ? (string) $data['metadata']['order_ref'] : '';
    if (preg_match('/^deh_[a-f0-9]{24}$/', $ref)) {
        return true;
    }
    $ours = array_values(dehub_dodo_products());
    $cart = isset($data['product_cart']) && is_array($data['product_cart']) ? $data['product_cart'] : array();
    foreach ($cart as $item) {
        if (isset($item['product_id']) && in_array((string) $item['product_id'], $ours, true)) {
            return true;
        }
    }
    return false;
}

function dehub_dodo_find_order($data) {
    $ref = isset($data['metadata']['order_ref']) ? (string) $data['metadata']['order_ref'] : '';
    $order = preg_match('/^deh_[a-f0-9]{24}$/', $ref) ? dehub_order_by('ref', $ref) : null;
    if (!$order && !empty($data['checkout_session_id'])) {
        $order = dehub_order_by('session_id', (string) $data['checkout_session_id']);
    }
    if (!$order && !empty($data['payment_id'])) {
        $order = dehub_order_by('payment_id', (string) $data['payment_id']);
    }
    return $order;
}

// ---- Emails, sent by WP-cron so the webhook answers Dodo straight away ----

function dehub_checkout_schedule_paid_emails($order_id) {
    wp_schedule_single_event(time(), 'dehub_order_paid_emails_event', array((int) $order_id));
    if (function_exists('spawn_cron')) {
        spawn_cron();
    }
}

// A short owner alert with only the fields that matter, never the raw payload.
function dehub_checkout_schedule_alert($subject, $fields) {
    wp_schedule_single_event(time(), 'dehub_checkout_owner_alert', array((string) $subject, (array) $fields));
    if (function_exists('spawn_cron')) {
        spawn_cron();
    }
}

add_action('dehub_checkout_owner_alert', function ($subject, $fields) {
    $lines = array();
    foreach ((array) $fields as $label => $value) {
        $lines[] = $label . ': ' . (is_scalar($value) ? $value : wp_json_encode($value));
    }
    wp_mail(
        dehub_sponsor_inbox(),
        '[dehub checkout] ' . $subject,
        implode("\n", $lines) . "\n\nSponsor orders: " . admin_url('tools.php?page=dehub-sponsor-orders') . "\n"
    );
}, 10, 2);

function dehub_order_paid_emails($order) {
    $catalog = dehub_checkout_catalog();
    $title = isset($catalog[$order['package']]) ? $catalog[$order['package']]['title'] : $order['package'];
    $list = dehub_checkout_list_price($order['package'], $order['plan']);
    $charged = $order['amount']
        ? dehub_checkout_money($order['amount'], $order['currency']) . ($order['tax'] ? ' incl. tax ' . dehub_checkout_money($order['tax'], $order['currency']) : '')
        : 'see Dodo dashboard';
    $test = $order['mode'] === 'test' ? '[TEST] ' : '';

    $owner_sent = wp_mail(
        dehub_sponsor_inbox(),
        $test . 'Paid: ' . $title . ' (' . $order['plan'] . ') from ' . ($order['company'] ?: $order['email']),
        "Order {$order['ref']}\n"
        . "Package: {$title} ({$order['plan']})\n"
        . "Charged: {$charged}\n"
        . ($list ? "List price: \${$list} USD before tax\n" : '')
        . "Dodo payment: {$order['payment_id']}\n\n"
        . "Name: {$order['name']}\nEmail: {$order['email']}\nCompany: {$order['company']}\nWebsite: {$order['website']}\n\n"
        . "Notes:\n{$order['notes']}\n",
        array('Reply-To: ' . $order['email'])
    );

    $next = $order['package'] === 'announcement'
        ? "Reply to this email with the release text (up to 800 words) and one image or logo. It goes live within 3 working days and I will send you the link."
        : "I will reply within two working days to agree the copy, link and start date. Nothing goes live until you approve it.";
    $buyer_sent = wp_mail(
        $order['email'],
        $test . 'Payment received: ' . $title . ' on DataEngineer Hub',
        "Hi " . ($order['name'] ?: 'there') . ",\n\n"
        . "Thanks, your payment for \"{$title}\" went through. Dodo Payments sends the tax receipt separately.\n\n"
        . $next . "\n\n"
        . "Your order reference is {$order['ref']}. If the placement turns out not to be a fit before it goes live, I refund in full: "
        . DEHUB_PUBLIC_SITE . "/refund-policy\n\n"
        . "Sainath\nDataEngineer Hub\n" . DEHUB_PUBLIC_SITE . "\n",
        array('Reply-To: ' . dehub_sponsor_inbox())
    );

    if (!$owner_sent || !$buyer_sent) {
        error_log('[dehub checkout] paid emails for ' . $order['ref'] . ' failed (owner ' . ($owner_sent ? 'ok' : 'failed') . ', buyer ' . ($buyer_sent ? 'ok' : 'failed') . ')');
    }
    return $owner_sent && $buyer_sent;
}

// Claims the send first, so a retried webhook or a second cron run cannot
// email twice; on failure it releases the claim and tries again later.
add_action('dehub_order_paid_emails_event', function ($order_id) {
    global $wpdb;
    $table = dehub_orders_table();
    $claimed = $wpdb->query($wpdb->prepare(
        "UPDATE {$table} SET emails_sent_at = %s WHERE id = %d AND status = 'paid' AND emails_sent_at IS NULL",
        current_time('mysql', true),
        (int) $order_id
    ));
    if (!$claimed) {
        return;
    }
    $order = dehub_order_by('id', (string) (int) $order_id);
    if ($order && !dehub_order_paid_emails($order)) {
        $wpdb->query($wpdb->prepare("UPDATE {$table} SET emails_sent_at = NULL WHERE id = %d", (int) $order_id));
        wp_schedule_single_event(time() + 10 * MINUTE_IN_SECONDS, 'dehub_order_paid_emails_event', array((int) $order_id));
    }
});

// ---- Webhook events ----

// Applies one Dodo event. Returns array('result' => ..., 'ref' => ...) or a
// WP_Error, which makes the webhook answer 500 so Dodo retries it.
function dehub_dodo_handle_event($type, $data) {
    $order = dehub_dodo_find_order($data);
    $ref = $order ? $order['ref'] : '';
    $ours = $order || dehub_dodo_is_our_payment($data);
    $payment_id = isset($data['payment_id']) ? (string) $data['payment_id'] : '';

    if ($type === 'payment.succeeded') {
        if (!$order) {
            if (!$ours) {
                return array('result' => 'ignored_unrelated', 'ref' => '');
            }
            $email = isset($data['customer']['email']) ? (string) $data['customer']['email'] : '';
            dehub_checkout_schedule_alert('Dodo payment with no matching order', array(
                'Payment' => $payment_id,
                'Charged' => dehub_checkout_money(isset($data['total_amount']) ? $data['total_amount'] : 0, isset($data['currency']) ? strtoupper((string) $data['currency']) : ''),
                'Buyer email' => $email,
                'Action' => 'Find the payment in the Dodo dashboard and contact the buyer.',
            ));
            return array('result' => 'unmatched_alerted', 'ref' => '');
        }
        // Never from refunded or partially_refunded: a late or replayed
        // payment event must not undo a refund or resend the paid emails.
        $rows = dehub_order_transition($order['id'], 'paid', array('created', 'pending', 'error', 'failed', 'cancelled', 'expired'), array(
            'payment_id' => $payment_id,
            'amount'     => isset($data['total_amount']) ? (int) $data['total_amount'] : 0,
            'tax'        => isset($data['tax']) ? (int) $data['tax'] : 0,
            'currency'   => isset($data['currency']) ? strtoupper((string) $data['currency']) : '',
            'paid_at'    => current_time('mysql', true),
        ));
        if ($rows === false) {
            return new WP_Error('dehub_db', 'Order update failed');
        }
        if ($rows === 1) {
            dehub_checkout_schedule_paid_emails((int) $order['id']);
            return array('result' => 'paid', 'ref' => $ref);
        }
        $fresh = dehub_order_by('ref', $ref);
        $now = $fresh ? $fresh['status'] : 'missing';
        if ($now !== 'paid') {
            error_log('[dehub webhook] payment.succeeded ignored for ' . $ref . ' in status ' . $now);
        }
        return array('result' => $now === 'paid' ? 'already_paid' : 'ignored_after_' . $now, 'ref' => $ref);
    }

    if ($type === 'payment.failed' || $type === 'payment.cancelled') {
        if (!$order) {
            return array('result' => 'ignored_no_order', 'ref' => '');
        }
        $rows = dehub_order_transition($order['id'], $type === 'payment.failed' ? 'failed' : 'cancelled', array('created', 'pending', 'error'));
        if ($rows === false) {
            return new WP_Error('dehub_db', 'Order update failed');
        }
        return array('result' => $rows ? 'updated' : 'noop', 'ref' => $ref);
    }

    if ($type === 'refund.succeeded') {
        if (!$order) {
            if ($ours) {
                dehub_checkout_schedule_alert('Refund for an unknown order', array('Payment' => $payment_id));
            }
            return array('result' => 'ignored_no_order', 'ref' => '');
        }
        global $wpdb;
        $amount = isset($data['amount']) ? (int) $data['amount'] : 0;
        $same_currency = empty($data['currency']) || strtoupper((string) $data['currency']) === $order['currency'];
        if ($amount > 0 && $same_currency) {
            $table = dehub_orders_table();
            $added = $wpdb->query($wpdb->prepare(
                "UPDATE {$table} SET refunded_amount = LEAST(amount, refunded_amount + %d), updated_at = %s WHERE id = %d",
                $amount,
                current_time('mysql', true),
                (int) $order['id']
            ));
            if ($added === false) {
                return new WP_Error('dehub_db', 'Refund update failed');
            }
        }
        $fresh = dehub_order_by('ref', $ref);
        if (isset($data['is_partial'])) {
            $full = !$data['is_partial'];
        } else {
            $full = !$same_currency || $amount <= 0 || ((int) $fresh['amount'] > 0 && (int) $fresh['refunded_amount'] >= (int) $fresh['amount']);
        }
        if (!dehub_order_update($order['id'], array('status' => $full ? 'refunded' : 'partially_refunded'))) {
            return new WP_Error('dehub_db', 'Refund status update failed');
        }
        dehub_checkout_schedule_alert(($full ? 'Refunded' : 'Partly refunded') . ': ' . $ref, array(
            'Refund' => $amount ? dehub_checkout_money($amount, $order['currency']) : 'amount not reported',
            'Total refunded' => dehub_checkout_money($fresh['refunded_amount'], $order['currency']),
        ));
        return array('result' => $full ? 'refunded' : 'partially_refunded', 'ref' => $ref);
    }

    if (strpos($type, 'dispute.') === 0) {
        $state = mb_substr(substr($type, 8), 0, 30);
        if (!$order) {
            if ($ours) {
                dehub_checkout_schedule_alert('Dispute ' . $state . ' on an unknown order', array('Payment' => $payment_id));
            }
            return array('result' => 'ignored_no_order', 'ref' => '');
        }
        if (!dehub_order_update($order['id'], array('dispute_status' => $state))) {
            return new WP_Error('dehub_db', 'Dispute update failed');
        }
        if (in_array($state, array('opened', 'lost'), true)) {
            dehub_checkout_schedule_alert('Dispute ' . $state . ': ' . $ref, array(
                'Payment' => $payment_id,
                'Action' => $state === 'opened' ? 'Respond in the Dodo dashboard and pause the placement.' : 'Remove the placement.',
            ));
        }
        return array('result' => 'dispute_' . $state, 'ref' => $ref);
    }

    if ($type === 'refund.failed') {
        error_log('[dehub webhook] refund.failed for payment ' . $payment_id);
    }
    return array('result' => 'ignored', 'ref' => $ref);
}

function dehub_dodo_webhook_handler($request) {
    global $wpdb;
    $webhook_id = mb_substr((string) $request->get_header('webhook-id'), 0, 100);
    $problem = dehub_dodo_signature_problem($request);
    if ($problem !== '') {
        error_log('[dehub webhook] 401 ' . $problem . ' id=' . $webhook_id);
        return new WP_REST_Response(array('ok' => false), 401);
    }
    $payload = json_decode($request->get_body(), true);
    if (!is_array($payload)) {
        error_log('[dehub webhook] 400 invalid JSON id=' . $webhook_id);
        return new WP_REST_Response(array('ok' => false), 400);
    }
    $type = mb_substr(isset($payload['type']) ? (string) $payload['type'] : '', 0, 60);
    $data = isset($payload['data']) && is_array($payload['data']) ? $payload['data'] : array();

    // Claim the delivery before acting on it. Dodo retries until it gets a
    // 2xx, and the primary key makes every webhook-id count exactly once.
    $events = dehub_webhook_events_table();
    $claimed = $wpdb->query($wpdb->prepare(
        "INSERT IGNORE INTO {$events} (id, type, received_at) VALUES (%s, %s, %s)",
        $webhook_id,
        $type,
        current_time('mysql', true)
    ));
    if ($claimed === false) {
        error_log('[dehub webhook] 500 could not record event ' . $webhook_id . ': ' . $wpdb->last_error);
        return new WP_REST_Response(array('ok' => false), 500);
    }
    if ($claimed === 0) {
        return new WP_REST_Response(array('ok' => true, 'duplicate' => true), 200);
    }

    $outcome = dehub_dodo_handle_event($type, $data);
    if (is_wp_error($outcome)) {
        $wpdb->delete($events, array('id' => $webhook_id));
        error_log('[dehub webhook] 500 ' . $type . ' ' . $webhook_id . ': ' . $outcome->get_error_message());
        return new WP_REST_Response(array('ok' => false), 500);
    }
    $wpdb->update($events, array('result' => $outcome['result'], 'order_ref' => $outcome['ref']), array('id' => $webhook_id));
    return new WP_REST_Response(array('ok' => true, 'result' => $outcome['result']), 200);
}

// ---- Daily housekeeping ----

add_action('init', function () {
    if (!wp_next_scheduled('dehub_checkout_daily')) {
        wp_schedule_event(time() + HOUR_IN_SECONDS, 'daily', 'dehub_checkout_daily');
    }
});

// Expires abandoned checkouts, prunes old webhook records, and emails the
// owner only when something needs a look.
add_action('dehub_checkout_daily', function () {
    global $wpdb;
    $orders = dehub_orders_table();
    $events = dehub_webhook_events_table();
    $now = current_time('mysql', true);
    $hours_ago = function ($hours) {
        return gmdate('Y-m-d H:i:s', time() - $hours * HOUR_IN_SECONDS);
    };

    $wpdb->query($wpdb->prepare(
        "UPDATE {$orders} SET status = 'expired', updated_at = %s WHERE status IN ('created','pending','error') AND created_at < %s",
        $now,
        $hours_ago(48)
    ));
    $wpdb->query($wpdb->prepare("DELETE FROM {$events} WHERE received_at < %s", $hours_ago(24 * 90)));

    $pending = $wpdb->get_col($wpdb->prepare("SELECT ref FROM {$orders} WHERE status = 'pending' AND created_at < %s", $hours_ago(2)));
    $unsent = $wpdb->get_col($wpdb->prepare("SELECT ref FROM {$orders} WHERE status = 'paid' AND emails_sent_at IS NULL AND paid_at < %s", $hours_ago(1)));
    $disputes = $wpdb->get_col("SELECT ref FROM {$orders} WHERE dispute_status IN ('opened','challenged')");
    if (!$pending && !$unsent && !$disputes) {
        return;
    }
    $body = '';
    if ($pending) {
        $body .= "Pending for over 2 hours (check the Dodo dashboard):\n  " . implode("\n  ", $pending) . "\n\n";
    }
    if ($unsent) {
        $body .= "Paid but order emails not sent:\n  " . implode("\n  ", $unsent) . "\n\n";
    }
    if ($disputes) {
        $body .= "Open disputes:\n  " . implode("\n  ", $disputes) . "\n\n";
    }
    wp_mail(dehub_sponsor_inbox(), '[dehub checkout] Daily check: orders need a look', $body . 'Sponsor orders: ' . admin_url('tools.php?page=dehub-sponsor-orders') . "\n");
});

// ---- REST routes ----

// LiteSpeed Cache ignores Cache-Control on REST responses and shared one
// cached copy (without the CORS header) across origins, hiding the card
// buttons. Opt every checkout route out through the plugin's own hook.
add_filter('rest_pre_dispatch', function ($result, $server, $request) {
    if (strpos($request->get_route(), '/dehub/v1/checkout') === 0) {
        do_action('litespeed_control_set_nocache', 'dehub checkout is per-request');
        if (!defined('DONOTCACHEPAGE')) {
            define('DONOTCACHEPAGE', true);
        }
    }
    return $result;
}, 10, 3);

// Hostinger's LiteSpeed still caches the two GET routes, so make every copy
// valid for any origin. They are public and never use cookies. The POST
// route keeps the origin allowlist from dehub_send_cors_headers().
add_filter('rest_pre_serve_request', function ($served, $result, $request) {
    $public_get = array('/dehub/v1/checkout/options', '/dehub/v1/checkout/status');
    if ($request->get_method() === 'GET' && in_array($request->get_route(), $public_get, true) && !headers_sent()) {
        header('Access-Control-Allow-Origin: *', true);
        header_remove('Access-Control-Allow-Credentials');
    }
    return $served;
}, 99, 3); // after core's rest_send_cors_headers (10)

add_action('rest_api_init', function () {
    // Which packages can be paid by card right now. Lets the site hide the
    // card buttons until the Dodo products exist.
    register_rest_route('dehub/v1', '/checkout/options', array(
        'methods'  => 'GET',
        'permission_callback' => '__return_true',
        'callback' => function () {
            $response = rest_ensure_response(array(
                'enabled' => dehub_dodo_ready(),
                'mode'    => dehub_dodo_mode(),
                'plans'   => dehub_dodo_ready() ? array_keys(dehub_dodo_products()) : array(),
            ));
            $response->header('Cache-Control', 'no-store');
            $response->header('X-LiteSpeed-Cache-Control', 'no-cache');
            return $response;
        },
    ));

    register_rest_route('dehub/v1', '/checkout', array(
        'methods'  => 'POST',
        'permission_callback' => '__return_true',
        'callback' => function ($request) {
            if (!dehub_dodo_ready()) {
                return new WP_REST_Response(array('success' => false, 'message' => 'Card checkout is not set up yet. Please use the inquiry form.'), 503);
            }
            if ((string) $request->get_param('company_url') !== '') {
                return new WP_REST_Response(array('success' => false, 'message' => 'Request rejected.'), 400);
            }

            $package = sanitize_key((string) $request->get_param('package'));
            $plan = sanitize_key((string) $request->get_param('plan'));
            $products = dehub_dodo_products();
            $product_key = $package . ':' . $plan;
            if (!isset($products[$product_key])) {
                return new WP_REST_Response(array('success' => false, 'message' => 'That package cannot be paid by card yet.'), 400);
            }

            $raw_email = trim((string) $request->get_param('email'));
            $email = sanitize_email($raw_email);
            $name = sanitize_text_field((string) $request->get_param('name'));
            if (mb_strlen($raw_email) > 190 || !is_email($email) || $name === '') {
                return new WP_REST_Response(array('success' => false, 'message' => 'Please enter your name and a valid email.'), 400);
            }
            $raw_website = trim((string) $request->get_param('website'));
            $website = $raw_website === '' ? '' : esc_url_raw($raw_website, array('http', 'https'));
            if ($raw_website !== '' && $website === '') {
                return new WP_REST_Response(array('success' => false, 'message' => 'The website must start with http:// or https://.'), 400);
            }

            $limits = array(
                array('dehub_co_' . md5(dehub_client_ip()), 6, 10 * MINUTE_IN_SECONDS),
                array('dehub_co_e_' . md5(strtolower($email)), 4, HOUR_IN_SECONDS),
            );
            foreach ($limits as $limit) {
                if ((int) get_transient($limit[0]) >= $limit[1]) {
                    return new WP_REST_Response(array('success' => false, 'message' => 'Too many attempts. Try again in a few minutes or email me.'), 429);
                }
            }
            foreach ($limits as $limit) {
                set_transient($limit[0], (int) get_transient($limit[0]) + 1, $limit[2]);
            }

            $order = array(
                'ref'        => 'deh_' . bin2hex(random_bytes(12)),
                'package'    => $package,
                'plan'       => $plan,
                'email'      => $email,
                'name'       => mb_substr($name, 0, 120),
                'company'    => mb_substr(sanitize_text_field((string) $request->get_param('company')), 0, 160),
                'website'    => mb_substr($website, 0, 255),
                'notes'      => mb_substr(sanitize_textarea_field((string) $request->get_param('notes')), 0, 4000),
                'status'     => 'created',
                'mode'       => dehub_dodo_mode(),
                'created_at' => current_time('mysql', true),
                'updated_at' => current_time('mysql', true),
            );

            global $wpdb;
            if (!$wpdb->insert(dehub_orders_table(), $order)) {
                error_log('[dehub checkout] order insert failed: ' . $wpdb->last_error);
                return new WP_REST_Response(array('success' => false, 'message' => 'Could not start checkout. Please email me instead.'), 500);
            }
            $order_id = (int) $wpdb->insert_id;

            $base = $order['mode'] === 'live' ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com';
            $body = array(
                'product_cart' => array(array('product_id' => $products[$product_key], 'quantity' => 1)),
                'customer'     => array('email' => $email, 'name' => $order['name']),
                'return_url'   => DEHUB_PUBLIC_SITE . '/advertise/checkout?order=' . rawurlencode($order['ref']),
                'metadata'     => array('order_ref' => $order['ref'], 'package' => $package, 'plan' => $plan),
            );
            $response = wp_remote_post($base . '/checkouts', array(
                'timeout' => 20,
                'headers' => array(
                    'Authorization' => 'Bearer ' . dehub_newsletter_const('DEHUB_DODO_API_KEY'),
                    'Content-Type'  => 'application/json',
                ),
                'body' => wp_json_encode($body),
            ));

            $code = is_wp_error($response) ? 0 : (int) wp_remote_retrieve_response_code($response);
            $data = is_wp_error($response) ? null : json_decode(wp_remote_retrieve_body($response), true);
            if ($code < 200 || $code >= 300 || empty($data['checkout_url'])) {
                $detail = is_wp_error($response) ? $response->get_error_message() : ('HTTP ' . $code . ' ' . mb_substr(wp_remote_retrieve_body($response), 0, 300));
                error_log('[dehub checkout] Dodo session failed for ' . $order['ref'] . ': ' . $detail);
                dehub_order_update($order_id, array('status' => 'error'));
                return new WP_REST_Response(array('success' => false, 'message' => 'The payment provider did not respond. Please try again or email me.'), 502);
            }

            dehub_order_update($order_id, array(
                'status'     => 'pending',
                'session_id' => isset($data['session_id']) ? (string) $data['session_id'] : '',
            ));
            return new WP_REST_Response(array('success' => true, 'checkout_url' => $data['checkout_url'], 'order' => $order['ref']), 200);
        },
    ));

    // Order status for the return page. The reference is random, and only the
    // package and status are returned, never the buyer's details.
    register_rest_route('dehub/v1', '/checkout/status', array(
        'methods'  => 'GET',
        'permission_callback' => '__return_true',
        'callback' => function ($request) {
            $ref = (string) $request->get_param('order');
            $order = preg_match('/^deh_[a-f0-9]{24}$/', $ref) ? dehub_order_by('ref', $ref) : null;
            if (!$order) {
                return new WP_REST_Response(array('success' => false, 'message' => 'Order not found.'), 404);
            }
            $response = rest_ensure_response(array(
                'success' => true,
                'status'  => $order['status'],
                'package' => $order['package'],
                'plan'    => $order['plan'],
                'mode'    => $order['mode'],
            ));
            $response->header('Cache-Control', 'no-store');
            $response->header('X-LiteSpeed-Cache-Control', 'no-cache');
            return $response;
        },
    ));

    register_rest_route('dehub/v1', '/dodo-webhook', array(
        'methods'  => 'POST',
        'permission_callback' => '__return_true',
        'callback' => 'dehub_dodo_webhook_handler',
    ));
});

// ---- Tools > Sponsor orders ----

add_action('admin_menu', function () {
    add_management_page('Sponsor orders', 'Sponsor orders', 'manage_options', 'dehub-sponsor-orders', function () {
        if (!current_user_can('manage_options')) {
            return;
        }
        global $wpdb;
        $table = dehub_orders_table();
        $events_table = dehub_webhook_events_table();
        $statuses = array('created', 'pending', 'paid', 'failed', 'cancelled', 'error', 'expired', 'refunded', 'partially_refunded');
        $status = isset($_GET['status']) && in_array($_GET['status'], $statuses, true) ? $_GET['status'] : '';
        $mode = isset($_GET['mode']) && in_array($_GET['mode'], array('test', 'live'), true) ? $_GET['mode'] : '';
        $where = array('1=1');
        $args = array();
        if ($status !== '') {
            $where[] = 'status = %s';
            $args[] = $status;
        }
        if ($mode !== '') {
            $where[] = 'mode = %s';
            $args[] = $mode;
        }
        $sql = "SELECT * FROM {$table} WHERE " . implode(' AND ', $where) . ' ORDER BY id DESC LIMIT 100';
        $rows = $wpdb->get_results($args ? $wpdb->prepare($sql, $args) : $sql, ARRAY_A);
        $catalog = dehub_checkout_catalog();
        $stale_before = gmdate('Y-m-d H:i:s', time() - 2 * HOUR_IN_SECONDS);

        echo '<div class="wrap"><h1>Sponsor orders</h1>';
        echo '<p>Checkout is <strong>' . (dehub_dodo_ready() ? 'on' : 'off') . '</strong> in <strong>' . esc_html(dehub_dodo_mode()) . '</strong> mode. ';
        echo 'Orders DB version <strong>' . esc_html((string) get_option('dehub_orders_db_version')) . '</strong> (expected ' . esc_html(DEHUB_ORDERS_DB_VERSION) . '). ';
        echo 'Webhook URL for Dodo: <code>' . esc_html(rest_url('dehub/v1/dodo-webhook')) . '</code></p>';

        echo '<form method="get" style="margin:12px 0"><input type="hidden" name="page" value="dehub-sponsor-orders">';
        echo '<select name="status"><option value="">All statuses</option>';
        foreach ($statuses as $s) {
            echo '<option value="' . esc_attr($s) . '"' . selected($status, $s, false) . '>' . esc_html($s) . '</option>';
        }
        echo '</select> <select name="mode"><option value="">Test and live</option>';
        foreach (array('live', 'test') as $m) {
            echo '<option value="' . esc_attr($m) . '"' . selected($mode, $m, false) . '>' . esc_html($m) . '</option>';
        }
        echo '</select> <button class="button">Filter</button></form>';

        echo '<table class="widefat striped"><thead><tr><th>Created (UTC)</th><th>Status</th><th>Package</th><th>Buyer</th><th>Charged</th><th>Refunded</th><th>Paid / emails</th><th>Notes</th><th>Ref</th></tr></thead><tbody>';
        if (!$rows) {
            echo '<tr><td colspan="9">No orders.</td></tr>';
        }
        foreach ((array) $rows as $row) {
            $title = isset($catalog[$row['package']]) ? $catalog[$row['package']]['title'] : $row['package'];
            $stale = $row['status'] === 'pending' && $row['created_at'] < $stale_before;
            echo '<tr' . ($stale ? ' style="background:#fff4e5"' : '') . '>';
            echo '<td>' . esc_html($row['created_at']) . '</td>';
            echo '<td>' . esc_html($row['status'] . ($row['mode'] === 'test' ? ' (test)' : ''))
                . ($row['dispute_status'] !== '' ? '<br><strong style="color:#b32d2e">dispute ' . esc_html($row['dispute_status']) . '</strong>' : '')
                . ($stale ? '<br><small>pending over 2h</small>' : '') . '</td>';
            echo '<td>' . esc_html($title . ' / ' . $row['plan']) . '<br><small>list $' . esc_html((string) dehub_checkout_list_price($row['package'], $row['plan'])) . '</small></td>';
            echo '<td>' . esc_html($row['name']) . '<br><a href="mailto:' . esc_attr($row['email']) . '">' . esc_html($row['email']) . '</a><br>' . esc_html($row['company']) . ' ' . ($row['website'] ? '<a href="' . esc_url($row['website']) . '" rel="noopener" target="_blank">site</a>' : '') . '</td>';
            echo '<td>' . ($row['amount'] ? esc_html(dehub_checkout_money($row['amount'], $row['currency'])) . ($row['tax'] ? '<br><small>tax ' . esc_html(dehub_checkout_money($row['tax'], $row['currency'])) . '</small>' : '') : '') . '</td>';
            echo '<td>' . ($row['refunded_amount'] ? esc_html(dehub_checkout_money($row['refunded_amount'], $row['currency'])) : '') . '</td>';
            echo '<td>' . esc_html((string) $row['paid_at']) . ($row['paid_at'] ? '<br><small>' . ($row['emails_sent_at'] ? 'emails sent' : 'emails not sent') . '</small>' : '') . '</td>';
            echo '<td style="max-width:280px;white-space:pre-wrap">' . esc_html($row['notes']) . '</td>';
            echo '<td><code>' . esc_html($row['ref']) . '</code><br><small>' . esc_html($row['payment_id']) . '</small></td>';
            echo '</tr>';
        }
        echo '</tbody></table>';

        $events = $wpdb->get_results("SELECT * FROM {$events_table} ORDER BY received_at DESC LIMIT 20", ARRAY_A);
        echo '<h2 style="margin-top:24px">Recent webhook events</h2>';
        echo '<table class="widefat striped"><thead><tr><th>Received (UTC)</th><th>Type</th><th>Result</th><th>Order</th><th>Webhook id</th></tr></thead><tbody>';
        if (!$events) {
            echo '<tr><td colspan="5">No webhook events recorded yet.</td></tr>';
        }
        foreach ((array) $events as $event) {
            echo '<tr><td>' . esc_html($event['received_at']) . '</td><td>' . esc_html($event['type']) . '</td><td>' . esc_html($event['result']) . '</td><td><code>' . esc_html($event['order_ref']) . '</code></td><td><small>' . esc_html($event['id']) . '</small></td></tr>';
        }
        echo '</tbody></table></div>';
    });
});

// ============================================================================
// END OF FILE - ALL CODE COMPLETE AND VERIFIED
// ============================================================================
?>
