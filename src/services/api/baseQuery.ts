import {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
  fetchBaseQuery,
} from '@reduxjs/toolkit/query/react';
import {appConfig} from '@/application/config';
import type {RootState} from '@/store/store';
import {secureStorage} from '@/services/auth/secureStorage';
import {setCredentials, signedOut} from '@/features/auth/authSlice';
import {AuthTokens} from '@/types/api';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: appConfig.apiBaseUrl,
  prepareHeaders: (headers, {getState}) => {
    const token = (getState() as RootState).auth.session?.tokens.accessToken;
    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }
    headers.set('content-type', 'application/json');
    headers.set('x-client', 'nexattend-mobile');
    return headers;
  },
});

let refreshPromise: Promise<AuthTokens | null> | null = null;

const refreshTokens = async (refreshToken: string): Promise<AuthTokens | null> => {
  if (!refreshPromise) {
    refreshPromise = fetch(`${appConfig.apiBaseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({refreshToken}),
    })
      .then(async response => {
        if (!response.ok) {
          return null;
        }
        return (await response.json()) as AuthTokens;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  if (result.error?.status === 401) {
    const session = (api.getState() as RootState).auth.session;
    if (!session?.tokens.refreshToken) {
      api.dispatch(signedOut());
      await secureStorage.clearAuthSession();
      return result;
    }

    const tokens = await refreshTokens(session.tokens.refreshToken);
    if (!tokens) {
      api.dispatch(signedOut());
      await secureStorage.clearAuthSession();
      return result;
    }

    const updated = await secureStorage.updateTokens(tokens);
    if (updated) {
      api.dispatch(setCredentials(updated));
      result = await rawBaseQuery(args, api, extraOptions);
    }
  }

  return result;
};
