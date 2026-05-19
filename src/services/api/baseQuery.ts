import {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
  FetchBaseQueryArgs,
  fetchBaseQuery,
} from '@reduxjs/toolkit/query/react';
import {appConfig} from '@/application/config';
import type {RootState} from '@/store/store';
import {secureStorage} from '@/services/auth/secureStorage';
import {setCredentials, signedOut} from '@/features/auth/authSlice';
import {phoneLogger} from '@/services/debug/phoneLogger';
import {AuthTokens} from '@/types/api';

const prepareNexAttendHeaders: NonNullable<FetchBaseQueryArgs['prepareHeaders']> = (
  headers,
  {getState},
) => {
  const token = (getState() as RootState).auth.session?.tokens.accessToken;
  if (token) {
    headers.set('authorization', `Bearer ${token}`);
  }
  headers.set('content-type', 'application/json');
  headers.set('x-client', 'nexattend-mobile');
  return headers;
};

const describeArgs = (args: string | FetchArgs): string => {
  if (typeof args === 'string') {
    return args;
  }

  return `${args.method ?? 'GET'} ${args.url}`;
};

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
  phoneLogger.info(`Request ${describeArgs(args)}`);
  const scopedBaseQuery = fetchBaseQuery({
    baseUrl: appConfig.apiBaseUrl,
    timeout: 12000,
    prepareHeaders: prepareNexAttendHeaders,
  });
  let result = await scopedBaseQuery(args, api, extraOptions);

  if (result.error) {
    phoneLogger.error(`Failed ${describeArgs(args)}`, {
      baseUrl: appConfig.apiBaseUrl,
      status: result.error.status,
      data: result.error.data,
      error: 'error' in result.error ? result.error.error : undefined,
    });
    console.warn('[NexAttend API]', describeArgs(args), {
      baseUrl: appConfig.apiBaseUrl,
      status: result.error.status,
      data: result.error.data,
      error: 'error' in result.error ? result.error.error : undefined,
    });
  } else {
    phoneLogger.info(`Success ${describeArgs(args)}`);
  }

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
      result = await scopedBaseQuery(args, api, extraOptions);
    }
  }

  return result;
};
