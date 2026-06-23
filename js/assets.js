import { ART_PATHS } from './config.js';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export async function loadAssets() {
  const entries = Object.entries(ART_PATHS);
  const images = await Promise.all(entries.map(([, src]) => loadImage(src)));

  return Object.fromEntries(entries.map(([key], index) => [key, images[index]]));
}
