<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Options and the hard send preconditions. Mode defaults to 'test'
 * (admin-only). TEST seed previews may use a labelled placeholder postal
 * footer; LIVE fails closed until a real postal address and From identity
 * are configured — the footer promise and anti-spam law depend on them.
 */
class Dehub_NL2_Settings
{
    const OPTION = 'dehub_nl2_settings';
    const TEST_POSTAL_PLACEHOLDER = '[TEST ONLY — postal address to be added before live send]';

    /** Empty, or placeholder wording anywhere (case-insensitive). */
    public static function postal_is_placeholder($value = null)
    {
        $postal = trim((string) ($value === null ? self::get('postal_address') : $value));
        return $postal === ''
            || (bool) preg_match('/test[\s\-_]+only|placeholder|to[\s\-_]+be[\s\-_]+added/i', $postal);
    }

    /** Footer value: canonical placeholder in TEST, never persisted. */
    public static function postal_for_footer()
    {
        $postal = trim((string) self::get('postal_address'));
        if (!self::is_live() && self::postal_is_placeholder($postal)) {
            return self::TEST_POSTAL_PLACEHOLDER;
        }
        return $postal;
    }

    public static function defaults()
    {
        return array(
            'mode' => 'test', // 'test' (admin only) | 'live'
            'from_name' => 'Sainath · DataEngineer Hub',
            'from_email' => '',
            'reply_to' => '',
            'postal_address' => '',
            'daily_cap' => DEHUB_NL2_DAILY_CAP,
            'batch_size' => DEHUB_NL2_BATCH,
            'confirm_expiry_hours' => 48,
            'quiet_start' => 22, // IST hour, inclusive
            'quiet_end' => 7,    // IST hour, exclusive
            'issue_number' => 0, // last E Weekly issue issued
        );
    }

    public static function seed_defaults()
    {
        if (get_option(self::OPTION) === false) {
            add_option(self::OPTION, self::defaults(), '', false);
        }
    }

    public static function all()
    {
        $saved = get_option(self::OPTION, array());
        return array_merge(self::defaults(), is_array($saved) ? $saved : array());
    }

    public static function get($key)
    {
        $all = self::all();
        return isset($all[$key]) ? $all[$key] : null;
    }

    public static function update(array $patch)
    {
        $next = array_merge(self::all(), $patch);
        $next['mode'] = ($next['mode'] === 'live') ? 'live' : 'test';
        if ((array_key_exists('mode', $patch) || array_key_exists('postal_address', $patch))
            && $next['mode'] === 'live' && self::postal_is_placeholder($next['postal_address'])) {
            $next['mode'] = 'test'; // LIVE flip refused without real postal
        }
        $next['daily_cap'] = max(1, min(1000, (int) $next['daily_cap']));
        $next['batch_size'] = max(1, min(100, (int) $next['batch_size']));
        $next['confirm_expiry_hours'] = max(1, min(168, (int) $next['confirm_expiry_hours']));
        update_option(self::OPTION, $next, false);
        return $next;
    }

    public static function is_live()
    {
        // wp-config constant wins over the option so live can be forced off
        // from the server without touching the database.
        if (defined('DEHUB_NL2_MODE')) {
            return DEHUB_NL2_MODE === 'live';
        }
        return self::get('mode') === 'live';
    }

    /**
     * Returns '' when sending is allowed, else the blocking reason.
     * Checked at approval time AND again at dispatch time.
     */
    public static function send_blocker()
    {
        $from = trim((string) self::get('from_email'));
        if ($from === '' || !is_email($from)) {
            return 'from_email option is not set to a valid monitored mailbox';
        }
        if (preg_match('/^no-?reply@/i', $from)) {
            return 'from_email must be a monitored mailbox, never noreply@';
        }
        $reply = trim((string) self::get('reply_to'));
        if ($reply !== '' && !is_email($reply)) {
            return 'reply_to option is not a valid email address';
        }
        if (self::is_live() && self::postal_is_placeholder()) {
            return 'postal_address is empty or a TEST placeholder — LIVE send blocked until a real postal address is saved (required in every footer)';
        }
        return '';
    }

    /**
     * Public site base URL (article/newsletter links in email). This is a
     * brand constant, not a hosting assumption: it stays correct if WordPress
     * moves hosts or behind a CDN, because it never derives from the WP
     * install URL. Override with the dehub_nl2_public_site filter or the
     * DEHUB_NL2_PUBLIC_SITE wp-config constant if the domain ever changes.
     */
    public static function public_site()
    {
        $site = defined('DEHUB_NL2_PUBLIC_SITE') ? DEHUB_NL2_PUBLIC_SITE : 'https://dataengineerhub.blog';
        return rtrim((string) apply_filters('dehub_nl2_public_site', $site), '/');
    }

    public static function reply_to()
    {
        $reply = trim((string) self::get('reply_to'));
        return $reply !== '' ? $reply : trim((string) self::get('from_email'));
    }

    /** Current time as a DateTimeImmutable in IST (site timezone is not trusted). */
    public static function now_ist()
    {
        return new DateTimeImmutable('now', new DateTimeZone(DEHUB_NL2_TZ));
    }

    /** MySQL datetime string in IST for storage comparisons. */
    public static function mysql_ist(DateTimeImmutable $when = null)
    {
        $when = $when ?: self::now_ist();
        return $when->setTimezone(new DateTimeZone(DEHUB_NL2_TZ))->format('Y-m-d H:i:s');
    }

    public static function is_quiet_hours(DateTimeImmutable $when = null)
    {
        $when = ($when ?: self::now_ist())->setTimezone(new DateTimeZone(DEHUB_NL2_TZ));
        $hour = (int) $when->format('G');
        $start = (int) self::get('quiet_start');
        $end = (int) self::get('quiet_end');
        if ($start === $end) {
            return false;
        }
        if ($start > $end) { // wraps midnight, e.g. 22 -> 07
            return $hour >= $start || $hour < $end;
        }
        return $hour >= $start && $hour < $end;
    }

    /** Next moment outside quiet hours (IST), or $when itself if already outside. */
    public static function next_allowed_time(DateTimeImmutable $when = null)
    {
        $tz = new DateTimeZone(DEHUB_NL2_TZ);
        $when = ($when ?: self::now_ist())->setTimezone($tz);
        if (!self::is_quiet_hours($when)) {
            return $when;
        }
        $end = (int) self::get('quiet_end');
        $candidate = $when->setTime($end, 0, 0);
        if ($candidate <= $when) {
            $candidate = $candidate->modify('+1 day');
        }
        return $candidate;
    }
}
