import assert from 'node:assert/strict';
import test from 'node:test';
import { courseThumbnail, prepareCreationImage } from '../src/utils/creationImages.js';

const thumbnail = 'data:image/jpeg;base64,YWJj';
const form = { thumbnailFile: { name: 'example.jpg' }, thumbnail };

test('course publishing keeps the CDN URL when available and allows no thumbnail', async () => {
  const url = 'https://example.test/thumbnail.jpg';
  assert.equal(await courseThumbnail(form, async (file, path) => {
    assert.equal(file, form.thumbnailFile);
    assert.equal(path, 'bharatm_library/thumbnails');
    return { cdnUrl: url };
  }), url);
  assert.equal(await courseThumbnail({}, () => assert.fail('Unexpected upload')), '');
});

test('storage 401/403 preserves a bounded thumbnail without hiding other errors', async () => {
  const rejected = status => async () => { throw Object.assign(new Error('Upload denied'), { status }); };
  for (const status of [401, 403]) {
    assert.equal(await courseThumbnail(form, rejected(status)), thumbnail);
  }
  await assert.rejects(courseThumbnail(form, rejected(500)), { status: 500 });
  for (const invalid of ['', 'data:text/html,invalid', thumbnail + 'a'.repeat(96 * 1024)]) {
    await assert.rejects(courseThumbnail({ ...form, thumbnail: invalid }, rejected(401)), { status: 401 });
  }
});

test('large previews shrink until they fit and image resources are released on decode failure', async t => {
  const image = globalThis.Image;
  const document = globalThis.document;
  t.after(() => {
    globalThis.Image = image;
    globalThis.document = document;
  });
  const revoke = t.mock.method(URL, 'revokeObjectURL');
  const sizes = [];
  globalThis.Image = class {
    naturalWidth = 1600;
    naturalHeight = 900;
    async decode() {}
  };
  globalThis.document = { createElement: () => ({
    getContext: () => ({ fillRect() {}, drawImage() {} }),
    toDataURL() {
      sizes.push([this.width, this.height]);
      return this.width > 600 ? thumbnail + 'a'.repeat(96 * 1024) : thumbnail;
    }
  }) };
  const file = new Blob(['test']);
  assert.equal(await prepareCreationImage(file, 720), thumbnail);
  assert.equal(await prepareCreationImage(file, 320), thumbnail);
  assert.deepEqual(sizes, [[720, 405], [540, 304], [320, 180]]);
  globalThis.Image = class { async decode() { throw Error('Invalid image'); } };
  await assert.rejects(prepareCreationImage(file, 320), /Invalid image/);
  assert.equal(revoke.mock.callCount(), 3);
});
