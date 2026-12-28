const files = import.meta.glob('./*.webp', { eager: true, import: 'default' });

export const photoUrl = (key, width) => files[`./${key}-${width}.webp`];

export const photoScenes = [
  { key: 'cafe', name: 'Buổi sáng ở quán cà phê', position: '50% 22%' },
  { key: 'friends', name: 'Gặp gỡ bạn bè', position: 'center 36%' },
  { key: 'study', name: 'Góc học tập', position: '50% 48%' },
  { key: 'bay', name: 'Vịnh Hạ Long', position: '50% 48%' },
  { key: 'portrait', name: 'Ảnh chân dung', position: '50% 20%' }
];
