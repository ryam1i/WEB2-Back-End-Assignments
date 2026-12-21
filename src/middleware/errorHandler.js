const TITLES = {
  400: 'Bad Request',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  413: 'Payload Too Large',
  500: 'Internal Server Error',
};

export default function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let status = err.status || err.statusCode || 500;
  if (status < 400 || status > 599) {
    status = 500;
  }

  const body = {};

  if (status === 500) {
    console.error(`[${req.id}]`, err);
    body.error = TITLES[500];
    body.message = 'Something went wrong on the server';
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
