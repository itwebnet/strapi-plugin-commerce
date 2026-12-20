import register from './register';
import contentTypes from './content-types';
import routes from './routes/catalog';
import catalog from './controllers/catalog';

export default {
  register,
  controllers: { catalog },
  routes,
  contentTypes,
};
