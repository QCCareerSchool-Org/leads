import { parseClientHints } from './clientHints.mjs';

describe('parseClientHints', () => {
  it('should return nothing when there are no headers', () => {
    expect(parseClientHints({})).toEqual({});
  });

  describe('browser', () => {
    it.each([
      [ 'Chrome', '"Chromium";v="131", "Google Chrome";v="131", "Not_A Brand";v="24"', 'chrome', '131' ],
      [ 'Edge', '"Microsoft Edge";v="131", "Chromium";v="131", "Not_A Brand";v="24"', 'edge', '131' ],
      [ 'Opera', '"Opera";v="116", "Chromium";v="131", "Not_A Brand";v="24"', 'opera', '116' ],
      [ 'Opera GX', '"Opera GX";v="116", "Chromium";v="131", "Not_A Brand";v="24"', 'opera', '116' ],
      [ 'Yandex', '"Chromium";v="130", "YaBrowser";v="24", "Not?A_Brand";v="99"', 'yandexbrowser', '24' ],
      [ 'an unknown brand', '"Chromium";v="122", "Samsung Internet";v="26", "Not(A:Brand";v="24"', 'samsung internet', '26' ],
      [ 'only Chromium', '"Chromium";v="131", "Not_A Brand";v="24"', 'chrome', '131' ],
    ])('should identify %s', (_, ua, name, version) => {
      expect(parseClientHints({ ua }).browser).toEqual({ name, version, versionNumber: Number(version) });
    });

    it.each([
      '"Not_A Brand";v="8"',
      '"Not)A;Brand";v="99"',
      '"Not A(Brand";v="99"',
      '"Not=A?Brand";v="8"',
    ])('should ignore the made-up brand %s', ua => {
      expect(parseClientHints({ ua }).browser).toBeUndefined();
    });

    it('should not depend on the order of the brands', () => {
      expect(parseClientHints({ ua: '"Not_A Brand";v="24", "Google Chrome";v="131", "Chromium";v="131"' }).browser?.name).toBe('chrome');
    });

    it('should use the major version from a full version', () => {
      expect(parseClientHints({ ua: '"Google Chrome";v="131.0.6778.86"' }).browser).toEqual({ name: 'chrome', version: '131', versionNumber: 131 });
    });

    it.each([ '', 'garbage', '"Google Chrome"', '"Google Chrome";v="abc"' ])('should return no browser for %p', ua => {
      expect(parseClientHints({ ua }).browser).toBeUndefined();
    });
  });

  describe('mobile', () => {
    it('should be true for ?1', () => {
      expect(parseClientHints({ mobile: '?1' }).mobile).toBe(true);
    });

    it('should be false for ?0', () => {
      expect(parseClientHints({ mobile: '?0' }).mobile).toBe(false);
    });

    it.each([ '', '1', 'true' ])('should be missing for %p', mobile => {
      expect(parseClientHints({ mobile }).mobile).toBeUndefined();
    });
  });

  describe('os', () => {
    it.each([
      [ '"Windows"', 'Windows' ],
      [ '"macOS"', 'OS X' ],
      [ '"Android"', 'Android' ],
      [ '"Chrome OS"', 'Chrome OS' ],
      [ '"Chromium OS"', 'Chrome OS' ],
      [ '"Linux"', 'Linux' ],
      [ '"iOS"', 'iOS' ],
      [ '"Fuchsia"', 'Fuchsia' ],
    ])('should map %s to %s', (platform, os) => {
      expect(parseClientHints({ platform }).os).toBe(os);
    });

    it.each([ '"Unknown"', '""', '' ])('should be missing for %p', platform => {
      expect(parseClientHints({ platform }).os).toBeUndefined();
    });
  });
});
