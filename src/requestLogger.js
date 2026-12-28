const { randomUUID } = require('crypto');

function requestLogger(logger = console) {
  return (req, res, next) => {
    const suppliedId = req.get('x-request-id');
    const requestId = suppliedId && /^[a-zA-Z0-9._-]{1,80}$/.test(suppliedId)
      ? suppliedId
      : randomUUID();

    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    const startedAt = process.hrtime.bigint();

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const entry = {
        level: res.statusCode >= 500 ? 'error' : 'info',
        message: 'http_request',
        requestId,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2))
      };
      const write = res.statusCode >= 500 ? logger.error : logger.log;
      write.call(logger, JSON.stringify(entry));
    });

    return next();
  };
}

module.exports = { requestLogger };
