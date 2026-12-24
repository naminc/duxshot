import { MAX_ASSET_PIXELS, MAX_SIDE } from "./model";

export function imageInfo(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (at: number, length: number) => String.fromCharCode(...bytes.subarray(at, at + length));
  const dimensions = (type: string, width: number, height: number) => {
    if (!width || !height || width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_ASSET_PIXELS) {
      throw new Error("The image exceeds DuxShot’s size limit.");
    }
    return { type, width, height };
  };
  if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && ascii(12, 4) === "IHDR") {
    return dimensions("png", view.getUint32(16), view.getUint32(20));
  }
  if (bytes.length >= 10 && ["GIF87a", "GIF89a"].includes(ascii(0, 6))) {
    return dimensions("gif", view.getUint16(6, true), view.getUint16(8, true));
  }
  if (bytes.length >= 30 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    const tag = ascii(12, 4);
    if (tag === "VP8X") return dimensions("webp", 1 + (view.getUint32(24, true) & 0xffffff), 1 + (view.getUint32(26, true) >>> 8));
    if (tag === "VP8L" && bytes[20] === 0x2f) {
      const bits = view.getUint32(21, true);
      return dimensions("webp", 1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff));
    }
    if (tag === "VP8 " && bytes[23] === 0x9d && bytes[24] === 1 && bytes[25] === 0x2a) {
      return dimensions("webp", view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff);
    }
  }
  if (bytes.length > 4 && view.getUint16(0) === 0xffd8) {
    let offset = 2;
    while (offset + 8 < bytes.length && bytes[offset] === 0xff) {
      if (bytes[offset + 1] === 0xff) { offset++; continue; }
      const marker = bytes[offset + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      const length = view.getUint16(offset + 2);
      if (length < 2 || offset + 2 + length > bytes.length) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && length >= 8) {
        return dimensions("jpeg", view.getUint16(offset + 7), view.getUint16(offset + 5));
      }
      offset += 2 + length;
    }
  }
  throw new Error("Choose a valid PNG, JPEG, WebP, GIF or simple SVG image.");
}
