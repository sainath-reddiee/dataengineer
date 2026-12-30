<?php
// Executable stub lifecycle tests (no WP install). php tests/lifecycle_tests.php
error_reporting(E_ALL & ~E_DEPRECATED);
define('ABSPATH', sys_get_temp_dir() . '/');
define('HOUR_IN_SECONDS', 3600); define('DAY_IN_SECONDS', 86400); define('MINUTE_IN_SECONDS', 60);
define('DEHUB_NL2_VERSION', '0.1.6');
define('DEHUB_NL2_DIR', dirname(__DIR__) . '/');
define('DEHUB_NL2_BATCH', 40); define('DEHUB_NL2_DAILY_CAP', 250);
define('DEHUB_NL2_TZ', 'Asia/Kolkata'); define('DEHUB_NL2_SCHEMA_VERSION', '1');
define('ARRAY_A', 'ARRAY_A');

$GLOBALS['__o'] = array(); $GLOBALS['__t'] = array(); $GLOBALS['__mail'] = array();
$GLOBALS['__mail_ok'] = true; $GLOBALS['__routes'] = array(); $GLOBALS['__hooks'] = array();
function get_option($k, $d = false) { return $GLOBALS['__o'][$k] ?? $d; }
function update_option($k, $v, $a = null) { $GLOBALS['__o'][$k] = $v; return true; }
function add_option($k, $v, $a = '', $b = null) { if (!isset($GLOBALS['__o'][$k])) $GLOBALS['__o'][$k] = $v; return true; }
function delete_option($k) { unset($GLOBALS['__o'][$k]); return true; }
function get_transient($k) { return $GLOBALS['__t'][$k] ?? false; }
function set_transient($k, $v, $e = 0) { $GLOBALS['__t'][$k] = $v; return true; }
function delete_transient($k) { unset($GLOBALS['__t'][$k]); return true; }
function sanitize_text_field($s) { return trim(strip_tags((string) $s)); }
function sanitize_email($s) { return trim((string) $s); }
function sanitize_key($s) { return strtolower(preg_replace('/[^a-zA-Z0-9_\-]/', '', (string) $s)); }
function is_email($s) { return (bool) filter_var($s, FILTER_VALIDATE_EMAIL); }
function wp_unslash($v) { return is_string($v) ? stripslashes($v) : $v; }
function wp_json_encode($v) { return json_encode($v); }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_url($s) { return (string) $s; }
function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function apply_filters($tag, $value) { return $value; }
function do_action() {}
function add_action($h, $cb, $p = 10, $a = 1) { $GLOBALS['__hooks'][$h][$p][] = $cb; }
function add_filter($h, $cb, $p = 10, $a = 1) { $GLOBALS['__hooks'][$h][$p][] = $cb; }
function remove_action($h, $cb, $p = 10) {}
function remove_filter($h, $cb, $p = 10) {}
function current_user_can($c) { return !empty($GLOBALS['__admin']); }
function wp_salt($s = '') { return 'stub-salt'; }
function rest_url($path = '') { return 'https://app.dataengineerhub.blog/wp-json/' . ltrim($path, '/'); }
function add_query_arg($k, $v, $url) { return $url . (strpos($url, '?') === false ? '?' : '&') . $k . '=' . rawurlencode($v); }
function wp_mail($to, $subject, $html, $headers = array()) {
    $GLOBALS['__mail'][] = array('to' => $to, 'subject' => $subject, 'html' => $html, 'headers' => $headers);
    return $GLOBALS['__mail_ok'];
}
function register_rest_route($ns, $route, $args, $override = false) {
    $key = $ns . $route;
    if ($override || !isset($GLOBALS['__routes'][$key])) $GLOBALS['__routes'][$key] = $args;
    else $GLOBALS['__routes'][$key] = array_merge((array) $GLOBALS['__routes'][$key], (array) $args);
}
function rest_ensure_response($data) { return new WP_REST_Response($data, 200); }
function is_wp_error($t) { return $t instanceof WP_Error; }
function wp_generate_uuid4() { return 'uuid-' . bin2hex(random_bytes(4)); }

