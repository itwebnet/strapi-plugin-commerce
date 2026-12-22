export default {
  register(app: any) {
    app.addMenuLink({
      to: 'plugins/commerce/category-tree',
      icon: () => null,
      intlLabel: { id: 'commerce.category-tree.label', defaultMessage: 'Category Tree' },
      Component: async () => ({ default: (await import('./pages/category-tree')).default }),
      permissions: [{ action: 'plugin::content-manager.explorer.read', subject: 'plugin::commerce.category' }],
    });
    app.customFields.register({
      name: 'attributes-editor',
      pluginId: 'commerce',
      type: 'json',
      intlLabel: { id: 'commerce.attributes.label', defaultMessage: 'Attributes' },
      intlDescription: { id: 'commerce.attributes.description', defaultMessage: 'Typed catalog characteristics' },
      components: { Input: async () => ({ default: (await import('./components/attributes-input')).AttributesInput }) },
    });
    app.customFields.register({
      name: 'allowed-values',
      pluginId: 'commerce',
      type: 'json',
      intlLabel: { id: 'commerce.allowed-values.label', defaultMessage: 'Allowed values' },
      intlDescription: { id: 'commerce.allowed-values.description', defaultMessage: 'Optional typed choices' },
      components: { Input: async () => ({ default: (await import('./components/allowed-values-input')).AllowedValuesInput }) },
    });
  },
  bootstrap() {},
};
