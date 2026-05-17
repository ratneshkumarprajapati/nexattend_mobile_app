import EncryptedStorage from 'react-native-encrypted-storage';
import * as Keychain from 'react-native-keychain';
import {createNonce} from '@/utils/nonce';
import {AuthSession, AuthTokens} from '@/types/api';

const AUTH_SESSION_KEY = 'nexattend.auth.session';
const DEVICE_SECRET_KEY = 'nexattend.device.secret';

export const secureStorage = {
  async getAuthSession(): Promise<AuthSession | null> {
    const raw = await EncryptedStorage.getItem(AUTH_SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  },

  async setAuthSession(session: AuthSession): Promise<void> {
    await EncryptedStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  },

  async updateTokens(tokens: AuthTokens): Promise<AuthSession | null> {
    const session = await this.getAuthSession();
    if (!session) {
      return null;
    }

    const updated = {...session, tokens};
    await this.setAuthSession(updated);
    return updated;
  },

  async clearAuthSession(): Promise<void> {
    await EncryptedStorage.removeItem(AUTH_SESSION_KEY);
  },

  async getOrCreateDeviceSecret(): Promise<string> {
    const existing = await Keychain.getGenericPassword({service: DEVICE_SECRET_KEY});
    if (existing) {
      return existing.password;
    }

    const secret = `${Date.now()}:${createNonce()}:${createNonce()}`;
    await Keychain.setGenericPassword('nexattend-device', secret, {
      service: DEVICE_SECRET_KEY,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
    return secret;
  },
};
