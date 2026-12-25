import assert from 'node:assert/strict';
import test from 'node:test';
import * as reservation from '../../server/src/services/catalog-slug-reservation';
import productSchema from '../../server/src/content-types/product/schema';

test('Product schema uses an optional native UID targeting name and Product maps into the shared slug namespace', () => {
  assert.deepEqual((productSchema as any).attributes.slug, { type: 'uid', targetField: 'name', maxLength: 255 });
  assert.equal((reservation as any).slugEntityType('plugin::commerce.product'), 'product');
});

test('Product draft slug generation is name-derived, stable on rename, and Product-wide unique', async () => {
  let generated = 0;
  const rows = [{ documentId: 'other-product', slug: 'synthetic-shirt' }];
  const fake: any = {
    documents: (uid: string) => ({
      findOne: async () => uid.endsWith('.product') ? { documentId: 'prod-shirt', name: '', slug: null } : undefined,
      findMany: async ({ status }: any) => rows.map((row) => ({ ...row, status })),
    }),
    plugin: () => ({ service: () => ({ generateUIDField: async ({ data }: any) => {
      generated += 1;
      return data.name.toLowerCase().replaceAll(' ', '-');
    } }) }),
    db: { query: () => ({ findOne: async () => undefined }) },
  };
  const data: Record<string, any> = { name: 'Synthetic Shirt' };
  await (reservation as any).prepareCatalogSlugInput(fake, 'plugin::commerce.product', 'prod-shirt', data);
  assert.equal(data.slug, 'synthetic-shirt-1');
  assert.equal(generated, 1);

  fake.documents = () => ({ findOne: async () => ({ documentId: 'prod-shirt', name: 'Synthetic Shirt', slug: 'manual-shirt' }), findMany: async () => [] });
  const rename: Record<string, any> = { name: 'Renamed Shirt' };
  await (reservation as any).prepareCatalogSlugInput(fake, 'plugin::commerce.product', 'prod-shirt', rename);
  assert.equal(rename.slug, 'manual-shirt');
});

test('Product manual slug edits are retained and published history remains owned by the Product documentId', async () => {
  const rows: any[] = [];
  const reservations: any[] = [];
  const fake: any = {
    documents: () => ({ findOne: async () => ({ documentId: 'prod-a', name: 'Old Name', slug: 'old-name' }), findMany: async () => rows }),
    db: { query: () => ({
      findOne: async ({ where }: any) => reservations.find((row) => row.entityType === where.entityType && row.slugKey === where.slugKey),
      create: async ({ data }: any) => { reservations.push(data); return data; },
    }) },
  };
  const edit = { slug: 'manual-address' };
  await (reservation as any).prepareCatalogSlugInput(fake, 'plugin::commerce.product', 'prod-a', edit);
  assert.equal(edit.slug, 'manual-address');
  await (reservation as any).reserveCatalogSlug(fake, 'product', 'Old-Name', 'prod-a');
  await (reservation as any).reserveCatalogSlug(fake, 'product', 'old-name', 'prod-a');
  assert.equal(reservations.length, 1);
  await assert.rejects((reservation as any).reserveCatalogSlug(fake, 'product', 'OLD-NAME', 'prod-b'),
    (error: any) => error.code === 'CATALOG_SLUG_CONFLICT');

  fake.documents = () => ({ findOne: async () => ({ documentId: 'prod-a', name: 'Old Name', slug: 'old-name' }),
    findMany: async () => [{ documentId: 'prod-a', slug: 'old-name' }] });
  await assert.rejects((reservation as any).prepareCatalogSlugInput(fake, 'plugin::commerce.product', 'prod-a', {}, true),
    (error: any) => error.code === 'CATALOG_SLUG_CONFLICT');
  const cloneEdit = { slug: 'new-owner-address' };
  await (reservation as any).prepareCatalogSlugInput(fake, 'plugin::commerce.product', 'prod-a', cloneEdit, true);
  assert.equal(cloneEdit.slug, 'new-owner-address');
});

