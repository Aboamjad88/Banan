import assert from 'node:assert/strict';
import test from 'node:test';
import { postListing } from '../mobile/src/listingApi.js';

test('native listing rejects more than four photos before any database or storage side effects', async () => {
  const client = {
    from() { throw new Error('Unexpected database access'); },
    storage: { from() { throw new Error('Unexpected storage access'); } },
    rpc() { throw new Error('Unexpected publication'); },
  };
  await assert.rejects(
    postListing(client, 'seller', 'listing', { title: 'Test' }, Array(5).fill(new ArrayBuffer(0))),
    /between one and four photos/,
  );
});

test('native listing rejects non-array photo input before creating a draft', async () => {
  const client = { from() { throw new Error('Unexpected database access'); } };
  await assert.rejects(
    postListing(client, 'seller', 'listing', { title: 'Test' }, null),
    /between one and four photos/,
  );
});

test('native listing rejects zero photos before any database or storage side effects', async () => {
  const client = { from() { throw new Error('Unexpected database access'); } };
  await assert.rejects(
    postListing(client, 'seller', 'listing', { title: 'Test' }, []),
    /between one and four photos/,
  );
});

test('native listing rejects malformed and empty photo bytes before any database writes', async () => {
  const client = {
    from() { throw new Error('Unexpected database access'); },
    storage: { from() { throw new Error('Unexpected storage access'); } },
    rpc() { throw new Error('Unexpected publication'); },
  };
  for (const photos of [
    [null], [undefined], ['not bytes'], [new Uint8Array([1])],
    [new ArrayBuffer(0)], [new ArrayBuffer(1), new ArrayBuffer(0)],
  ]) {
    await assert.rejects(
      postListing(client, 'seller', 'listing', { title: 'Test' }, photos),
      /non-empty ArrayBuffers/,
    );
  }
});

test('native listing rejects spoofed JPEG content before any database or storage writes', async () => {
  const client = {
    from() { throw new Error('Unexpected database access'); },
    storage: { from() { throw new Error('Unexpected storage access'); } },
    rpc() { throw new Error('Unexpected publication'); },
  };
  const bytes = values => Uint8Array.from(values).buffer;
  const validJpegSignature = bytes([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xd9]);
  for (const photos of [
    [bytes([0x89, 0x50, 0x4e, 0x47, 0x00, 0x00])], // PNG disguised as JPEG
    [bytes([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00])], // Missing end marker
    [bytes([0xff, 0xd8, 0x00, 0xff, 0xd9])],       // Invalid third marker byte
    [bytes([0xff, 0xd8, 0xff, 0xd9])],             // Truncated payload
    [validJpegSignature, bytes([1, 2, 3, 4, 5, 6])], // Reject entire batch
  ]) {
    await assert.rejects(
      postListing(client, 'seller', 'listing', { title: 'Test' }, photos),
      /valid JPEG signatures/,
    );
  }
});
