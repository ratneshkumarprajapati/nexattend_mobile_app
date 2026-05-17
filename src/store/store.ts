import {configureStore} from '@reduxjs/toolkit';
import {setupListeners} from '@reduxjs/toolkit/query';
import authReducer from '@/features/auth/authSlice';
import presenceReducer from '@/features/presence/presenceSlice';
import deviceReducer from '@/features/device/deviceSlice';
import {nexAttendApi} from '@/services/api/nexAttendApi';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    device: deviceReducer,
    presence: presenceReducer,
    [nexAttendApi.reducerPath]: nexAttendApi.reducer,
  },
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: false,
    }).concat(nexAttendApi.middleware),
});

setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
