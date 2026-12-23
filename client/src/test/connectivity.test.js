import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, setSession } from '@/api/axios';

afterEach(() => {
  setSession(null);
  vi.restoreAllMocks();
});

describe('[RESP-013] unavailable local server and network failures', () => {
  it.each(['get', 'post', 'patch', 'put', 'delete'])(
    'explains %s network failure without retrying the request or ending the session',
    async (method) => {
      setSession('qa-session');
      const adapter = vi.fn(async (config) => {
        throw new axios.AxiosError('Network Error', 'ERR_NETWORK', config, {});
      });
      const refresh = vi.spyOn(axios, 'post');
      const failure = await api.request({ method, url: '/transactions', adapter }).catch((error) => error);
      expect(failure.message).toMatch(/kết nối|máy chủ/i);
      expect(failure.message).not.toBe('Network Error');
      if (method !== 'get') expect(failure.message).toMatch(/kiểm tra.*lưu|kiểm tra dữ liệu/i);
      expect(adapter).toHaveBeenCalledTimes(1);
      expect(refresh).not.toHaveBeenCalled();
      expect(localStorage.getItem('pocketly_session')).toBe('active');
    },
  );

  it.each(['ECONNABORTED', 'ETIMEDOUT'])(
    'preserves uncertain-save guidance on %s without replaying the write', async (code) => {
      const adapter = vi.fn(async (config) => {
        throw new axios.AxiosError('timeout', code, config, {});
      });
      await expect(api.post('/transactions', {}, { adapter })).rejects.toMatchObject({
        message: expect.stringContaining('Chưa xác nhận được kết quả lưu'),
      });
      expect(adapter).toHaveBeenCalledTimes(1);
    },
  );

  it('keeps an API validation message and cancellation intact', async () => {
    const validation = { success: false, message: 'Số tiền phải lớn hơn 0' };
    await expect(api.post('/transactions', {}, { adapter: async (config) => {
      throw new axios.AxiosError('Bad Request', 'ERR_BAD_REQUEST', config, {}, { status: 400, data: validation });
    } })).rejects.toEqual(validation);
    await expect(api.get('/transactions', { adapter: async (config) => {
      throw new axios.CanceledError('qa cancelled', config);
    } })).rejects.toMatchObject({ code: 'ERR_CANCELED', message: 'qa cancelled' });
  });
});
