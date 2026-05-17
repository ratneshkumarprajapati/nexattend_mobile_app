import {createApi} from '@reduxjs/toolkit/query/react';
import {baseQueryWithReauth} from '@/services/api/baseQuery';
import {
  AuthSession,
  DeviceMetadata,
  LoginRequest,
  PresencePayload,
  RegisteredDevice,
} from '@/types/api';

export const nexAttendApi = createApi({
  reducerPath: 'nexAttendApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Device', 'Presence'],
  endpoints: builder => ({
    login: builder.mutation<AuthSession, LoginRequest>({
      query: body => ({url: '/auth/login', method: 'POST', body}),
    }),
    registerDevice: builder.mutation<RegisteredDevice, DeviceMetadata>({
      query: body => ({url: '/devices/register', method: 'POST', body}),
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
  }),
});

export const {
  useLoginMutation,
  useRegisterDeviceMutation,
  usePresenceConnectMutation,
  usePresenceDisconnectMutation,
  useHeartbeatMutation,
} = nexAttendApi;
