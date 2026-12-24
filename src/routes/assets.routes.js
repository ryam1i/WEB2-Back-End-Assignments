import { Router } from 'express';
import * as controller from '../controllers/assets.controller.js';
import validateQuery from '../middleware/validateQuery.js';
import { validateFullAsset, validatePartialAsset } from '../middleware/validateAsset.js';
import methodNotAllowed from '../middleware/methodNotAllowed.js';
import validateId from '../middleware/validateId.js';

const router = Router();

router.param('id', validateId);

router.route('/stats')
  .get(controller.getStats)
  .all(methodNotAllowed(['GET']));

router.route('/')
  .get(validateQuery, controller.getAll)
  .post(validateFullAsset, controller.create)
  .all(methodNotAllowed(['GET', 'POST']));

router.route('/:id')
  .get(controller.getById)
  .put(validateFullAsset, controller.replace)
  .patch(validatePartialAsset, controller.patch)
  .delete(controller.remove)
  .all(methodNotAllowed(['GET', 'PUT', 'PATCH', 'DELETE']));

export default router;
