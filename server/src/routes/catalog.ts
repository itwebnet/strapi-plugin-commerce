export default {
  'content-api': {
    type: 'content-api',
    routes: [
      { method: 'GET', path: '/catalog/categories', handler: 'catalog.listCategories', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/products', handler: 'catalog.listProducts', config: { auth: false, policies: [] } },
      { method: 'GET', path: '/catalog/products/:documentId', handler: 'catalog.getProduct', config: { auth: false, policies: [] } },
    ],
  },
};
