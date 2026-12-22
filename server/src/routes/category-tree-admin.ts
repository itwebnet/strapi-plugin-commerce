export default {
  admin: {
    type: 'admin',
    routes: [
      { method: 'GET', path: '/category-tree', handler: 'category-tree-admin.find', config: {
        policies: ['admin::isAuthenticatedAdmin', { name: 'plugin::content-manager.hasPermissions', config: { actions: ['plugin::content-manager.explorer.read'] } }],
      } },
      { method: 'PUT', path: '/category-tree/placement', handler: 'category-tree-admin.place', config: {
        policies: ['admin::isAuthenticatedAdmin', { name: 'plugin::content-manager.hasPermissions', config: { actions: ['plugin::content-manager.explorer.update'] } }],
      } },
    ],
  },
};
