import AppError from '../utils/AppError.js';
import { MAX_ID } from '../config/query.js';

// Used with router.param('id', validateId): runs for every route that has :id.
export default function validateId(req, res, next, value) {
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > MAX_ID) {
    return next(new AppError(400, `ID must be a whole number from 1 to ${MAX_ID}`));
  }

  req.params.id = Number(value);
  next();
}
