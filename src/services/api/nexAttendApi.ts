import {createApi} from '@reduxjs/toolkit/query/react';
import {appConfig} from '@/application/config';
import {baseQueryWithReauth} from '@/services/api/baseQuery';
import {
  AuthSession,
  DeviceRegisterRequest,
  LoginRequest,
  MobileDeviceEventPayload,
  PresencePayload,
  RegisteredDevice,
  RegisterRequest,
} from '@/types/api';

interface BackendAuthResponse {
  data: {
    token: string;
    user: {
      id: string;
      email: string;
      role?: string;
      firstName?: string;
      lastName?: string;
      phoneNo?: string;
      enrolmentNo?: string;
      enrollmentNo?: string;
      profile?: {
        firstName?: string;
        lastName?: string;
        phoneNo?: string | null;
        enrolmentNo?: string | null;
      } | null;
    };
  };
}

const toAuthSession = (response: BackendAuthResponse): AuthSession => {
  const user = response.data.user;
  const firstName = user.firstName ?? user.profile?.firstName ?? '';
  const lastName = user.lastName ?? user.profile?.lastName ?? '';
  const fallbackName = user.email.split('@')[0] ?? 'Student';
  const name = `${firstName} ${lastName}`.trim() || fallbackName;

  return {
    student: {
      id: user.id,
      name,
      email: user.email,
      role: user.role,
      phoneNo: user.phoneNo ?? user.profile?.phoneNo ?? undefined,
      enrollmentNo: user.enrollmentNo ?? user.enrolmentNo ?? user.profile?.enrolmentNo ?? undefined,
    },
    tokens: {
      accessToken: response.data.token,
      refreshToken: '',
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    },
  };
};

export const nexAttendApi = createApi({
  reducerPath: 'nexAttendApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Device', 'Presence'],
  endpoints: builder => ({
    login: builder.mutation<AuthSession, LoginRequest>({
      query: body => ({url: '/auth/login', method: 'POST', body}),
      transformResponse: toAuthSession,
    }),
    register: builder.mutation<AuthSession, RegisterRequest>({
      query: body => ({url: '/auth/register', method: 'POST', body}),
      transformResponse: toAuthSession,
    }),
    registerDevice: builder.mutation<
      RegisteredDevice,
      {device: DeviceRegisterRequest; accessToken?: string}
    >({
      query: ({device, accessToken}) => ({
        url: '/devices/register',
        method: 'POST',
        body: device,
        headers: accessToken ? {authorization: `Bearer ${accessToken}`} : undefined,
      }),
      transformResponse: (response: unknown): RegisteredDevice => {
        const wrapped = response as {data?: RegisteredDevice};
        return wrapped.data ?? (response as RegisteredDevice);
      },
      invalidatesTags: ['Device'],
    }),
    presenceConnect: builder.mutation<void, PresencePayload>({
      query: body => ({url: '/presence/connect', method: 'POST', body}),
      invalidatesTags: ['Presence'],
    }),
    presenceDisconnect: builder.mutation<void, PresencePayload>({
      query: body => ({url: '/presence/disconnect', method: 'POST', body}),
      invalidatesTags: ['Presence'],
    }),
    heartbeat: builder.mutation<void, PresencePayload>({
      query: body => ({url: '/presence/heartbeat', method: 'POST', body}),
      invalidatesTags: ['Presence'],
    }),
    mobileDeviceEvent: builder.mutation<void, MobileDeviceEventPayload>({
      query: body => ({
        url: appConfig.mobileDeviceEventsUrl,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Presence'],
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useRegisterDeviceMutation,
  usePresenceConnectMutation,
  usePresenceDisconnectMutation,
  useHeartbeatMutation,
  useMobileDeviceEventMutation,
} = nexAttendApi;
