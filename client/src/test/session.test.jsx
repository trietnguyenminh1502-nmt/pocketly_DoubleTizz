import React, { StrictMode } from 'react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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
    expect(refresh).toHaveBeenCalledWith(expect.stringContaining('/auth/refresh-token'), {}, { withCredentials: true });
    expect(localStorage.getItem('pocketly_access_token')).toBeNull();
    expect(localStorage.getItem('pocketly_refresh_token')).toBeNull();
    const authorization = await api.get('/wallets', {
      adapter: async (config) => ({ data: config.headers.Authorization, status: 200, config })
    });
    expect(authorization).toBe('Bearer new');
  });
});
