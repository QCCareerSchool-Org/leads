import type { Result } from 'generic-result-type';

import type { JsonValue } from '#src/domain/json.mjs';
import type { LeadPayload } from '#src/lib/storeLead.mjs';
import { storeLead } from '#src/lib/storeLead.mjs';
import type { Page } from './pageMap.mjs';

export const store = async (page: Page, emailAddress: string, fields: JsonValue, emailOptIn: boolean, smsOptIn: boolean, firstName?: string, telephoneNumber?: string): Promise<Result<string>> => {
  const leadPayload: LeadPayload = {
    ipAddress: null, // Meta doesn't share the IP address of someone who submits a lead form
    school: page.schoolName,
    emailAddress,
    firstName: firstName ?? null,
    lastName: null,
    telephoneNumber: telephoneNumber ?? null,
    emailOptIn,
    smsOptIn,
    countryCode: null,
    provinceCode: null,
    city: null,
    referrer: null,
    gclid: null,
    gbraid: null,
    wbraid: null,
    msclkid: null,
    sessionAttributes: null,
    userAgent: null,
    browserName: null,
    browserVersion: null,
    os: null,
    mobile: null,
    fbFields: fields,
  };

  return storeLead(leadPayload);
};
