import type { RequestHandler } from 'express';
import { z } from 'zod';

import type { SchoolName } from '#src/domain/school.mjs';
import { schools } from '#src/domain/school.mjs';
import { createContact } from '#src/lib/activecampaign.mjs';
import { formatTelephoneNumber } from '#src/lib/formatTelephoneNumber.mjs';
import { storeLead } from '#src/lib/storeLead.mjs';

export const handleCourseComparePost: RequestHandler = async (req, res) => {
  const bodyResult = await bodySchema.safeParseAsync(req.body);

  if (!bodyResult.success) {
    res.status(400).send(bodyResult.error.message);
    return;
  }

  const body = bodyResult.data;

  const firstName = body.firstName.startsWith('-') ? undefined : body.firstName;
  const lastName = body.firstName.startsWith('-') ? undefined : body.lastName;

  const telephoneNumber = body.telephone ? formatTelephoneNumber(body.telephone.countryCode, body.telephone.number) : null;

  const result = await storeLead({
    ...body,
    ipAddress: null,
    firstName: firstName ?? null,
    lastName: lastName ?? null,
    school: body.school,
    city: null,
    provinceCode: null,
    countryCode: 'CA',
    telephoneNumber,
    emailOptIn: true,
    smsOptIn: true,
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
    fbFields: null,
    userId: res.locals.user?.id,
  });
  if (!result.success) {
    console.error(result.error.message);
    res.sendStatus(500);
    return;
  }

  const automationIds = getAutomationIds(body.school, body.courseCode);

  if (automationIds) {
    await createContact(body.emailAddress, true, false, body.school, firstName, lastName, 'CA', null, null, telephoneNumber ?? undefined, automationIds, undefined, 'Course Compare');
  }

  res.status(201).send({ id: result.value });
};

interface Body {
  school: SchoolName;
  courseCode: string;
  emailAddress: string;
  firstName: string;
  lastName?: string;
  telephone?: { countryCode: number; number: string };
}

const bodySchema: z.ZodType<Body> = z.object({
  school: z.enum(schools),
  courseCode: z.string().trim().length(2),
  emailAddress: z.email().trim().min(1).max(255),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100).optional(),
  telephone: z.object({
    countryCode: z.int().min(1).max(999),
    number: z.string().trim().min(1).max(32),
  }).optional(),
});

const getAutomationIds = (schoolName: SchoolName, courseCode: string): bigint[] | undefined => {
  switch (schoolName) {
    case 'QC Design School':
      switch (courseCode) {
        case 'ED': return [ 32n, 25n ];
        case 'PO': return [ 53n, 52n ];
        case 'LD': return [ 54n, 50n ];
        case 'ST': return [ 51n, 37n ];
        case 'FD': return [ 42n, 27n ];
        default: return [ 85n, 86n ];
      }
    case 'QC Event School':
      return [ 41n, 40n ];
    case 'QC Makeup Academy':
      return [ 43n, 44n ];
    case 'QC Pet Studies':
      switch (courseCode) {
        case 'DT': return [ 56n, 36n ];
        default: return [ 84n, 83n ];
      }
  }
};
