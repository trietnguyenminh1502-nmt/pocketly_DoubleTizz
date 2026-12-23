import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { AppearanceButton } from '@/components/ui/AppearanceButton';
import { ThemeProvider } from '@/context/ThemeContext';

afterEach(() => {
  cleanup();
  localStorage.clear();
  const root = document.documentElement;
  root.classList.remove('dark');
  delete root.dataset.palette;
  delete root.dataset.effects;
});

function openAppearance() {
  fireEvent.click(screen.getByRole('button', { name: 'Tùy chỉnh giao diện' }));
  return within(screen.getByRole('dialog', { name: 'Tùy chỉnh giao diện' }));
}

describe('Appearance preferences', () => {
  it('applies palette choices independently from mode and persists effects across mounts', () => {
    const ui = <ThemeProvider><AppearanceButton /></ThemeProvider>;
    const { unmount } = render(ui);
    let dialog = openAppearance();
    expect(dialog.getAllByRole('radio')).toHaveLength(6);
    fireEvent.click(dialog.getByRole('radio', { name: 'Hổ phách' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Tối' }));
    fireEvent.click(dialog.getByRole('switch', { name: 'Hiệu ứng chuyển cảnh' }));
    const root = document.documentElement;
    expect(root).toHaveAttribute('data-palette', 'amber');
    expect(root).toHaveAttribute('data-effects', 'on');
    expect(root).toHaveClass('dark');
    unmount();

    render(ui);
    dialog = openAppearance();
    expect(dialog.getByRole('radio', { name: 'Hổ phách' })).toBeChecked();
    expect(dialog.getByRole('button', { name: 'Tối' })).toHaveAttribute('aria-pressed', 'true');
    expect(dialog.getByRole('switch', { name: 'Hiệu ứng chuyển cảnh' })).toBeChecked();
    fireEvent.click(dialog.getByRole('radio', { name: 'Ngọc lục bảo' }));
    expect(root).toHaveAttribute('data-palette', 'emerald');
    expect(root).toHaveClass('dark');
  });

  it('keeps the snow preference for Noel separate from the other palettes', () => {
    const view = render(<ThemeProvider><AppearanceButton /></ThemeProvider>);
    const dialog = openAppearance();
    const snow = dialog.getByRole('switch', { name: 'Tuyết rơi' });
    expect(snow).not.toBeChecked();
    expect(document.querySelector('.holiday-decor')).toBeNull();

    fireEvent.click(dialog.getByRole('radio', { name: 'Noel' }));
    expect(snow).toBeChecked();
    expect(document.querySelector('.holiday-snow')).not.toBeNull();
    expect(document.querySelector('.holiday-decor')).toHaveAttribute('data-festive', 'true');
    fireEvent.click(snow);
    expect(document.querySelector('.holiday-snow')).toBeNull();
    expect(document.querySelector('.holiday-decor')).toHaveAttribute('data-festive', 'true');

    fireEvent.click(dialog.getByRole('radio', { name: 'Hổ phách' }));
    fireEvent.click(snow);
    expect(localStorage.getItem('pocketly_snow')).toBe('on');
    expect(document.querySelector('.holiday-snow')).not.toBeNull();
    expect(document.querySelector('.holiday-decor')).toHaveAttribute('data-festive', 'false');
    view.unmount();

    render(<ThemeProvider><AppearanceButton /></ThemeProvider>);
    const restored = openAppearance();
    expect(restored.getByRole('switch', { name: 'Tuyết rơi' })).toBeChecked();
    fireEvent.click(restored.getByRole('radio', { name: 'Noel' }));
    expect(restored.getByRole('switch', { name: 'Tuyết rơi' })).not.toBeChecked();
  });
});
