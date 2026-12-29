'use strict';

// install selfsigned first:
// $ npm install selfsigned

/**
 * Module dependencies.
 */

const express = require('../../');
const https = require('node:https');

const app = module.exports = express();

app.get('/', function (req, res) {
  res.send('Hello from an HTTPS server!');
});

/* istanbul ignore next */
if (require.main === module) {
  const selfsigned = require('selfsigned');
  const attrs = [{ name: 'commonName', value: 'localhost' }];

  // self-signed certificates are only for local development,
  // in production use one from a certificate authority
  selfsigned.generate(attrs, { algorithm: 'sha256' }).then(function (pems) {
    // app.listen() creates an HTTP server, so pass
    // the app to https.createServer() instead
    https.createServer({ key: pems.private, cert: pems.cert }, app).listen(8443);
    console.log('Express started on https://localhost:8443');
  });
}
