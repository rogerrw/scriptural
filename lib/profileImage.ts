export const PROFILE_IMAGE_SIZE = 192;
export const PROFILE_IMAGE_MAX_BYTES = 80 * 1024;

export function readJpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return null;
  }

  let offset = 2;
  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }
    while (bytes[offset + 1] === 0xff && offset + 2 < bytes.length) {
      offset += 1;
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd8 || marker === 0xd9 || marker === 0xda) {
      return null;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }

    const length = (bytes[offset + 2] << 8) + bytes[offset + 3];
    if (length < 2 || offset + 2 + length > bytes.length) {
      return null;
    }
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const height = (bytes[offset + 5] << 8) + bytes[offset + 6];
      const width = (bytes[offset + 7] << 8) + bytes[offset + 8];
      if (width < 1 || height < 1) {
        return null;
      }
      return { width, height };
    }
    offset += 2 + length;
  }

  return null;
}

export function profileThumbnailError(bytes: Uint8Array): string | null {
  if (bytes.byteLength > PROFILE_IMAGE_MAX_BYTES) {
    return 'That image is too large.';
  }
  const size = readJpegSize(bytes);
  if (!size || size.width !== PROFILE_IMAGE_SIZE || size.height !== PROFILE_IMAGE_SIZE) {
    return 'That image could not be saved.';
  }
  return null;
}
