import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyMediaMime, resolveMediaAssociationIds, validateMediaFileKinds } from '../../server/src/services/catalog-integrity';
import { validateMediaAssociationCandidate } from '../../server/src/services/catalog-mutation';
import { UIDS } from '../../server/src/uids';

test('classifies only image and video MIME types', () => {
  assert.equal(classifyMediaMime('image/webp'), 'image');
  assert.equal(classifyMediaMime('IMAGE/JPEG'), 'image');
  assert.equal(classifyMediaMime('video/mp4'), 'video');
  assert.equal(classifyMediaMime('application/pdf'), undefined);
  assert.equal(classifyMediaMime('image/'), undefined);
  assert.equal(classifyMediaMime('video/mp4/invalid'), undefined);
  assert.equal(classifyMediaMime(undefined), undefined);
});

test('checks allowed media kinds and reports missing, unsupported and disallowed file records', () => {
  assert.deepEqual(validateMediaFileKinds([{ id: 1, mime: 'image/webp' }], ['image']), []);
  assert.deepEqual(validateMediaFileKinds([{ id: 1, mime: 'video/mp4' }], ['image']), [{ id: 1, reason: 'disallowed' }]);
  assert.deepEqual(validateMediaFileKinds([{ id: 2, mime: 'application/pdf' }], ['image', 'video']), [{ id: 2, reason: 'unsupported' }]);
  assert.deepEqual(validateMediaFileKinds([{ id: 3 }], ['image']), [{ id: 3, reason: 'missing-mime' }]);
  assert.deepEqual(validateMediaFileKinds([{ id: 4, mime: 'video/mp4' }], ['image', 'video']), []);
});

test('resolves native media set/connect/disconnect commands without losing retained order', () => {
  assert.deepEqual(resolveMediaAssociationIds([1, 2], { connect: [{ id: 3 }], disconnect: [{ id: 1 }] }), [2, 3]);
  assert.deepEqual(resolveMediaAssociationIds([1, 2], { set: [{ id: 3 }, { id: 4 }] }), [3, 4]);
  assert.deepEqual(resolveMediaAssociationIds([1, 2], null), []);
  assert.deepEqual(resolveMediaAssociationIds([], [{ id: 8 }, 9]), [8, 9]);
  assert.equal(resolveMediaAssociationIds([], { connect: [{ documentId: 'not-a-file-id' }] }), undefined);
});

test('server media guard validates authoritative Upload MIME and validates retained media on publish', async () => {
  const files = new Map<number, { id: number; mime: string }>([
    [1, { id: 1, mime: 'image/webp' }], [2, { id: 2, mime: 'video/mp4' }],
  ]);
  const strapi: any = {
    db: {
      query: (uid: string) => ({
        findMany: async ({ where }: any) => {
          assert.equal(uid, 'plugin::upload.file');
          return where.id.$in.map((id: number) => files.get(id)).filter(Boolean);
        },
      }),
    },
  };
  assert.deepEqual(await validateMediaAssociationCandidate(strapi, UIDS.category, [], [1], true, false), []);
  assert.equal((await validateMediaAssociationCandidate(strapi, UIDS.category, [], [2], true, false))[0]?.reason, 'MEDIA_TYPE_CONFLICT');
  assert.deepEqual(await validateMediaAssociationCandidate(strapi, UIDS.variant, [], [1, 2], true, false), []);
  assert.equal((await validateMediaAssociationCandidate(strapi, UIDS.product, [], [99], true, false))[0]?.reason, 'MEDIA_TYPE_CONFLICT');
  assert.equal((await validateMediaAssociationCandidate(strapi, UIDS.category, [{ id: 2 }], undefined, false, true))[0]?.reason, 'MEDIA_TYPE_CONFLICT');
});