class WP_Error {
    public $code; public $message; public $data;
    public function __construct($c = '', $m = '', $d = '') { $this->code = $c; $this->message = $m; $this->data = $d; }
    public function get_error_code() { return $this->code; }
    public function get_error_message() { return $this->message; }
    public function get_error_data() { return $this->data; }
}
class WP_REST_Response {
    public $data; public $status; public $headers = array();
    public function __construct($d = null, $s = 200) { $this->data = $d; $this->status = $s; }
    public function header($k, $v) { $this->headers[$k] = $v; }
    public function get_data() { return $this->data; }
    public function get_headers() { return $this->headers; }
    public function get_status() { return $this->status; }
}
class WP_REST_Request {
    public $params; public $route = '';
    public function __construct($params = array()) { $this->params = $params; }
    public function get_param($k) { return $this->params[$k] ?? null; }
    public function get_params() { return $this->params; }
    public function get_header($k) { return null; }
    public function get_route() { return $this->route; }
    public function get_body() { return ''; }
}

/** In-memory fake $wpdb honouring the queries the lifecycle paths use. */
class FakeWpdb {
    public $prefix = 'wp_'; public $tables = array(); public $next_id = 1; public $rows_affected = 0;
    public function prepare($q, ...$args) {
        $i = 0;
        return preg_replace_callback('/%[sd]/', function ($m) use ($args, &$i) {
            $v = $args[$i++];
            return $m[0] === '%d' ? (string) (int) $v : "'" . str_replace("'", "\\'", (string) $v) . "'";
        }, $q);
    }
    private function table_of($q) {
        foreach (array_keys($this->tables) as $t) if (strpos($q, $t) !== false) return $t;
        if (preg_match('/(?:FROM|INTO|UPDATE)\s+(\S+)/', $q, $m)) return trim($m[1], '`');
        return '';
    }
    private function where_val($q, $col) {
        return preg_match("/{$col}\\s*=\\s*'([^']*)'/", $q, $m) ? stripslashes($m[1]) : null;
    }
    public function get_row($q) {
        $t = $this->table_of($q);
        foreach ($this->tables[$t] ?? array() as $row) {
            $conds = array();
            foreach (array('email', 'token', 'item_key', 'type') as $col) {
                $v = $this->where_val($q, $col);
                if ($v !== null) $conds[$col] = $v;
            }
            if (preg_match('/subscriber_id\s*=\s*(\d+)/', $q, $mm)) $conds['subscriber_id'] = $mm[1];
            if ($conds) {
                $match = true;
                foreach ($conds as $col => $v) if ((string) ($row[$col] ?? '') !== (string) $v) $match = false;
                if ($match) return (object) $row;
            }
        }
        return null;
    }
    public function get_var($q) {
        $t = $this->table_of($q);
        if (strpos($q, 'COUNT(*)') !== false) return count($this->tables[$t] ?? array());
        $hash = $this->where_val($q, 'email_hash');
        foreach ($this->tables[$t] ?? array() as $row) {
            if ($hash !== null && ($row['email_hash'] ?? '') === $hash) {
                return strpos($q, 'SELECT reason') !== false ? ($row['reason'] ?? '') : ($row['id'] ?? null);
            }
        }
        return null;
    }
    public function get_results($q, $out = null) {
        $t = $this->table_of($q);
        if (strpos($q, 'GROUP BY status') !== false) {
            $counts = array();
            foreach ($this->tables[$t] ?? array() as $row) $counts[$row['status']] = ($counts[$row['status']] ?? 0) + 1;
            $res = array();
            foreach ($counts as $s => $c) $res[] = (object) array('status' => $s, 'c' => $c);
            return $res;
        }
        $rows = array_values($this->tables[$t] ?? array());
        return $out === ARRAY_A ? $rows : array_map(function ($r) { return (object) $r; }, $rows);
    }
    public function get_col($q) { return array(); }
    public function insert($table, $data) {
        $data['id'] = $this->next_id++;
        $this->tables[$table][$data['id']] = $data;
        return 1;
    }
    public function update($table, $data, $where) {
        $n = 0;
        foreach ($this->tables[$table] ?? array() as $id => $row) {
            $match = true;
            foreach ($where as $k => $v) if ((string) ($row[$k] ?? '') !== (string) $v) $match = false;
            if ($match) { $this->tables[$table][$id] = array_merge($row, $data); $n++; }
        }
        return $n;
    }
    public function delete($table, $where) {
        $n = 0;
        foreach ($this->tables[$table] ?? array() as $id => $row) {
            $match = true;
            foreach ($where as $k => $v) if ((string) ($row[$k] ?? '') !== (string) $v) $match = false;
            if ($match) { unset($this->tables[$table][$id]); $n++; }
        }
        return $n;
    }
    public function query($q) {
        $t = $this->table_of($q);
        if (stripos($q, 'INSERT IGNORE INTO') === 0) {
            preg_match_all("/'([^']*)'/", $q, $m);
            $vals = array_map('stripslashes', $m[1]);
            preg_match('/VALUES \((\d+),/', $q, $mm);
            $sid = (int) ($mm[1] ?? 0);
            foreach ($this->tables[$t] ?? array() as $existing) {
                if ((int) $existing['subscriber_id'] === $sid && $existing['item_key'] === $vals[0] && $existing['type'] === $vals[1]) {
                    $this->rows_affected = 0; return 0;
                }
            }
            $row = array('id' => $this->next_id++, 'subscriber_id' => $sid, 'item_key' => $vals[0],
                         'type' => $vals[1], 'candidate_id' => null, 'status' => 'claimed',
                         'created_at' => $vals[2] ?? '');
            $this->tables[$t][$row['id']] = $row;
            $this->rows_affected = 1;
            return 1;
        }
        if (stripos($q, 'INSERT INTO') === 0) {
            // suppressions upsert: parse quoted values in order
            preg_match_all("/'([^']*)'/", $q, $m);
            $vals = array_map('stripslashes', $m[1]);
            // first 5 values are email,hash,reason,detail,created (rest are literals in ON DUPLICATE)
            $row = array('id' => $this->next_id++, 'email' => $vals[0], 'email_hash' => $vals[1],
                         'reason' => $vals[2], 'detail' => $vals[3], 'created_at' => $vals[4]);
            foreach ($this->tables[$t] ?? array() as $id => $existing) {
                if ($existing['email_hash'] === $row['email_hash']) {
                    if (!in_array($existing['reason'], array('complaint', 'hard_bounce', 'manual'), true)) {
                        $this->tables[$t][$id] = array_merge($existing, $row, array('id' => $id));
                    }
                    return 1;
                }
            }
            $this->tables[$t][$row['id']] = $row;
            return 1;
        }
        if (stripos($q, 'DELETE FROM') === 0) {
            $cutoff = null;
            if (preg_match("/confirm_expires < '([^']*)'/", $q, $m)) $cutoff = $m[1];
            $n = 0;
            foreach ($this->tables[$t] ?? array() as $id => $row) {
                if (($row['status'] ?? '') === 'pending' && !empty($row['confirm_expires'])
                    && $cutoff !== null && $row['confirm_expires'] < $cutoff) {
                    unset($this->tables[$t][$id]); $n++;
                }
            }
            return $n;
        }
        if (stripos($q, 'UPDATE') === 0) {
            if (strpos($q, 'confirm_expires =') !== false && strpos($q, 'IS NULL') !== false) {
                preg_match("/confirm_expires = '([^']*)'/", $q, $m);
                $n = 0;
                foreach ($this->tables[$t] ?? array() as $id => $row) {
                    if (($row['status'] ?? '') === 'pending' && empty($row['confirm_expires'])) {
                        $this->tables[$t][$id]['confirm_expires'] = $m[1]; $n++;
                    }
                }
                return $n;
            }
            if (strpos($q, 'suppressed_at = NULL') !== false) {
                $email = $this->where_val($q, 'email');
                foreach ($this->tables[$t] ?? array() as $id => $row) {
                    if (($row['email'] ?? '') === $email && ($row['suppression_reason'] ?? '') === 'unsubscribe') {
                        $this->tables[$t][$id]['suppressed_at'] = null;
                        $this->tables[$t][$id]['suppression_reason'] = null;
                    }
                }
                return 1;
            }
            return 0;
        }
        return 0;
    }
    public function get_charset_collate() { return ''; }
}

