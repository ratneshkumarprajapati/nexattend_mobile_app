import * as Crypto from 'expo-crypto';

const randomHex = (bytes: number): string => {
  const values = Crypto.getRandomBytes(bytes);
  return Array.from(values, byte => byte.toString(16).padStart(2, '0')).join('');
};

export const createNonce = (): string => randomHex(16);
