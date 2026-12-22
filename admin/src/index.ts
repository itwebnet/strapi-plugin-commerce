import { CategoryHierarchyAction } from './pages/category-tree';

export default {
  register(app: any) {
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
  bootstrap(app: any) {
    app.getPlugin('content-manager').injectComponent('listView', 'actions', {
      name: 'commerce-category-hierarchy',
      Component: CategoryHierarchyAction,
    });
  },
};
