import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PROFILE_IMAGE_MAX_BYTES,
  PROFILE_IMAGE_SIZE,
  profileThumbnailError,
  readJpegSize,
} from './profileImage.ts';

function jpeg(width: number, height: number): Uint8Array {
  return Uint8Array.from([
    0xff,
    0xd8,
    0xff,
    0xc0,
    0x00,
    0x0b,
    0x08,
    height >> 8,
    height & 0xff,
    width >> 8,
    width & 0xff,
    0x01,
    0x01,
    0x11,
    0x00,
    0xff,
    0xd9,
  ]);
}

test('a thumbnail jpeg reports its size', () => {
  assert.deepEqual(readJpegSize(jpeg(PROFILE_IMAGE_SIZE, PROFILE_IMAGE_SIZE)), {
    width: PROFILE_IMAGE_SIZE,
    height: PROFILE_IMAGE_SIZE,
  });
});

test('a file that is not a jpeg has no size', () => {
  assert.equal(readJpegSize(Uint8Array.from([0x89, 0x50, 0x4e, 0x47])), null);
});

test('a 192 pixel jpeg thumbnail is accepted', () => {
  assert.equal(profileThumbnailError(jpeg(PROFILE_IMAGE_SIZE, PROFILE_IMAGE_SIZE)), null);
});

test('a larger jpeg is rejected', () => {
  assert.equal(profileThumbnailError(jpeg(800, 800)), 'That image could not be saved.');
});

test('an oversized thumbnail is rejected', () => {
  const bytes = new Uint8Array(PROFILE_IMAGE_MAX_BYTES + 1);
  bytes.set(jpeg(PROFILE_IMAGE_SIZE, PROFILE_IMAGE_SIZE));
  assert.equal(profileThumbnailError(bytes), 'That image is too large.');
});
