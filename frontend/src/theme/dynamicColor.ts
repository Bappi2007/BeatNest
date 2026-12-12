export function applyDynamicColorFromImage(imageUrl: string, enabled: boolean) {
  const root = document.documentElement;
  if (!enabled || !imageUrl) {
    root.style.removeProperty('--md-primary');
    root.style.removeProperty('--md-primary-container');
    return;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 16, 16);
      const data = ctx.getImageData(0, 0, 16, 16).data;

      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        if (lum > 30 && lum < 230) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count++;
        }
      }
      if (count === 0) return;

      r = Math.round(r / count);
      g = Math.round(g / count);
      b = Math.round(b / count);

      // Boost lightness slightly for dark-mode primary readability
      const primaryR = Math.min(255, Math.round(r + (255 - r) * 0.42));
      const primaryG = Math.min(255, Math.round(g + (255 - g) * 0.42));
      const primaryB = Math.min(255, Math.round(b + (255 - b) * 0.42));

      const containerR = Math.max(20, Math.round(r * 0.42));
      const containerG = Math.max(20, Math.round(g * 0.42));
      const containerB = Math.max(20, Math.round(b * 0.42));

      root.style.setProperty('--md-primary', `rgb(${primaryR}, ${primaryG}, ${primaryB})`);
      root.style.setProperty('--md-primary-container', `rgb(${containerR}, ${containerG}, ${containerB})`);
    } catch {
      // Ignore canvas taint errors
    }
  };
  img.src = imageUrl;
}