foreach (array('schema', 'settings', 'policy', 'renderer', 'dispatch', 'rest', 'portability') as $f) {
    require DEHUB_NL2_DIR . 'includes/class-dehub-nl2-' . $f . '.php';
}

$pass = 0; $fail = 0;
function check($name, $cond) {
    global $pass, $fail;
    if ($cond) { $pass++; echo "PASS {$name}\n"; }
    else { $fail++; echo "FAIL {$name}\n"; }
}
function reset_state($postal, $mode = 'test') {
    $GLOBALS['wpdb'] = new FakeWpdb();
    $GLOBALS['wpdb']->tables = array(
        'wp_newsletter_subscribers' => array(),
        'wp_dehub_nl2_suppressions' => array(),
        'wp_dehub_nl2_send_ledger' => array(),
        'wp_dehub_nl2_candidates' => array(),
        'wp_dehub_nl2_queue' => array(),
    );
    $GLOBALS['__o'] = array(
        'admin_email' => 'admin@example.test',
        'dehub_nl2_settings' => array_merge(Dehub_NL2_Settings::defaults(), array(
            'mode' => $mode, 'from_email' => 'sainath@dataengineerhub.blog',
            'reply_to' => 'sainath@dataengineerhub.blog', 'postal_address' => $postal,
        )),
    );
    $GLOBALS['__t'] = array(); $GLOBALS['__mail'] = array(); $GLOBALS['__mail_ok'] = true;
    $GLOBALS['__routes'] = array(); $_SERVER['REMOTE_ADDR'] = '203.0.113.9';
    unset($_SERVER['HTTP_CF_CONNECTING_IP']);
}
function subs() { return array_values($GLOBALS['wpdb']->tables['wp_newsletter_subscribers']); }
function req($params) { return new WP_REST_Request($params); }

