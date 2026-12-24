import { Router } from 'express';
import * as controller from '../controllers/coins.controller.js';
import methodNotAllowed from '../middleware/methodNotAllowed.js';

const router = Router();

router.route('/')
  .get(controller.getAll)
  .all(methodNotAllowed(['GET']));

export default router;
