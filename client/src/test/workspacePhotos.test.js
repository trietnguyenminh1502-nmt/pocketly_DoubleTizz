import { describe, expect, it } from 'vitest';
import { photoFromFile, photoUrlFromInput } from '@/utils/workspacePhotos';

describe('custom background validation', () => {
  it.each(['javascript:alert(1)', 'data:image/png;base64,abc', 'file:///image.png', 'https://user:password@example.com/image.jpg', 'not a URL'])(
    'rejects an unsupported URL %s', value => {
      expect(() => photoUrlFromInput(value)).toThrow();
    }
  );

  it('accepts direct image URLs with query parameters and spaces', () => {
    expect(photoUrlFromInput(' https://example.com/my image?size=large&v=1 '))
      .toBe('https://example.com/my%20image?size=large&v=1');
  });

  it('rejects missing, unsupported and oversized files', async () => {
    await expect(photoFromFile(null)).rejects.toThrow('chọn ảnh');
    await expect(photoFromFile(new File(['<svg/>'], 'image.svg', { type: 'image/svg+xml' }))).rejects.toThrow('chọn ảnh');
    await expect(photoFromFile({ type: 'image/png', size: 10 * 1024 * 1024 + 1 })).rejects.toThrow('10 MB');
  });
});
