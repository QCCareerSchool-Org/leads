import browserDetect from 'browser-detect';

import { getClientDetails } from './getClientDetails.mjs';

const iPhoneSafari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const windowsChrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const edgeOnAndroid = {
  ua: '"Microsoft Edge";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
  mobile: '?1',
  platform: '"Android"',
};

describe('getClientDetails', () => {
  describe('ipAddress', () => {
    it.each([ '203.0.113.9', '2001:db8::1' ])('should use %s', ipAddress => {
      expect(getClientDetails({ ipAddress }).ipAddress).toBe(ipAddress);
    });

    it.each([ undefined, null, '', 'not an ip' ])('should be null for %p', ipAddress => {
      expect(getClientDetails({ ipAddress }).ipAddress).toBeNull();
    });
  });

  describe('userAgent', () => {
    it('should use the user agent', () => {
      expect(getClientDetails({ userAgent: windowsChrome }).userAgent).toBe(windowsChrome);
    });

    it('should be null instead of truncated when the user agent is too long', () => {
      expect(getClientDetails({ userAgent: 'a'.repeat(1_025) }).userAgent).toBeNull();
    });

    it.each([ undefined, null, '' ])('should be null for %p', userAgent => {
      expect(getClientDetails({ userAgent }).userAgent).toBeNull();
    });
  });

  describe('browser', () => {
    it('should be detected from the user agent', () => {
      const { browser } = getClientDetails({ userAgent: iPhoneSafari });
      expect(browser).toEqual(browserDetect(iPhoneSafari));
      expect(browser?.mobile).toBe(true);
    });

    it('should still be detected from a user agent that is too long to store', () => {
      const longIPhone = `${iPhoneSafari} ${'x'.repeat(1_024)}`;
      const details = getClientDetails({ userAgent: longIPhone });
      expect(details.userAgent).toBeNull();
      expect(details.browser?.mobile).toBe(true);
    });

    it('should prefer the client hints over the user agent', () => {
      const { browser } = getClientDetails({ userAgent: windowsChrome, clientHints: edgeOnAndroid });
      expect(browser).toEqual({ name: 'edge', version: '131', versionNumber: 131, mobile: true, os: 'Android' });
    });

    it('should fall back to the user agent for each hint that is missing', () => {
      const { browser } = getClientDetails({ userAgent: windowsChrome, clientHints: { platform: '"Linux"' } });
      expect(browser).toEqual({ ...browserDetect(windowsChrome), os: 'Linux' });
    });

    it('should keep the browser name and version together', () => {
      const { browser } = getClientDetails({ userAgent: iPhoneSafari, clientHints: { mobile: '?0' } });
      expect(browser?.name).toBe('safari');
      expect(browser?.version).toBe(browserDetect(iPhoneSafari).version);
      expect(browser?.mobile).toBe(false);
    });

    it('should use the client hints when there is no user agent', () => {
      const { browser } = getClientDetails({ clientHints: edgeOnAndroid });
      expect(browser).toEqual({ name: 'edge', version: '131', versionNumber: 131, mobile: true, os: 'Android' });
    });

    it('should be null when there is no user agent and no usable client hints', () => {
      expect(getClientDetails({}).browser).toBeNull();
      expect(getClientDetails({ clientHints: {} }).browser).toBeNull();
    });
  });
});
