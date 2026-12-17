import escapeHtml from 'escape-html';
import type { Request, Response } from 'express';
import fs from 'fs';
import type { Result } from 'generic-result-type';
import { failure, success } from 'generic-result-type';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { zfd } from 'zod-form-data';

import { createContact } from '#src/lib/activecampaign.mjs';
import { firstHeaderValue } from '#src/lib/firstHeaderValue.mjs';
import { getClientDetails } from '#src/lib/getClientDetails.mjs';
import { storeLead } from '#src/lib/storeLead.mjs';
import type { PostLeadRequest } from '../domain/postLeadRequest.mjs';
import { isSchoolName } from '../domain/school.mjs';
import { schools } from '../domain/school.mjs';
import { getLeadByNonce } from '../interactors/leads.mjs';
import { getContactURL } from '../lib/contactUrl.mjs';
import { createPayload } from '../lib/createPayload.mjs';
import { delay } from '../lib/delay.mjs';
import { getName } from '../lib/getName.mjs';
import { isBot } from '../lib/isBot.mjs';
import { validateCaptcha } from '../lib/reCaptcha.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const browserErrorHtml = fs.readFileSync(path.join(__dirname, '../../html/browserError.html'), 'utf-8');
const invalidEmailAddressHtml = fs.readFileSync(path.join(__dirname, '../../html/invalidEmailAddress.html'), 'utf-8');

export const handleLeadsPostForm = async (req: Request, res: Response): Promise<void> => {
  const countryCode = res.locals.geoLocation?.countryCode ?? 'US';
  const provinceCode = res.locals.geoLocation?.provinceCode;
  const city = res.locals.geoLocation?.city;

  const validationResult = await validate(req.body);

  // not a valid request
  if (!validationResult.success) {
    const isBody = (obj: unknown): obj is { school: string; emailAddress: string } => {
      return typeof obj === 'object' && obj !== null
        && 'school' in obj && typeof obj.school === 'string'
        && 'emailAddress' in obj && typeof obj.emailAddress === 'string';
    };

    const [ school, emailAddress ] = isBody(req.body) && isSchoolName(req.body.school)
      ? [ req.body.school, req.body.emailAddress ]
      : [ undefined, undefined ];

    try {
      const errors = JSON.parse(validationResult.error.message) as { path: string[] }[];
      if (errors.some(e => e.path.includes('emailAddress'))) {
        res.status(400).send(invalidEmailAddressHtml.replace(/\$\{contactUrl\}/gu, getContactURL(school)).replace(/\$\{emailAddress\}/gu, escapeHtml(emailAddress)));
        return;
      }
      if (errors.some(e => e.path.includes('g-recaptcha-response'))) {
        res.status(400).send(browserErrorHtml.replace(/\$\{contactUrl\}/gu, getContactURL(school)));
        return;
      }
    } catch { /* empty */ }

    res.status(400).send(validationResult.error.message);
    return;
  }

  const request = validationResult.value;

  let successUrl: URL;
  try {
    successUrl = new URL(request.successLocation);
  } catch (err) {
    console.log('Invalid URL', err, createPayload(req, res));
    res.status(400).send(err);
    return;
  }

  const botStatus = isBot(req.body as Record<string, string | undefined>, countryCode);
  if (botStatus.result) {
    await delay(8000);
    console.log(botStatus.message, createPayload(req, res));
    res.redirect(303, successUrl.href);
    return;
  }

  // captcha check
  if (process.env.NODE_ENV === 'production') {
    const captchaResult = await validateCaptcha(request['g-recaptcha-response'], res.locals.ipAddress);
    if (captchaResult.success) {
      if (!captchaResult.value.success) {
        console.log('Captcha validation failed', captchaResult.value, createPayload(req, res));
        if (captchaResult.value['error-codes']?.includes('browser-error')) {
          res.status(400).send(browserErrorHtml.replace(/\$\{contactUrl\}/gu, getContactURL(request.school)));
          return;
        }
        res.status(400).send('captcha validation failed');
        return;
      }
    } else {
      console.log('Unable to process captcha', captchaResult.error, createPayload(req, res));
    }
  }

  const [ firstName, lastName ] = getName(request.firstName, request.lastName);

  const additionalParameters: Record<string, string> = {};

  if (request.forward) {
    additionalParameters.emailAddress = request.emailAddress;

    additionalParameters.emailOptIn = request.emailOptIn ? '1' : '0';

    if (firstName) {
      additionalParameters.firstName = firstName;
    }

    if (lastName) {
      additionalParameters.lastName = lastName;
    }

    if (countryCode) {
      additionalParameters.countryCode = countryCode;
    }

    if (provinceCode) {
      additionalParameters.provinceCode = provinceCode;
    }
  }

  // don't do any processing if we've already recorded a lead with this nonce
  if (request.nonce) {
    const leadResult = await getLeadByNonce(request.nonce);
    if (leadResult.success && leadResult.value !== false) {
      successUrl.searchParams.set('leadId', leadResult.value);
      res.redirect(303, successUrl.href);
      return;
    }
  }

  const marketing = request.utmSource || request.utmMedium || request.utmCampaign || request.utmContent || request.utmTerm
    ? {
      source: request.utmSource || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
      medium: request.utmMedium || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
      campaign: request.utmCampaign || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
      content: request.utmContent || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
      term: request.utmTerm || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    }
    : undefined;

  const telephoneNumber = typeof request.telephoneNumber !== 'undefined' && /^\d{10}$/u.test(request.telephoneNumber)
    ? '+1' + request.telephoneNumber
    : request.telephoneNumber;

  const client = getClientDetails({
    ipAddress: res.locals.ipAddress,
    userAgent: req.headers['user-agent'],
    clientHints: {
      ua: firstHeaderValue(req.headers['sec-ch-ua']),
      mobile: firstHeaderValue(req.headers['sec-ch-ua-mobile']),
      platform: firstHeaderValue(req.headers['sec-ch-ua-platform']),
    },
  });

  const newLeadResult = await storeLead({
    ipAddress: client.ipAddress,
    school: request.school,
    emailAddress: request.emailAddress,
    firstName: firstName || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    lastName: lastName || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    telephoneNumber: telephoneNumber || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    emailOptIn: request.emailOptIn ?? null,
    smsOptIn: request.smsOptIn ?? null,
    countryCode: countryCode || null,
    provinceCode: provinceCode || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    city: city || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    referrer: request.referrer || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    gclid: request.gclid || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    gbraid: request.gbraid || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    wbraid: request.wbraid || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    msclkid: request.msclkid || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    sessionAttributes: request.sessionAttributes || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    userAgent: client.userAgent,
    marketing,
    courses: request.courseCodes,
    browserName: client.browser?.name || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    browserVersion: client.browser?.version || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    os: client.browser?.os || null, // eslint-disable-line @typescript-eslint/prefer-nullish-coalescing
    mobile: client.browser?.mobile ?? null,
    nonce: request.nonce,
    fbFields: null,
  });

  const metaRegex = /meta|facebook|instagram/iu;
  const source = (request.referrer && metaRegex.test(request.referrer)) || (marketing?.source && metaRegex.test(marketing.source))
    ? 'Meta'
    : marketing?.source && /chatgpt|openai/iu.test(marketing.source)
      ? 'OpenAI'
      : undefined;

  await createContact(request.emailAddress, request.emailOptIn ?? false, request.smsOptIn ?? false, request.school, firstName, lastName, countryCode, provinceCode, city, telephoneNumber, request.requiredAutomations, request.optionalAutomations, source, request.courseCodes?.[0]);

  if (newLeadResult.success) {
    additionalParameters.leadId = newLeadResult.value;
    for (const key of Object.keys(additionalParameters)) {
      const param = additionalParameters[key];
      if (typeof param !== 'undefined') {
        successUrl.searchParams.set(key, param);
      }
    }
    res.redirect(303, successUrl.href);
  } else {
    console.error('Unable to store lead', newLeadResult.error, createPayload(req, res));
    switch (newLeadResult.error.constructor) {
      default:
        res.status(500).send(newLeadResult.error.message);
    }
  }
};

