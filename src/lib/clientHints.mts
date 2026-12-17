/**
 * The raw values of the user-agent client hint headers that Chromium browsers send on every secure request
 * @see https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Client_hints#user_agent_client_hints
 */
export interface ClientHints {
  /** Sec-CH-UA, e.g. `"Chromium";v="131", "Google Chrome";v="131", "Not_A Brand";v="24"` */
  ua?: string;
  /** Sec-CH-UA-Mobile, `?0` or `?1` */
  mobile?: string;
  /** Sec-CH-UA-Platform, e.g. `"Windows"` */
  platform?: string;
}

/** what we could learn from the client hints; each property is missing when its header is missing or unusable */
export interface ClientHintsResult {
  browser?: { name: string; version: string; versionNumber: number };
  mobile?: boolean;
  os?: string;
}

/**
 * Brand names mapped to the names browser-detect uses, so values from either source can be compared.
 * Listed from most to least specific, because a browser lists every brand it is built on (e.g. Edge also lists Chromium).
 */
const brandNames: [ brand: string, name: string ][] = [
  [ 'Microsoft Edge', 'edge' ],
  [ 'Opera', 'opera' ],
  [ 'Opera GX', 'opera' ],
  [ 'YaBrowser', 'yandexbrowser' ],
  [ 'Yandex', 'yandexbrowser' ],
  [ 'Google Chrome', 'chrome' ],
];

/** Platform names mapped to the OS names browser-detect uses. Versions aren't included because Chromium doesn't send them by default. */
const platformNames: Record<string, string> = {
  'Windows': 'Windows',
  'macOS': 'OS X',
  'Android': 'Android',
  'Chrome OS': 'Chrome OS',
  'Chromium OS': 'Chrome OS',
  'Linux': 'Linux',
  'iOS': 'iOS',
};

/**
 * Determines the browser, OS and whether the device is mobile from client hint headers
 * @param hints the raw header values
 * @returns whatever could be determined
 */
export const parseClientHints = (hints: ClientHints): ClientHintsResult => {
  const result: ClientHintsResult = {};

  const browser = hints.ua ? parseBrands(hints.ua) : undefined;
  if (browser) {
    result.browser = browser;
  }

  if (hints.mobile === '?1') {
    result.mobile = true;
  } else if (hints.mobile === '?0') {
    result.mobile = false;
  }

  const platform = hints.platform ? unquote(hints.platform) : undefined;
  if (platform && platform !== 'Unknown') {
    result.os = platformNames[platform] ?? platform;
  }

  return result;
};

/**
 * Picks the most specific real brand from a Sec-CH-UA header
 * @param header the header value
 * @returns the browser name and major version, or undefined if there isn't a usable brand
 */
const parseBrands = (header: string): ClientHintsResult['browser'] => {
  const brands = [ ...header.matchAll(/"((?:[^"\\]|\\.)*)"\s*;\s*v\s*=\s*"(\d+)[^"]*"/gu) ]
    .map(([ , brand = '', version = '' ]) => ({ brand, version }))
    .filter(b => !isGrease(b.brand));

  if (brands.length === 0) {
    return undefined;
  }

  // a known brand first, then any brand other than the Chromium engine itself, then Chromium
  const known = brandNames.map(([ brand, name ]) => ({ name, match: brands.find(b => b.brand === brand) })).find(k => k.match);
  const other = brands.find(b => b.brand !== 'Chromium');
  const chosen = known?.match
    ? { name: known.name, version: known.match.version }
    : other
      ? { name: other.brand.toLowerCase(), version: other.version }
      : { name: 'chrome', version: brands[0]?.version ?? '' };

  const versionNumber = parseInt(chosen.version, 10);
  if (isNaN(versionNumber)) {
    return undefined;
  }

  return { name: chosen.name, version: chosen.version, versionNumber };
};

/** Chromium adds a made-up brand like "Not_A Brand" or "Not)A;Brand" so that servers don't rely on the list's order or contents */
const isGrease = (brand: string): boolean => /^not a brand$/iu.test(brand.replace(/[^a-z]+/giu, ' ').trim());

const unquote = (value: string): string => value.trim().replace(/^"(.*)"$/u, '$1');
