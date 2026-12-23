import React, { StrictMode } from 'react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { authApi } from '@/api/auth';
import { api, setSession } from '@/api/axios';

const Viewer = () => {
  const { loading, user } = useAuth();
  return <div>{loading ? 'loading' : user?.fullName || 'anonymous'}</div>;
};

describe('session restoration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setSession(null);
    localStorage.clear();
  });

  it('retries concurrent unauthorized requests using the same refreshed token', async () => {
    setSession('expired');
    const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'renewed' } } });
    const adapter = async (config) => {
      if (config.headers.Authorization === 'Bearer expired') {
        throw new axios.AxiosError('Expired', 'ERR_BAD_REQUEST', config, null, { status: 401 });
      }
      return { data: config.headers.Authorization, status: 200, config };
    };
    const requests = [api.get('/wallets', { adapter }), api.get('/transactions', { adapter })];
    expect(await Promise.all(requests)).toEqual(['Bearer renewed', 'Bearer renewed']);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('cleans up legacy credentials and uses one cookie refresh under StrictMode', async () => {
    localStorage.setItem('pocketly_user', '{}');
    localStorage.setItem('pocketly_access_token', 'old');
    localStorage.setItem('pocketly_refresh_token', 'old');
    const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'new' } } });
    vi.spyOn(authApi, 'getMe').mockResolvedValue({ data: { user: { fullName: 'Test User' } } });

    render(
      <StrictMode>
        <QueryClientProvider client={new QueryClient()}>
          <AuthProvider><Viewer /></AuthProvider>
        </QueryClientProvider>
      </StrictMode>
    );

    expect(await screen.findByText('Test User')).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith(expect.stringContaining('/auth/refresh-token'), {}, expect.objectContaining({ withCredentials: true }));
    expect(localStorage.getItem('pocketly_access_token')).toBeNull();
    expect(localStorage.getItem('pocketly_refresh_token')).toBeNull();
    const authorization = await api.get('/wallets', {
      adapter: async (config) => ({ data: config.headers.Authorization, status: 200, config })
    });
    expect(authorization).toBe('Bearer new');
  });

  it('[SYS-011 AUTH-016] clears stale account data when another tab signs in without logging out the new account', async () => {
    localStorage.setItem('pocketly_session', 'active');
    vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'account-a-token' } } });
    vi.spyOn(authApi, 'getMe').mockResolvedValue({ data: { user: { id: 'account-a', fullName: 'Account A' } } });
    const client = new QueryClient();
    client.setQueryData(['wallets'], [{ name: 'Private A' }]);
    render(
      <QueryClientProvider client={client}>
        <AuthProvider><Viewer /></AuthProvider>
      </QueryClientProvider>
    );
    await screen.findByText('Account A');
    localStorage.setItem('pocketly_account_id', 'account-b');
    act(() => window.dispatchEvent(new StorageEvent('storage', {
      key: 'pocketly_account_id', oldValue: 'account-a', newValue: 'account-b'
    })));
    expect(await screen.findByText('anonymous')).toBeInTheDocument();
    expect(client.getQueryData(['wallets'])).toBeUndefined();
    expect(localStorage.getItem('pocketly_session')).toBe('active');
    expect(localStorage.getItem('pocketly_account_id')).toBe('account-b');
    const authorization = await api.get('/wallets', {
      adapter: async (config) => ({ data: config.headers.Authorization || 'none', status: 200, config })
    });
    expect(authorization).toBe('none');
  });
});
