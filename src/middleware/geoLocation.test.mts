import { createNext, createReq, createRes } from '#test/express.mjs';
import { geoLocationMiddleware } from './geoLocation.mjs';

describe('geoLocation middleware', () => {
  it('should decode a percent-encoded city', () => {
    const req = createReq({ headers: { 'x-vercel-ip-country': 'US', 'x-vercel-ip-city': 'New%20York%20City' } });
    const res = createRes({ locals: { ipAddress: null } });
    const next = createNext();
    geoLocationMiddleware(req, res, next);

    expect(res.locals.geoLocation?.city).toBe('New York City');
    expect(next).toHaveBeenCalled();
  });

  it('should decode a city with non-ASCII characters', () => {
    const req = createReq({ headers: { 'x-vercel-ip-country': 'BR', 'x-vercel-ip-city': 'S%C3%A3o%20Paulo' } });
    const res = createRes({ locals: { ipAddress: null } });
    const next = createNext();
    geoLocationMiddleware(req, res, next);

    expect(res.locals.geoLocation?.city).toBe('São Paulo');
  });

  it('should keep the raw city if it is not valid percent-encoding', () => {
    const req = createReq({ headers: { 'x-vercel-ip-country': 'US', 'x-vercel-ip-city': '100%' } });
    const res = createRes({ locals: { ipAddress: null } });
    const next = createNext();
    geoLocationMiddleware(req, res, next);

    expect(res.locals.geoLocation?.city).toBe('100%');
  });

  it('should set city to null when the header is absent', () => {
    const req = createReq({ headers: { 'x-vercel-ip-country': 'US' } });
    const res = createRes({ locals: { ipAddress: null } });
    const next = createNext();
    geoLocationMiddleware(req, res, next);

    expect(res.locals.geoLocation?.city).toBeNull();
  });
});