test('reservation model has the private ownership columns and a type-scoped unique key', () => {
  assert.equal(reservation.slugReservationModel.tableName, 'commerce_slug_reservations');
  assert.deepEqual(reservation.slugReservationModel.indexes, [{
    name: 'commerce_slug_reservations_type_key_unique',
    columns: ['entity_type', 'slug_key'],
    type: 'unique',
  }]);
  assert.deepEqual(Object.keys(reservation.slugReservationModel.attributes), ['id', 'entityType', 'slugKey', 'ownerDocumentId']);
});

test('missing slugs allocate in deterministic order and let same-document draft/published rows share a key', () => {
  const allocate = (reservation as any).allocateSlugCandidates;
  assert.equal(typeof allocate, 'function');
  const result = allocate([
    { entityType: 'category', ownerDocumentId: 'z', physicalId: 3, locale: 'en', status: 'published', candidateSlug: 'coat' },
    { entityType: 'category', ownerDocumentId: 'a', physicalId: 2, locale: 'en', status: 'draft', candidateSlug: 'coat' },
    { entityType: 'category', ownerDocumentId: 'a', physicalId: 1, locale: 'en', status: 'published', candidateSlug: 'coat' },
  ], [{ entityType: 'category', ownerDocumentId: 'occupied', slug: 'coat' }]);
  assert.deepEqual(result, [
    { entityType: 'category', physicalId: 2, slug: 'coat-1' },
    { entityType: 'category', physicalId: 1, slug: 'coat-1' },
    { entityType: 'category', physicalId: 3, slug: 'coat-2' },
  ]);
});

test('existing values and reservations are preserved while candidates receive bounded numeric suffixes', () => {
  const allocate = (reservation as any).allocateSlugCandidates;
  assert.equal(typeof allocate, 'function');
  const result = allocate([
    { entityType: 'collection', ownerDocumentId: 'new', physicalId: 4, status: 'draft', candidateSlug: 'line' },
    { entityType: 'collection', ownerDocumentId: 'blank', physicalId: 5, status: 'draft', candidateSlug: '   ' },
  ], [
    { entityType: 'collection', ownerDocumentId: 'one', slug: 'line' },
    { entityType: 'collection', ownerDocumentId: 'two', slug: 'line-1' },
    { entityType: 'brand', ownerDocumentId: 'other-type', slug: 'line' },
  ]);
  assert.deepEqual(result, [{ entityType: 'collection', physicalId: 4, slug: 'line-2' }]);
  const long = allocate([{ entityType: 'category', ownerDocumentId: 'new', physicalId: 6, status: 'draft', candidateSlug: 'x'.repeat(255) }], [
    { entityType: 'category', ownerDocumentId: 'other', slug: 'x'.repeat(255) },
  ]);
  assert.equal(long[0].slug.length, 255);
  assert.match(long[0].slug, /-1$/);
});

test('same normalized key is independent by entity type and canonical Unicode/case form', () => {
  const allocate = (reservation as any).allocateSlugCandidates;
  assert.equal(typeof allocate, 'function');
  const result = allocate([{ entityType: 'brand', ownerDocumentId: 'new', physicalId: 1, status: 'published', candidateSlug: 'ＳPORT' }], [
    { entityType: 'category', ownerDocumentId: 'category-owner', slug: 'sport' },
  ]);
  assert.deepEqual(result, [{ entityType: 'brand', physicalId: 1, slug: 'ＳPORT' }]);
});

