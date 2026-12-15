import assert from 'node:assert/strict';
import test from 'node:test';
import { signListingPhotos as signWithProject } from '../mobile/src/listingApi.js';

const project = 'https://example.test';
const signListingPhotos = (client, paths) => signWithProject(client, paths, project);

function clientWithResponse(data, error = null) {
  const calls = [];
  return {
    calls,
    storage: {
      from(bucket) {
        assert.equal(bucket, 'photos');
        return {
          createSignedUrls(paths, expiry) {
            calls.push({ paths, expiry });
            return { data, error };
          },
        };
      },
    },
  };
}

test('deduplicates photo signing requests and returns only valid signed paths', async () => {
  const client = clientWithResponse([
    { path: 'owner/listing/0.jpg', signedUrl: 'https://example.test/storage/v1/object/sign/photos/owner/listing/0.jpg?token=abc' },
    { path: 'owner/listing/1.jpg', error: { message: 'missing' } },
  ]);
  const result = await signListingPhotos(client, ['owner/listing/0.jpg', 'owner/listing/0.jpg', 'owner/listing/1.jpg']);
  assert.deepEqual(client.calls, [{ paths: ['owner/listing/0.jpg', 'owner/listing/1.jpg'], expiry: 300 }]);
  assert.deepEqual([...result], [['owner/listing/0.jpg', 'https://example.test/storage/v1/object/sign/photos/owner/listing/0.jpg?token=abc']]);
});

test('empty requests do not contact storage', async () => {
  const client = clientWithResponse(null);
  assert.equal((await signListingPhotos(client, [])).size, 0);
  assert.equal(client.calls.length, 0);
});

test('malformed signed URL responses fail closed', async () => {
  for (const response of [null, {}, 'bad', [null], [42], [{ signedUrl: 'https://example.test/photo' }], [{ path: 'other/listing/0.jpg', signedUrl: 'https://example.test/photo' }]]) {
    const client = clientWithResponse(response);
    await assert.rejects(signListingPhotos(client, ['owner/listing/0.jpg']));
  }
});

test('storage signing errors propagate', async () => {
  const error = new Error('storage unavailable');
  await assert.rejects(signListingPhotos(clientWithResponse(null, error), ['owner/listing/0.jpg']), e => e === error);
});

test('duplicate storage response paths fail closed instead of overwriting a signed URL', async () => {
  const path = 'owner/listing/0.jpg';
  for (const response of [
    [{ path, signedUrl: 'https://example.test/storage/v1/object/sign/photos/owner/listing/0.jpg?token=first' }, { path, signedUrl: 'https://example.test/storage/v1/object/sign/photos/owner/listing/0.jpg?token=second' }],
    [{ path, error: { message: 'missing' } }, { path, signedUrl: 'https://example.test/storage/v1/object/sign/photos/owner/listing/0.jpg?token=second' }],
  ]) {
    await assert.rejects(signListingPhotos(clientWithResponse(response), [path]), /Duplicate signed photo path/);
  }
});


test('invalid photo path inputs fail before contacting storage', async () => {
  for (const paths of [null, undefined, 'owner/listing/0.jpg', {}, [null], [42], [''], ['   '], ['owner/listing/0.jpg', undefined]]) {
    const client = clientWithResponse([]);
    await assert.rejects(signListingPhotos(client, paths), /Invalid photo paths/);
    assert.equal(client.calls.length, 0);
  }
});


test('noncanonical and traversal photo paths never reach storage signing', async () => {
  const invalid = [
    '/owner/listing/0.jpg', 'owner//0.jpg', 'owner/./0.jpg',
    'owner/../other/0.jpg', 'owner/listing/', 'owner\\listing\\0.jpg',
    'owner/listing/0.jpg?token=x', 'owner/listing/0.jpg#fragment',
    'owner/listing/0.jpg\\n', ' owner/listing/0.jpg', 'owner/listing/0.jpg ',
    'owner/%2e%2e/other/0.jpg', 'owner/listing/%2f0.jpg',
  ];
  for (const path of invalid) {
    const client = clientWithResponse([]);
    await assert.rejects(signListingPhotos(client, [path]), /Invalid photo paths/);
    assert.equal(client.calls.length, 0, path);
  }
});


test('signed photo URLs reject unsafe schemes and ambiguous network locations', async () => {
  const path = 'owner/listing/0.jpg';
  for (const signedUrl of [
    'http://example.test/photo', 'javascript:alert(1)', 'data:image/jpeg;base64,AAAA',
    '//evil.test/photo', 'https://', 'https:///missing-host',
    'https://user@evil.test/photo', 'https://user:pass@example.test/photo',
    'https://example.test/photo#fragment', 'https://example.test\\@evil.test/photo',
    '/object/sign/photos/owner/listing/0.jpg#fragment',
    'https://example.test/photo\nheader', ' https://example.test/photo',
    '/other/endpoint', '/object/sign/unsafe\rpath',
  ]) {
    await assert.rejects(
      signListingPhotos(clientWithResponse([{ path, signedUrl }]), [path]),
      /Invalid signed photo URL/,
      signedUrl,
    );
  }
});

test('signed photo URLs accept secure HTTPS and Supabase relative signed paths', async () => {
  const path = 'owner/listing/0.jpg';
  for (const signedUrl of [
    'https://example.test/storage/v1/object/sign/photos/owner/listing/0.jpg?token=abc',
    '/object/sign/photos/owner/listing/0.jpg?token=abc',
  ]) {
    const result = await signListingPhotos(clientWithResponse([{ path, signedUrl }]), [path]);
    assert.equal(result.get(path), signedUrl.startsWith('/') ? project + '/storage/v1' + signedUrl : signedUrl);
  }
});

test('signed photo tokens stay on the configured project and requested object', async () => {
  const path = 'owner/listing/0.jpg';
  for (const signedUrl of [
    'https://other.test/storage/v1/object/sign/photos/owner/listing/0.jpg?token=abc',
    'https://example.test/storage/v1/object/sign/photos/owner/listing/1.jpg?token=abc',
    '/object/sign/photos/owner/listing/0.jpg',
    '/object/sign/photos/owner/listing/0.jpg?token=',
  ]) await assert.rejects(signListingPhotos(clientWithResponse([{ path, signedUrl }]), [path]), /Invalid signed photo URL/);
  await assert.rejects(signWithProject(clientWithResponse([{ path, signedUrl: '/object/sign/photos/owner/listing/0.jpg?token=abc' }]), [path], undefined), /Invalid signed photo URL/);
});