const schema = zfd.formData({
  'school': zfd.text(z.enum(schools)),
  'successLocation': zfd.text(z.string().regex(/^http(s?):\/\//ui)),
  'emailAddress': zfd.text(z.email()),
  'firstName': zfd.text(z.string().max(191).optional()),
  'lastName': zfd.text(z.string().max(191).optional()),
  'city': zfd.text(z.string().max(64).optional()),
  'hp_city': zfd.text(z.string().max(64).optional()),
  'telephoneNumber': zfd.text(z.string().optional()),
  'emailOptIn': zfd.checkbox().optional(),
  'smsOptIn': zfd.checkbox().optional(),
  'gclid': zfd.text(z.string().optional()),
  'gbraid': zfd.text(z.string().optional()),
  'wbraid': zfd.text(z.string().optional()),
  'msclkid': zfd.text(z.string().optional()),
  'sessionAttributes': zfd.text(z.string().optional()),
  'utmSource': zfd.text(z.string().optional()),
  'utmMedium': zfd.text(z.string().optional()),
  'utmCampaign': zfd.text(z.string().optional()),
  'utmContent': zfd.text(z.string().optional()),
  'utmTerm': zfd.text(z.string().optional()),
  'courseCodes': zfd.repeatableOfType(z.string()).optional(),
  'requiredAutomations': zfd.repeatableOfType(zfd.text(z.coerce.bigint())).optional(),
  'optionalAutomations': zfd.repeatableOfType(zfd.text(z.coerce.bigint())).optional(),
  'nonce': zfd.text(z.uuid().optional()),
  'g-recaptcha-response': zfd.text(),
  'referrer': zfd.text(z.string().optional()),
  'forward': zfd.numeric().default(1),
});

const validate = async (requestBody: Request['body']): Promise<Result<PostLeadRequest>> => {
  try {
    const body = await schema.parseAsync(await requestBody);
    return success(body);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'invalid request';
    return failure(Error(message));
  }
};
