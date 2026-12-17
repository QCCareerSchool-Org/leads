/**
 * Returns the value if it fits in a column, otherwise null
 *
 * Use this instead of truncating for values that are useless when cut short, like click ids
 * @param value the value
 * @param maxLength the column's maximum length
 * @returns the value, or null if it is missing or too long
 */
export const nullIfTooLong = (value: string | null | undefined, maxLength: number): string | null => {
  if (typeof value !== 'string' || value.length === 0) {
    return null;
  }
  return value.length <= maxLength ? value : null;
};
