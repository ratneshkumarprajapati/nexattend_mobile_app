import * as Crypto from 'expo-crypto';
import {secureStorage} from '@/services/auth/secureStorage';

const hash = (value: string): Promise<string> =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);

export const deviceProofService = {
  hash,

  async createProofSeed(deviceId: string): Promise<string> {
    const secret = await secureStorage.getOrCreateDeviceSecret();
    return this.hash(`${deviceId}:${secret}`);
  },

  async createPresenceProof(input: {
    proofSeedHash: string;
    nonce: string;
    timestamp: string;
    deviceId: string;
  }): Promise<string> {
    return this.hash(
      [
        input.proofSeedHash,
        input.nonce,
        input.timestamp,
        input.deviceId,
      ].join(':'),
    );
  },
};
