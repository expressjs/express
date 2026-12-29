'use strict';

const app = require('../../examples/view-constructor');
const express = require('../..');
const http = require('node:http');
const https = require('node:https');
const request = require('supertest');

describe('view-constructor', function () {
  const httpsRequest = https.request;
  let github;
  let server;

  // send the requests for GitHub to a local server
  beforeEach(function (done) {
    github = express();
    server = github.listen(0, done);
    https.request = function (opts, callback) {
      return http.request({ port: server.address().port, path: opts.path }, callback);
    };
  });

  afterEach(function (done) {
    https.request = httpsRequest;
    server.close(done);
  });

  it('should render the remote template', function (done) {
    github.get('/expressjs/express/master/examples/markdown/views/index.md', function (req, res) {
      res.send('# {title}');
    });

    request(app)
      .get('/')
      .expect(200, /<h1[^>]*>Example<\/h1>/, done);
  });

  it('should respond with an error when the template is missing', function (done) {
    request(app)
      .get('/')
      .expect(500, /Failed to fetch/, done);
  });

  it('should respond with an error when the request fails', function (done) {
    github.use(function (req) {
      req.socket.destroy();
    });

    request(app)
      .get('/')
      .expect(500, /socket hang up/, done);
  });
});
