/** A phone number as typed, without the spaces, dashes and parentheses people put in it. */
export const normalizePhone = (raw: string): string => raw.replace(/[\s\-()]/g, '')
