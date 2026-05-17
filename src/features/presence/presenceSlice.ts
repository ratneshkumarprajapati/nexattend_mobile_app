import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {WifiSnapshot} from '@/types/api';

export type PresenceStatus = 'unknown' | 'connected' | 'disconnected';

interface PresenceState {
  status: PresenceStatus;
  lastWifi: WifiSnapshot | null;
  lastConnectAt?: number;
  lastDisconnectAt?: number;
  lastHeartbeatAt?: number;
  lastEventNonce?: string;
  error?: string;
}

const initialState: PresenceState = {
  status: 'unknown',
  lastWifi: null,
};

const presenceSlice = createSlice({
  name: 'presence',
  initialState,
  reducers: {
    wifiObserved(state, action: PayloadAction<WifiSnapshot>) {
      state.lastWifi = action.payload;
    },
    presenceConnected(state, action: PayloadAction<{at: number; nonce: string}>) {
      state.status = 'connected';
      state.lastConnectAt = action.payload.at;
      state.lastEventNonce = action.payload.nonce;
      state.error = undefined;
    },
    presenceDisconnected(state, action: PayloadAction<{at: number; nonce: string}>) {
      state.status = 'disconnected';
      state.lastDisconnectAt = action.payload.at;
      state.lastEventNonce = action.payload.nonce;
      state.error = undefined;
    },
    heartbeatSent(state, action: PayloadAction<{at: number; nonce: string}>) {
      state.lastHeartbeatAt = action.payload.at;
      state.lastEventNonce = action.payload.nonce;
      state.error = undefined;
    },
    presenceFailed(state, action: PayloadAction<string>) {
      state.error = action.payload;
    },
  },
});

export const {
  wifiObserved,
  presenceConnected,
  presenceDisconnected,
  heartbeatSent,
  presenceFailed,
} = presenceSlice.actions;
export default presenceSlice.reducer;
