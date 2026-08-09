import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { User, UserRole } from '../../types';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  activeTenantSlug: string | null;
}

const initialAccessToken = localStorage.getItem('lg_access_token');
const initialRefreshToken = localStorage.getItem('lg_refresh_token');
const initialTenantSlug = localStorage.getItem('lg_active_tenant_slug');
const storedUser = localStorage.getItem('lg_user');

const initialState: AuthState = {
  user: storedUser ? JSON.parse(storedUser) : null,
  accessToken: initialAccessToken,
  refreshToken: initialRefreshToken,
  isAuthenticated: !!initialAccessToken,
  activeTenantSlug: initialTenantSlug,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{
        user: User;
        tokens: { accessToken: string; refreshToken: string };
      }>
    ) => {
      state.user = action.payload.user;
      state.accessToken = action.payload.tokens.accessToken;
      state.refreshToken = action.payload.tokens.refreshToken;
      state.isAuthenticated = true;
      state.activeTenantSlug = action.payload.user.tenantSlug || null;

      localStorage.setItem('lg_access_token', action.payload.tokens.accessToken);
      localStorage.setItem('lg_refresh_token', action.payload.tokens.refreshToken);
      localStorage.setItem('lg_user', JSON.stringify(action.payload.user));
      if (action.payload.user.tenantSlug) {
        localStorage.setItem('lg_active_tenant_slug', action.payload.user.tenantSlug);
      }
    },
    setActiveTenantSlug: (state, action: PayloadAction<string>) => {
      state.activeTenantSlug = action.payload;
      localStorage.setItem('lg_active_tenant_slug', action.payload);
      if (state.user) {
        state.user.tenantSlug = action.payload;
        localStorage.setItem('lg_user', JSON.stringify(state.user));
      }
    },
    logout: (state) => {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      state.activeTenantSlug = null;
      localStorage.removeItem('lg_access_token');
      localStorage.removeItem('lg_refresh_token');
      localStorage.removeItem('lg_user');
      localStorage.removeItem('lg_active_tenant_slug');
    },
  },
});

export const { setCredentials, setActiveTenantSlug, logout } = authSlice.actions;
export default authSlice.reducer;
