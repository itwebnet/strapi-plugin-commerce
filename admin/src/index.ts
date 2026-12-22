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
    app.customFields.register({
      name: 'category-parent-selector',
      pluginId: 'commerce',
      type: 'string',
      intlLabel: { id: 'commerce.category-parent-selector.label', defaultMessage: 'Parent category' },
      intlDescription: { id: 'commerce.category-parent-selector.description', defaultMessage: 'Choose a parent category by its hierarchy path' },
      components: { Input: async () => ({ default: (await import('./components/category-parent-selector')).CategoryParentSelector }) },
    });
  },
  bootstrap(app: any) {
    app.getPlugin('content-manager').injectComponent('listView', 'actions', {
      name: 'commerce-category-hierarchy',
      Component: CategoryHierarchyAction,
    });
  },
};
