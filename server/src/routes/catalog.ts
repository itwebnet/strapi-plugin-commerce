export default {
  'content-api': {
    type: 'content-api',
    routes: [
      { method: 'GET', path: '/catalog/categories', handler: 'catalog.listCategories', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/categories/tree', handler: 'catalog.getCategoryTree', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/categories/by-slug/:slug', handler: 'catalog.getCategoryBySlug', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/categories/:documentId/products', handler: 'catalog.listCategoryProducts', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/categories/:documentId', handler: 'catalog.getCategory', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/collections', handler: 'catalog.listCollections', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/collections/by-slug/:slug', handler: 'catalog.getCollectionBySlug', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/collections/:documentId', handler: 'catalog.getCollection', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/brands', handler: 'catalog.listBrands', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/brands/by-slug/:slug', handler: 'catalog.getBrandBySlug', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/brands/:documentId/products', handler: 'catalog.listBrandProducts', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/brands/:documentId', handler: 'catalog.getBrand', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/products', handler: 'catalog.listProducts', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/products/by-slug/:slug', handler: 'catalog.getProductBySlug', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/products/:documentId', handler: 'catalog.getProduct', config: { auth: false, policies: [] } },
    ],
  },
};
