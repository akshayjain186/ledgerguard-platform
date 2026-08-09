import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Tenant } from '../../types';

interface TenantState {
  currentTenant: Tenant | null;
  tenantsList: Tenant[];
  dbPingMs: number;
  dbStatus: 'ONLINE' | 'CONNECTING' | 'OFFLINE';
  activeDatabaseName: string;
}

const initialState: TenantState = {
  currentTenant: null,
  tenantsList: [],
  dbPingMs: 2,
  dbStatus: 'ONLINE',
  activeDatabaseName: 'ledgerguard_tenant_acme_corp',
};

export const tenantSlice = createSlice({
  name: 'tenant',
  initialState,
  reducers: {
    setCurrentTenant: (state, action: PayloadAction<Tenant>) => {
      state.currentTenant = action.payload;
      state.activeDatabaseName = action.payload.databaseName;
    },
    setTenantsList: (state, action: PayloadAction<Tenant[]>) => {
      state.tenantsList = action.payload;
    },
    setDbHealth: (
      state,
      action: PayloadAction<{ pingMs: number; status: 'ONLINE' | 'CONNECTING' | 'OFFLINE'; databaseName?: string }>
    ) => {
      state.dbPingMs = action.payload.pingMs;
      state.dbStatus = action.payload.status;
      if (action.payload.databaseName) {
        state.activeDatabaseName = action.payload.databaseName;
      }
    },
  },
});

export const { setCurrentTenant, setTenantsList, setDbHealth } = tenantSlice.actions;
export default tenantSlice.reducer;
