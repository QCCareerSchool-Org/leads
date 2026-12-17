import { nullIfTooLong } from './nullIfTooLong.mjs';

describe('nullIfTooLong', () => {
  it('should return the value when it is shorter than the maximum', () => {
    expect(nullIfTooLong('abc', 5)).toBe('abc');
  });

  it('should return the value when it is exactly the maximum', () => {
    expect(nullIfTooLong('abcde', 5)).toBe('abcde');
  });

  it('should return null when the value is too long', () => {
    expect(nullIfTooLong('abcdef', 5)).toBeNull();
  });

  it.each([ undefined, null, '' ])('should return null for %p', value => {
    expect(nullIfTooLong(value, 5)).toBeNull();
  });
});
