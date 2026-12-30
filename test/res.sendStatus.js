'use strict';

const assert = require('node:assert');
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
        .expect(utils.shouldNotHaveHeader('Content-Type'))
        .expect(utils.shouldNotHaveHeader('Content-Length'))
        .expect(304, '', done);
    });

    it('should not invoke custom etag function for 304', function (done) {
      const app = express();
      let called = false;

      app.set('etag', function () {
        called = true;
        return '"custom"';
      });

      app.use(function (req, res) {
        res.sendStatus(304);
      });

      request(app)
        .get('/')
        .expect(utils.shouldNotHaveHeader('ETag'))
        .expect(304, '', function (err) {
          if (err) return done(err);
          assert.strictEqual(called, false);
          done();
        });
    });

    it('should not generate an ETag for 304 on HEAD', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.sendStatus(304);
      });

      request(app)
        .head('/')
        .expect(utils.shouldNotHaveHeader('ETag'))
        .expect(utils.shouldNotHaveHeader('Content-Type'))
        .expect(utils.shouldNotHaveHeader('Content-Length'))
        .expect(304, done);
    });

    it('should preserve manually set ETag for 304', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.set('ETag', '"custom"').sendStatus(304);
      });

      request(app)
        .get('/')
        .expect('ETag', '"custom"')
        .expect(utils.shouldNotHaveHeader('Content-Type'))
        .expect(utils.shouldNotHaveHeader('Content-Length'))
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
