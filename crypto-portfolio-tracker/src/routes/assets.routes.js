import { Router } from 'express';
import * as controller from '../controllers/assets.controller.js';

const router = Router();

router.get('/stats', controller.getStats);

router.route('/')
  .get(controller.getAll)
  .post(controller.create);

router.route('/:id')
  .get(controller.getById)
  .put(controller.replace)
  .patch(controller.patch)
  .delete(controller.remove);

export default router;
