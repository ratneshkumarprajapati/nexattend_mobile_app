import {createAsyncThunk, createSlice} from '@reduxjs/toolkit';
import {DeviceMetadata, RegisteredDevice} from '@/types/api';
import {deviceIdentityService} from '@/services/device/deviceIdentity';
import {nexAttendApi} from '@/services/api/nexAttendApi';
import type {RootState} from '@/store/store';

interface DeviceState {
  metadata: DeviceMetadata | null;
  registeredDevice: RegisteredDevice | null;
  loading: boolean;
  error?: string;
}

const initialState: DeviceState = {
  metadata: null,
  registeredDevice: null,
  loading: false,
};

export const registerCurrentDevice = createAsyncThunk<
  RegisteredDevice,
  void,
  {state: RootState}
>('device/registerCurrent', async (_, {dispatch}) => {
  const metadata = await deviceIdentityService.collectMetadata();
  const registered = await dispatch(
    nexAttendApi.endpoints.registerDevice.initiate(metadata),
  ).unwrap();
  return registered;
});

const deviceSlice = createSlice({
  name: 'device',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(registerCurrentDevice.pending, state => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(registerCurrentDevice.fulfilled, (state, action) => {
        state.loading = false;
        state.registeredDevice = action.payload;
      })
      .addCase(registerCurrentDevice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      });
  },
});

export default deviceSlice.reducer;