// 1. Postal blank: paused, no row, no mail
reset_state('');
$r = Dehub_NL2_Rest::subscribe(req(array('email' => 'a@example.test')));
check('paused 503', is_wp_error($r) && $r->get_error_code() === 'dehub_nl2_paused');
check('paused no row', count(subs()) === 0);
check('paused no mail', count($GLOBALS['__mail']) === 0);

// 2. Honeypot fake success even while paused
$r = Dehub_NL2_Rest::subscribe(req(array('email' => 'bot@example.test', 'company_url' => 'x')));
check('honeypot fake', !is_wp_error($r) && $r->data['success'] === true && count(subs()) === 0);

// 3. Postal saved TEST: pending + confirm to real subscriber
reset_state('1 Test Street, Hyderabad 500001');
$r = Dehub_NL2_Rest::subscribe(req(array('email' => 'a@example.test', 'source' => 'homepage')));
check('subscribe pending', !is_wp_error($r) && $r->data['pending'] === true && $r->data['confirmation_email_sent'] === true);
check('pending row', count(subs()) === 1 && subs()[0]['status'] === 'pending');
check('confirm mail to subscriber', count($GLOBALS['__mail']) === 1 && $GLOBALS['__mail'][0]['to'] === 'a@example.test');
check('confirm no TEST prefix', strpos($GLOBALS['__mail'][0]['subject'], '[TEST]') !== 0);
$token = subs()[0]['token'];

// 4. Duplicate pending throttled, no second mail
$r = Dehub_NL2_Rest::subscribe(req(array('email' => 'a@example.test')));
check('duplicate throttled', $r->data['confirmation_email_sent'] === false && count($GLOBALS['__mail']) === 1);

