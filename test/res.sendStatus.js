'use strict';

const express = require('..');
const request = require('supertest');
const utils = require('./support/utils');

describe('res', function () {
  describe('.sendStatus(statusCode)', function () {
    it('should send the status code and message as body', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.sendStatus(201);
      });

      request(app)
        .get('/')
        .expect(201, 'Created', done);
    });

    it('should work with unknown code', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.sendStatus(599);
      });

      request(app)
        .get('/')
        .expect(599, '599', done);
    });

    it('should not generate an ETag for 204', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.sendStatus(204);
      });

      request(app)
        .get('/')
        .set('If-None-Match', 'W/"a-bAsFyilMr4Ra1hIU5PyoyFRunpI"')
        .expect(utils.shouldNotHaveHeader('ETag'))
        .expect(204, '', done);
    });

    it('should not generate an ETag for 205', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.sendStatus(205);
      });

      request(app)
        .get('/')
        .set('If-None-Match', 'W/"d-yL62EER5Ke7tFugRpssh46aJ7As"')
        .expect(utils.shouldNotHaveHeader('ETag'))
        .expect('Content-Length', '0')
        .expect(205, '', done);
    });

    it('should not generate an ETag for 304', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.sendStatus(304);
      });

      request(app)
        .get('/')
        .expect(utils.shouldNotHaveHeader('ETag'))
        .expect(304, '', done);
    });

    it('should raise error for invalid status code', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.sendStatus(undefined).end();
      });

      request(app)
        .get('/')
        .expect(500, /TypeError: Invalid status code/, done);
    });
  });
});
