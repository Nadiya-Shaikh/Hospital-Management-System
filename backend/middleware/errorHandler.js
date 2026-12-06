// Central error handler: turns Mongoose / JWT / custom errors into clean JSON messages
module.exports = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Server error';

  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  } else if (err.code === 11000) {
    status = 409;
    const keys = Object.keys(err.keyPattern || err.keyValue || {});
    message =
      keys.includes('doctor') && keys.includes('time')
        ? 'This doctor already has an appointment at that date and time'
        : `${keys.join(', ')} already exists`;
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid ${err.path}`;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON';
  }

  if (status === 500) console.error(err);
  res.status(status).json({ message });
};
