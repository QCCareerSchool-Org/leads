import type { BrowserDetectResult } from 'browser-detect';
import browserDetect from 'browser-detect';

import type { ClientHints } from './clientHints.mjs';
import { parseClientHints } from './clientHints.mjs';
import { parseIpAddress } from './ipAddress.mjs';
import { leadColumnLengths } from './leadColumnLengths.mjs';
import { nullIfTooLong } from './nullIfTooLong.mjs';

/** what the request tells us about the visitor */
export interface ClientRequest {
  ipAddress?: string | null;
  userAgent?: string | null;
  clientHints?: ClientHints;
}

interface ClientDetails {
  ipAddress: string | null;
  userAgent: string | null;
  browser: BrowserDetectResult | null;
}

/**
 * Works out the visitor's IP address, user agent and browser from the request
 *
 * The browser, OS and mobile flag come from the client hints when a Chromium browser sends them,
 * because they are more accurate than Chromium's deliberately vague user agent, and from the user agent otherwise.
 * @param req what the request tells us
 * @returns the details to store
 */
export const getClientDetails = (req: ClientRequest): ClientDetails => {
  const ipAddress = req.ipAddress && parseIpAddress(req.ipAddress) !== null ? req.ipAddress : null;

  // the user agent we store has to fit in its column, but any user agent is good enough to detect the browser from
  const userAgent = nullIfTooLong(req.userAgent, leadColumnLengths.userAgent);
  const detected = req.userAgent ? browserDetect(req.userAgent) : null;
  const hinted = req.clientHints ? parseClientHints(req.clientHints) : {};

  // each part falls back to the user agent on its own; the browser's name and version stay together so they always describe the same browser
  const browser: BrowserDetectResult | null = detected || Object.keys(hinted).length > 0
    ? {
      ...(hinted.browser ?? { name: detected?.name, version: detected?.version, versionNumber: detected?.versionNumber }),
      mobile: hinted.mobile ?? detected?.mobile,
      os: hinted.os ?? detected?.os,
    }
    : null;

  return { ipAddress, userAgent, browser };
};
