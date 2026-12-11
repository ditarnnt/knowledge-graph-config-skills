/**
 * Implements: TC-26
 * Small helpers shared by repositories. Keep them engine-neutral where possible.
 */

/** Escapes LIKE wildcards so user input is matched literally. Use together with `ESCAPE '\'`. */
export function likePattern(text: string): string {
  return `%${text.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Builds `:prefix0, :prefix1, ...` placeholders + params for an IN (...) list. */
export function inList<T extends string | number>(prefix: string, values: readonly T[]): { sql: string; params: Record<string, T> } {
  const params: Record<string, T> = {};
  const names = values.map((value, i) => {
    params[`${prefix}${i}`] = value;
    return `:${prefix}${i}`;
  });
  return { sql: names.join(', '), params };
}

export const toDbBoolean = (value: boolean): number => (value ? 1 : 0);

/** Converts a boolean-like DB flag to a boolean. */
export const toBool = (value: unknown): boolean => value === 1 || value === true;
