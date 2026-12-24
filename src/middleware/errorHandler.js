const TITLES = {
  400: 'Bad Request',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  413: 'Payload Too Large',
  500: 'Internal Server Error',
};

// PostgreSQL error codes (err.code) that the client can cause.
const DATABASE_ERRORS = {
  '23505': { status: 409, message: 'A record with the same unique value already exists' },
  '23503': { status: 400, message: 'The selected coin does not exist' },
};

export default function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const dbError = typeof err.code === 'string' ? DATABASE_ERRORS[err.code] : undefined;

  if (dbError) {
    console.error(`[${req.id}] Database error ${err.code}: ${err.detail || err.message}`);
  }

  let status = dbError ? dbError.status : err.status || err.statusCode || 500;
  if (status < 400 || status > 599) {
    status = 500;
  }

  const body = {};

  if (status === 500) {
    console.error(`[${req.id}]`, err);
    body.error = TITLES[500];
    body.message = 'Something went wrong on the server';
  } else if (dbError) {
    body.error = TITLES[status];
    body.message = dbError.message;
  } else if (err.details) {
    body.error = 'Validation failed';
    body.details = err.details;
  } else {
    body.error = TITLES[status] || 'Error';
    body.message = err.type === 'entity.parse.failed' ? 'Request body is not valid JSON' : err.message;
  }

  body.requestId = req.id;
  res.status(status).json(body);
}
