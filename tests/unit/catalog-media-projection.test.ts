import test from 'node:test';
import assert from 'node:assert/strict';
import { projectCategory, projectProduct, projectPublicMedia, projectVariant } from '../../server/src/services/public-catalog';
import { apparelCategory, apparelProduct, apparelVariant, definitions } from './fixtures/catalog';

const local = { configuredProvider: 'local', providerIsPrivate: false } as const;

test('public projection preserves order and omits private, signed, unknown-provider and unavailable items', () => {
  const media = projectPublicMedia([
    { id: 1, provider: 'local', url: '/uploads/first.webp', mime: 'image/webp', alternativeText: 'Front', caption: null, width: 800, height: 600, hash: 'private-hash' } as any,
    { id: 2, provider: 'local', url: '/uploads/signed.mp4', mime: 'video/mp4', isUrlSigned: true },
    { id: 3, provider: 'remote', url: 'https://private.example.test/secret?token=hidden', mime: 'video/mp4' },
    { id: 4, provider: 'local', url: '/uploads/last.mp4', mime: 'video/mp4', caption: 'Demo' },
    { id: 5, provider: 'local', url: '/uploads/file.pdf', mime: 'application/pdf' },
    { id: 6, provider: 'local', url: '/uploads/bad.webp?sig=x', mime: 'image/webp' },
  ], local);
  assert.deepEqual(media, [
    { type: 'image', url: '/uploads/first.webp', mime: 'image/webp', alternativeText: 'Front', caption: null, width: 800, height: 600 },
    { type: 'video', url: '/uploads/last.mp4', mime: 'video/mp4', alternativeText: null, caption: 'Demo', width: null, height: null },
  ]);
  assert.equal(JSON.stringify(media).includes('hidden'), false);
  assert.equal(JSON.stringify(media).includes('hash'), false);
});

test('public projection fails closed for private or unclassified providers', () => {
  const file = [{ provider: 'local', url: '/uploads/image.webp', mime: 'image/webp' }];
  assert.deepEqual(projectPublicMedia(file, { configuredProvider: 'local', providerIsPrivate: true }), []);
  assert.deepEqual(projectPublicMedia(file, { configuredProvider: 'local', providerIsPrivate: undefined as any }), []);
  assert.deepEqual(projectPublicMedia(file, { configuredProvider: undefined, providerIsPrivate: false }), []);
  assert.deepEqual(projectPublicMedia(file), []);
});

test('categories and products accept projected images only and all owners always have media arrays', () => {
  const files = [
    { id: 1, provider: 'local', url: '/uploads/image.webp', mime: 'image/webp' },
    { id: 2, provider: 'local', url: '/uploads/video.mp4', mime: 'video/mp4' },
  ];
  assert.deepEqual((projectCategory({ ...apparelCategory, media: files }, local) as any).media.map((item: any) => item.type), ['image']);
  const product = projectProduct({ ...apparelProduct, media: files }, definitions, local) as any;
  assert.deepEqual(product.media.map((item: any) => item.type), ['image']);
  assert.deepEqual(product.variants[0].media, []);
  assert.deepEqual(product.category.media, []);
  assert.deepEqual(projectCategory(apparelCategory) && (projectCategory(apparelCategory) as any).media, []);
});

test('variant accepts and preserves mixed image/video media order', () => {
  const variant = { ...apparelVariant, media: [
    { id: 1, provider: 'local', url: '/uploads/one.webp', mime: 'image/webp' },
    { id: 2, provider: 'local', url: '/uploads/two.mp4', mime: 'video/mp4' },
    { id: 3, provider: 'local', url: '/uploads/three.webp', mime: 'image/webp' },
  ] };
  const projected = projectVariant(variant, local) as any;
  assert.deepEqual(projected.media.map((item: any) => item.type), ['image', 'video', 'image']);
  assert.deepEqual(projected.media.map((item: any) => item.url), ['/uploads/one.webp', '/uploads/two.mp4', '/uploads/three.webp']);
});
