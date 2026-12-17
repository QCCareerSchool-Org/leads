import type { SchoolName } from './school.mjs';

export interface PostLeadRequest {
  school: SchoolName;
  successLocation: string;
  emailAddress: string;
  firstName?: string;
  lastName?: string;
  telephoneNumber?: string;
  emailOptIn?: boolean;
  smsOptIn?: boolean;
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  msclkid?: string;
  sessionAttributes?: string;
  userAgent?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  courseCodes?: string[];
  requiredAutomations?: bigint[];
  optionalAutomations?: bigint[];
  nonce?: string;
  'g-recaptcha-response': string;
  referrer?: string;
  forward: number;
  ip?: string;
}
