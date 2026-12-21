import { createHash, randomInt } from 'node:crypto';

export const hashCode = (code: string) => createHash('sha256').update(code).digest('hex');

export function randomCode() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  return Array.from({ length: 10 }, () => alphabet[randomInt(alphabet.length)]).join('');
}
