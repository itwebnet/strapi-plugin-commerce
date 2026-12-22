import { createElement } from 'react';

export default {
  register(app: any) {
    app.addMenuLink({
      to: 'plugins/commerce/category-tree',
      icon: () => createElement('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, 'aria-hidden': true },
        createElement('path', { d: 'M12 5v5M5 15v-5h14v5' }),
        createElement('rect', { x: 9, y: 1, width: 6, height: 4, rx: 1 }),
        createElement('rect', { x: 2, y: 15, width: 6, height: 6, rx: 1 }),
        createElement('rect', { x: 16, y: 15, width: 6, height: 6, rx: 1 })),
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
