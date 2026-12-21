import AppError from '../utils/AppError.js';

export default function methodNotAllowed(allowed) {
  return (req, res, next) => {
    res.set('Allow', allowed.join(', '));
    next(new AppError(405, `Method ${req.method} is not allowed for ${req.originalUrl}`));
  };
}
