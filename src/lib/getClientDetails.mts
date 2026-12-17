import type { BrowserDetectResult } from 'browser-detect';
import browserDetect from 'browser-detect';

import { parseIpAddress } from './ipAddress.mjs';
import { leadColumnLengths } from './leadColumnLengths.mjs';
import { nullIfTooLong } from './nullIfTooLong.mjs';

/** somewhere we can learn the visitor's details from, such as the posted form or the request itself */
export interface ClientSource {
  ipAddress?: string | null;
  userAgent?: string | null;
}

interface ClientDetails {
  ipAddress: string | null;
  userAgent: string | null;
  browser: BrowserDetectResult | null;
}

/**
 * Works out the visitor's IP address, user agent and browser
 *
 * Each value comes from the first source that has a usable one, so list the most trustworthy source first
 * @param sources where to look, in order of preference
 * @returns the details to store
 */
export const getClientDetails = (...sources: ClientSource[]): ClientDetails => {
  const ipAddress = sources.map(s => s.ipAddress).find(isIpAddress) ?? null;

  // the user agent we store has to fit in its column, but any user agent is good enough to detect the browser from
  const userAgents = sources.map(s => s.userAgent).filter(isNonEmptyString);
  const userAgent = userAgents.map(u => nullIfTooLong(u, leadColumnLengths.userAgent)).find(isNonEmptyString) ?? null;
  const browserUserAgent = userAgents[0];
  const browser = browserUserAgent ? browserDetect(browserUserAgent) : null;

  return { ipAddress, userAgent, browser };
};

const isIpAddress = (value: string | null | undefined): value is string => {
  return typeof value === 'string' && parseIpAddress(value) !== null;
};

const isNonEmptyString = (value: string | null | undefined): value is string => {
  return typeof value === 'string' && value.length > 0;
};
