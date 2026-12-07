import UPNG from "@pdf-lib/upng";

type Request = { pixels: Uint8ClampedArray<ArrayBuffer>; width: number; height: number; limit: number };

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const { pixels, width, height, limit } = data;
  // Try lossless PNG first. Reducing RGB precision can then enable indexed
  // color encoding without merging pixels with different alpha values.
  for (const bits of [8, 5, 3, 2, 1]) {
    if (bits < 8) {
      const levels = (1 << bits) - 1;
      const table = Uint8Array.from({ length: 256 }, (_, value) => Math.round((value >> (8 - bits)) * 255 / levels));
      for (let i = 0; i < pixels.length; i += 4) {
        pixels[i] = table[pixels[i]];
        pixels[i + 1] = table[pixels[i + 1]];
        pixels[i + 2] = table[pixels[i + 2]];
      }
    }
    const buffer = UPNG.encode([pixels.buffer], width, height, 0);
    if (buffer.byteLength <= limit) {
      self.postMessage(buffer, { transfer: [buffer] });
      return;
    }
  }
  self.postMessage(null);
};
