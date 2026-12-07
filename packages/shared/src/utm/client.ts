import {
  ATTRIBUTION_PARAMS,
  DEFAULT_COOKIE_LIFETIME_DAYS,
  DEFAULT_UTM_COOKIE,
  MAX_COOKIE_LENGTH,
  MAX_URL_LENGTH,
  MAX_VALUE_LENGTH,
  UTM_CONTRACT_VERSION,
  isValidCookieName,
} from './contract.js'

export type UtmTrackerOptions = {
  /** Whole days, 1-365. Defaults to 60. */
  cookieLifetimeDays?: number
  /** Name of the attribution cookie. Defaults to "utm_first_touch". */
  cookie?: string
}

const SECONDS_IN_DAY = 24 * 60 * 60

/**
 * Returns the browser script that writes the attribution cookie.
 * Framework-agnostic: put the result into an inline <script>.
 *
 * - the cookie holds the first campaign visit: it is written once and never overwritten,
 * - nothing is written for visits without campaign parameters,
 * - landing_page and referrer are stored without query strings (they may
 *   contain personal data) and dropped first if the cookie gets too large.
 */
export function getUtmTrackerScript(options: UtmTrackerOptions = {}): string {
  const requestedDays = options.cookieLifetimeDays
  const days =
    typeof requestedDays === 'number' &&
    Number.isInteger(requestedDays) &&
    requestedDays >= 1 &&
    requestedDays <= 365
      ? requestedDays
      : DEFAULT_COOKIE_LIFETIME_DAYS

  const config = {
    version: UTM_CONTRACT_VERSION,
    params: ATTRIBUTION_PARAMS,
    maxAge: days * SECONDS_IN_DAY,
    maxValueLength: MAX_VALUE_LENGTH,
    maxUrlLength: MAX_URL_LENGTH,
    maxCookieLength: MAX_COOKIE_LENGTH,
    cookie: isValidCookieName(options.cookie) ? options.cookie : DEFAULT_UTM_COOKIE,
  }

  // Every value is a number or a validated name; "<" is escaped anyway so the
  // result can never close an inline <script>.
  const json = JSON.stringify(config).replace(/</g, '\\u003c')

  return `(function (cfg) {
  try {
    var hasCookie = document.cookie.split(';').some(function (item) {
      return item.trim().indexOf(cfg.cookie + '=') === 0;
    });

    if (hasCookie) return;

    var params = new URLSearchParams(window.location.search);
    var touch = { v: cfg.version };
    var found = false;

    cfg.params.forEach(function (key) {
      var value = params.get(key);

      if (value) {
        touch[key] = value.slice(0, cfg.maxValueLength);
        found = true;
      }
    });

    if (!found) return;

    touch.landing_page = (window.location.origin + window.location.pathname).slice(0, cfg.maxUrlLength);

    if (document.referrer) {
      try {
        var ref = new URL(document.referrer);
        touch.referrer = (ref.origin + ref.pathname).slice(0, cfg.maxUrlLength);
      } catch (e) {}
    }

    touch.captured_at = new Date().toISOString();

    var encoded = encodeURIComponent(JSON.stringify(touch));

    if (encoded.length > cfg.maxCookieLength) {
      delete touch.referrer;
      delete touch.landing_page;
      encoded = encodeURIComponent(JSON.stringify(touch));
    }

    if (encoded.length > cfg.maxCookieLength) return;

    var attributes = '; path=/; max-age=' + cfg.maxAge + '; SameSite=Lax';

    if (window.location.protocol === 'https:') attributes += '; Secure';

    document.cookie = cfg.cookie + '=' + encoded + attributes;
  } catch (e) {}
})(${json});`
}