// 5. Confirm -> active + welcome once; second confirm no second welcome
$r = Dehub_NL2_Rest::confirm(req(array('token' => $token)));
check('confirm redirect', $r->status === 302 && strpos($r->headers['Location'], 'confirmed=1') !== false);
check('active after confirm', subs()[0]['status'] === 'active');
check('welcome sent', count($GLOBALS['__mail']) === 2 && $GLOBALS['__mail'][1]['to'] === 'a@example.test');
Dehub_NL2_Rest::confirm(req(array('token' => $token)));
check('welcome once', count($GLOBALS['__mail']) === 2);

// 6. Already active duplicate
$r = Dehub_NL2_Rest::subscribe(req(array('email' => 'a@example.test')));
check('already active', $r->data['already'] === true && $r->data['pending'] === false);

// 7. Strong suppression: fake success, no row/mail; confirm blocked
reset_state('1 Test Street, Hyderabad 500001');
Dehub_NL2_Policy::suppress('bad@example.test', 'complaint', 'test');
$r = Dehub_NL2_Rest::subscribe(req(array('email' => 'bad@example.test')));
check('suppressed fake', $r->data['success'] === true && $r->data['pending'] === true && count(subs()) === 0 && count($GLOBALS['__mail']) === 0);

// 8. Suppressed after pending: confirm must not activate
reset_state('1 Test Street, Hyderabad 500001');
Dehub_NL2_Rest::subscribe(req(array('email' => 'b@example.test')));
$tok2 = subs()[0]['token'];
Dehub_NL2_Policy::suppress('b@example.test', 'hard_bounce', 'test');
$mails = count($GLOBALS['__mail']);
$r = Dehub_NL2_Rest::confirm(req(array('token' => $tok2)));
check('suppressed confirm blocked', subs()[0]['status'] === 'pending' && count($GLOBALS['__mail']) === $mails);

// 9. Expired + NULL expiry + purge
reset_state('1 Test Street, Hyderabad 500001');
Dehub_NL2_Rest::subscribe(req(array('email' => 'c@example.test')));
$tok3 = subs()[0]['token'];
$id3 = subs()[0]['id'];
$GLOBALS['wpdb']->tables['wp_newsletter_subscribers'][$id3]['confirm_expires'] =
    Dehub_NL2_Settings::mysql_ist(Dehub_NL2_Settings::now_ist()->modify('-10 days'));
$r = Dehub_NL2_Rest::confirm(req(array('token' => $tok3)));
check('expired redirect', strpos($r->headers['Location'], 'confirm=expired') !== false);
check('purge deletes old pending', Dehub_NL2_Dispatch::purge_expired_pendings() === 1 && count(subs()) === 0);

// 10. Tamper token
$r = Dehub_NL2_Rest::confirm(req(array('token' => 'deadbeef')));
check('tamper invalid', strpos($r->headers['Location'], 'confirm=invalid') !== false);

// 11. Legacy aliases override
reset_state('1 Test Street, Hyderabad 500001');
register_rest_route('wp/v2', '/newsletter/subscribe', array('methods' => 'POST', 'callback' => 'legacy_cb', 'permission_callback' => '__return_true'));
Dehub_NL2_Rest::register_legacy_aliases();
$alias = $GLOBALS['__routes']['wp/v2/newsletter/subscribe'];
check('alias override wins', $alias['callback'] === array('Dehub_NL2_Rest', 'subscribe'));
check('brevo gone alias', isset($GLOBALS['__routes']['wp/v2/newsletter/brevo-status']));
check('export alias', isset($GLOBALS['__routes']['wp/v2/newsletter/subscribers']));

// 12. CF IP rate key differs per CF IP
reset_state('1 Test Street, Hyderabad 500001');
$_SERVER['HTTP_CF_CONNECTING_IP'] = '198.51.100.7';
Dehub_NL2_Rest::subscribe(req(array('email' => 'd@example.test')));
check('cf ip transient', get_transient('dehub_nl2_ip_' . md5('198.51.100.7')) !== false);

echo "\n{$pass} passed, {$fail} failed\n";
exit($fail ? 1 : 0);
