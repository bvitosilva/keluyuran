// Placeholder category icons: our own simple drawings (24x24 grid, stroke only).
const P: Record<string, string> = {
  'makan-minum': '<path d="M7 4v6M5 4v4a2 2 0 0 0 4 0V4M7 10v10M16 4c-2 1-3 4-3 7h3v9"/>',
  cafe: '<path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2 2 0 0 1 0 4h-2M8 4v2M12 4v2"/>',
  belanja: '<path d="M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0"/>',
  'perawatan-diri': '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.500-7 10-7 10z"/>',
  'toko-jasa': '<path d="M14 5a4 4 0 0 0-4 5L4 16l4 4 6-6a4 4 0 0 0 5-4l-3 2-2-2z"/>',
  mine: '<path d="M12 4l2.500 5 5.500.8-4 3.900 1 5.500-5-2.700-5 2.700 1-5.500-4-3.900L9.500 9z"/>',
};
export const icon = (cat: string, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="miter">${P[cat] ?? P['toko-jasa']}</svg>`;
