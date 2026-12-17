/**
 * The sizes of the leads.leads columns whose values are nulled rather than truncated when they are too long
 *
 * sessionAttributes is a TEXT column (65,535 bytes); its values are base64url, so one character is one byte
 */
export const leadColumnLengths = {
  userAgent: 1_024,
  gclid: 255,
  gbraid: 255,
  wbraid: 255,
  msclkid: 1_024,
  sessionAttributes: 65_535,
} as const;

export type LeadColumnWithLength = keyof typeof leadColumnLengths;
