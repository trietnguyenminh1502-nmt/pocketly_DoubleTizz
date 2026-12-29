import express from 'express';
import path from 'node:path';

export function serveClient(directory) {
  const router = express.Router();
  router.use(express.static(directory));
  router.get('*', (req, res, next) => {
    if (/^\/(api|uploads)(\/|$)/.test(req.path) || !req.accepts('html')) return next();
    res.sendFile(path.join(directory, 'index.html'));
  });
  return router;
}
