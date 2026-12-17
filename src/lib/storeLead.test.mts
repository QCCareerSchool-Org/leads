import { pool } from '#src/pool.mjs';
import type { LeadPayload } from './storeLead.mjs';
import { storeLead } from './storeLead.mjs';

jest.mock('#src/pool.mjs', () => ({
  pool: { getConnection: jest.fn() },
}));

const connection = {
  query: jest.fn(),
  beginTransaction: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(),
  release: jest.fn(),
};

const createPayload = (overrides: Partial<LeadPayload> = {}): LeadPayload => ({
  ipAddress: null,
  school: 'QC Pet Studies',
  emailAddress: 'test@example.com',
  firstName: null,
  lastName: null,
  telephoneNumber: null,
  emailOptIn: null,
  smsOptIn: null,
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
  fbFields: null,
  ...overrides,
});

/** gets the value bound to a column in the INSERT INTO leads.leads query */
const insertedValue = (column: string): unknown => {
  const calls = connection.query.mock.calls as unknown[][];
  const call = calls.find(c => typeof c[0] === 'string' && c[0].includes('INSERT INTO leads.leads\n')) as [ string, unknown[] ] | undefined;
  if (!call) {
    throw Error('insert not found');
  }
  const columns = [ ...call[0].matchAll(/^\s*(\w+) = \?/gmu) ].map(m => m[1]);
  const index = columns.indexOf(column);
  if (index === -1) {
    throw Error(`column ${column} not in insert`);
  }
  return call[1][index];
};

describe('storeLead', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => { /* empty */ });
    (pool.getConnection as jest.Mock).mockResolvedValue(connection);
    connection.query.mockResolvedValue([ [] ]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should store the user agent, gbraid, wbraid and session attributes', async () => {
    const result = await storeLead(createPayload({
      userAgent: 'Mozilla/5.0',
      gbraid: 'gbraid-value',
      wbraid: 'wbraid-value',
      sessionAttributes: 'eyJhIjoiYiJ9',
    }));

    expect(result.success).toBe(true);
    expect(insertedValue('userAgent')).toBe('Mozilla/5.0');
    expect(insertedValue('gbraid')).toBe('gbraid-value');
    expect(insertedValue('wbraid')).toBe('wbraid-value');
    expect(insertedValue('sessionAttributes')).toBe('eyJhIjoiYiJ9');
  });

  it('should store null when the values are missing', async () => {
    await storeLead(createPayload());

    expect(insertedValue('userAgent')).toBeNull();
    expect(insertedValue('gbraid')).toBeNull();
    expect(insertedValue('wbraid')).toBeNull();
    expect(insertedValue('sessionAttributes')).toBeNull();
  });

  it.each([
    [ 'userAgent', 1_024 ],
    [ 'gclid', 255 ],
    [ 'msclkid', 1_024 ],
    [ 'gbraid', 255 ],
    [ 'wbraid', 255 ],
    [ 'sessionAttributes', 65_535 ],
  ] as const)('should store %s when it is exactly %d characters', async (column, maxLength) => {
    const value = 'a'.repeat(maxLength);
    await storeLead(createPayload({ [column]: value }));

    expect(insertedValue(column)).toBe(value);
  });

  it.each([
    [ 'userAgent', 1_024 ],
    [ 'gclid', 255 ],
    [ 'msclkid', 1_024 ],
    [ 'gbraid', 255 ],
    [ 'wbraid', 255 ],
    [ 'sessionAttributes', 65_535 ],
  ] as const)('should store null instead of truncating %s when it is longer than %d characters', async (column, maxLength) => {
    const result = await storeLead(createPayload({ [column]: 'a'.repeat(maxLength + 1) }));

    expect(result.success).toBe(true);
    expect(insertedValue(column)).toBeNull();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(column));
  });
});
