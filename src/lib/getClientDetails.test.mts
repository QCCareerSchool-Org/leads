import browserDetect from 'browser-detect';

import type { ClientSource } from './getClientDetails.mjs';
import { getClientDetails } from './getClientDetails.mjs';

const iPhoneSafari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const windowsChrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const tooLong = 'a'.repeat(1_025);

const request: ClientSource = { ipAddress: '203.0.113.9', userAgent: windowsChrome };

describe('getClientDetails', () => {
  describe('ipAddress', () => {
    it('should use the first source\'s IP address', () => {
      expect(getClientDetails({ ipAddress: '198.51.100.7' }, request).ipAddress).toBe('198.51.100.7');
    });

    it('should accept an IPv6 address', () => {
      expect(getClientDetails({ ipAddress: '2001:db8::1' }, request).ipAddress).toBe('2001:db8::1');
    });

    it.each([ undefined, null, '' ])('should fall back to the next source when the first has %p', ipAddress => {
      expect(getClientDetails({ ipAddress }, request).ipAddress).toBe('203.0.113.9');
    });

    it('should fall back to the next source when the first is invalid', () => {
      expect(getClientDetails({ ipAddress: 'not an ip' }, request).ipAddress).toBe('203.0.113.9');
    });

    it('should be null when no source has a valid IP address', () => {
      expect(getClientDetails({ ipAddress: 'nope' }, { ipAddress: 'also nope' }).ipAddress).toBeNull();
      expect(getClientDetails().ipAddress).toBeNull();
    });
  });

  describe('userAgent', () => {
    it('should use the first source\'s user agent', () => {
      expect(getClientDetails({ userAgent: iPhoneSafari }, request).userAgent).toBe(iPhoneSafari);
    });

    it('should fall back to the next source when the first has none', () => {
      expect(getClientDetails({}, request).userAgent).toBe(windowsChrome);
    });

    it('should fall back to the next source when the first is too long', () => {
      expect(getClientDetails({ userAgent: tooLong }, request).userAgent).toBe(windowsChrome);
    });

    it('should be null instead of truncated when every user agent is too long', () => {
      expect(getClientDetails({ userAgent: tooLong }, { userAgent: tooLong }).userAgent).toBeNull();
    });

    it('should be null when no source has a user agent', () => {
      expect(getClientDetails({}, {}).userAgent).toBeNull();
    });
  });

  describe('browser', () => {
    it('should be detected from the first source\'s user agent', () => {
      const { browser } = getClientDetails({ userAgent: iPhoneSafari }, request);
      expect(browser).toEqual(browserDetect(iPhoneSafari));
      expect(browser?.mobile).toBe(true);
    });

    it('should be detected from the next source when the first has no user agent', () => {
      expect(getClientDetails({}, request).browser).toEqual(browserDetect(windowsChrome));
    });

    it('should still be detected from a user agent that is too long to store', () => {
      const longIPhone = `${iPhoneSafari} ${'x'.repeat(1_024)}`;
      const details = getClientDetails({ userAgent: longIPhone }, request);
      expect(details.userAgent).toBe(windowsChrome);
      expect(details.browser?.mobile).toBe(true);
    });

    it('should be null when no source has a user agent', () => {
      expect(getClientDetails({}, {}).browser).toBeNull();
    });
  });
});