test('draft slug checks allow same-document versions but reject another owner and permanent history', async () => {
  const rows = [
    { documentId: 'owner-a', slug: 'winter-coat' },
    { documentId: 'owner-a', slug: 'winter-coat' },
  ];
  const reservations = [{ entityType: 'category', slugKey: 'old-coat', ownerDocumentId: 'owner-a' }];
  const fake: any = {
    documents: (uid: string) => ({ findMany: async ({ status }: any) => { assert.match(uid, /category$/); return rows.map((row) => ({ ...row, status })); } }),
    db: { query: () => ({ findOne: async ({ where }: any) => reservations.find((row) => row.entityType === where.entityType && row.slugKey === where.slugKey) }) },
  };
  await (reservation as any).assertCatalogSlugAvailable(fake, 'category', 'Winter-Coat', 'owner-a');
  await assert.rejects((reservation as any).assertCatalogSlugAvailable(fake, 'category', 'winter-coat', 'owner-b'),
    (error: any) => error.code === 'CATALOG_SLUG_CONFLICT');
  await assert.rejects((reservation as any).assertCatalogSlugAvailable(fake, 'category', 'old-coat', 'owner-b'),
    (error: any) => error.code === 'CATALOG_SLUG_CONFLICT');
});

test('first name-bearing draft write uses native UID generation and established slugs remain stable on rename', async () => {
  let generated = 0;
  const fake: any = {
    documents: () => ({ findOne: async () => ({ documentId: 'owner-a', name: 'Old Name', slug: 'stable-slug' }), findMany: async () => [] }),
    plugin: () => ({ service: () => ({ generateUIDField: async ({ data }: any) => { generated += 1; return data.name.toLowerCase().replaceAll(' ', '-'); } }) }),
    db: { query: () => ({ findOne: async () => undefined }) },
  };
  const rename: Record<string, any> = { name: 'Renamed' };
  await (reservation as any).prepareCatalogSlugInput(fake, 'plugin::commerce.category', 'owner-a', rename);
  assert.equal(rename.slug, 'stable-slug');
  const cleared: Record<string, any> = { slug: null };
  await (reservation as any).prepareCatalogSlugInput(fake, 'plugin::commerce.category', 'owner-a', cleared);
  assert.equal(cleared.slug, 'stable-slug');
  assert.equal(generated, 0);

  fake.documents = () => ({ findOne: async () => ({ documentId: 'owner-b', name: '', slug: null }), findMany: async () => [] });
  const firstName: Record<string, any> = { name: 'New Item' };
  await (reservation as any).prepareCatalogSlugInput(fake, 'plugin::commerce.collection', 'owner-b', firstName);
  assert.equal(firstName.slug, 'new-item');
  assert.equal(generated, 1);
});

test('automatically generated candidates receive the first free normalized numeric suffix', async () => {
  const fake: any = {
    documents: () => ({ findMany: async () => [{ documentId: 'published-owner', slug: 'new-item' }, { documentId: 'suffix-owner', slug: 'new-item-1' }] }),
    db: { query: () => ({ findOne: async () => undefined }) },
  };
  const value = await (reservation as any).allocateGeneratedCatalogSlug(fake, 'collection', 'new-item', 'new-owner');
  assert.equal(value, 'new-item-2');
});

test('clone treats the source slug as occupied and permits a distinct explicit slug', async () => {
  const source = { documentId: 'source', name: 'Source', slug: 'source-slug' };
  const fake: any = {
    documents: () => ({ findOne: async () => source, findMany: async () => [source] }),
    db: { query: () => ({ findOne: async () => undefined }) },
  };
  await assert.rejects(reservation.prepareCatalogSlugInput(fake, 'plugin::commerce.collection', 'source', {}, true),
    reservation.CatalogSlugReservationConflict);
  await assert.rejects(reservation.prepareCatalogSlugInput(fake, 'plugin::commerce.collection', 'source', { slug: 'source-slug' }, true),
    reservation.CatalogSlugReservationConflict);
  const data = { slug: 'new-slug' };
  await reservation.prepareCatalogSlugInput(fake, 'plugin::commerce.collection', 'source', data, true);
  assert.equal(data.slug, 'new-slug');
});
