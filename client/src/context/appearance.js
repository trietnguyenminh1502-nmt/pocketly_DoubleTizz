export const christmasPalette = 'christmas';

export const palettes = [
  { id: 'emerald', name: 'Ngọc lục bảo' },
  { id: 'ocean', name: 'Xanh biển' },
  { id: 'amber', name: 'Hổ phách' },
  { id: 'olive', name: 'Ô liu' },
  { id: 'terracotta', name: 'Đất nung' },
  { id: christmasPalette, name: 'Noel' }
];

export const defaultPalette = palettes[0].id;

export function validPalette(value) {
  return palettes.some(palette => palette.id === value) ? value : defaultPalette;
}
