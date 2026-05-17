import {createAsyncThunk, createSlice, PayloadAction} from '@reduxjs/toolkit';
import {AuthSession} from '@/types/api';
import {secureStorage} from '@/services/auth/secureStorage';

interface AuthState {
  session: AuthSession | null;
  hydrated: boolean;
}

const initialState: AuthState = {
  session: null,
  hydrated: false,
};

export const hydrateAuthSession = createAsyncThunk('auth/hydrate', async () => {
  return secureStorage.getAuthSession();
});

export const persistAuthSession = createAsyncThunk(
  'auth/persist',
  async (session: AuthSession) => {
    await secureStorage.setAuthSession(session);
    return session;
  },
);

export const signOut = createAsyncThunk('auth/signOut', async () => {
  await secureStorage.clearAuthSession();
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<AuthSession>) {
      state.session = action.payload;
      state.hydrated = true;
    },
    signedOut(state) {
      state.session = null;
      state.hydrated = true;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(hydrateAuthSession.fulfilled, (state, action) => {
        state.session = action.payload;
        state.hydrated = true;
      })
      .addCase(hydrateAuthSession.rejected, state => {
        state.hydrated = true;
      })
      .addCase(persistAuthSession.fulfilled, (state, action) => {
        state.session = action.payload;
        state.hydrated = true;
      })
      .addCase(signOut.fulfilled, state => {
        state.session = null;
        state.hydrated = true;
      });
  },
});

export const {setCredentials, signedOut} = authSlice.actions;
export default authSlice.reducer;
