import category from './category/schema';
import product from './product/schema';
import variant from './variant/schema';
import attributeDefinition from './attribute-definition/schema';

export default {
  category: { schema: category },
  product: { schema: product },
  variant: { schema: variant },
  'attribute-definition': { schema: attributeDefinition },
};
