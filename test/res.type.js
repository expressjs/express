'use strict';

const assert = require('node:assert');
const express = require('../');
const mime = require('mime-types');
const request = require('supertest');

describe('res', function () {
  describe('.type(str)', function () {
    it('should set the Content-Type based on a filename', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.type('foo.js').end('var name = "tj";');
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/javascript; charset=utf-8')
        .end(done);
    });

    it('should default to application/octet-stream', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.type('rawr').end('var name = "tj";');
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'application/octet-stream', done);
    });

    it('should set the Content-Type with type/subtype', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.type('application/vnd.amazon.ebook')
          .end('var name = "tj";');
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'application/vnd.amazon.ebook', done);
    });

    describe('memoisation', function () {
      const contentType = mime.contentType;
      let calls;

      beforeEach(function () {
        calls = [];
        mime.contentType = function (value) {
          calls.push(value);
          return contentType(value);
        };
      });

      afterEach(function () {
        mime.contentType = contentType;
      });

      function callTwice (type, expected, times, done) {
        const app = express();

        app.use(function (req, res) {
          res.type(type).type(type).end();
        });

        request(app)
          .get('/')
          .expect('Content-Type', expected)
          .end(function (err) {
            if (err) return done(err);
            assert.strictEqual(calls.filter((value) => value === type).length, times);
            done();
          });
      }

      it('should resolve an extension once', function (done) {
        callTwice('webmanifest', 'application/manifest+json; charset=utf-8', 1, done);
      });

      it('should not keep file names', function (done) {
        callTwice('foo.webmanifest', 'application/manifest+json; charset=utf-8', 2, done);
      });

      it('should not keep types with parameters', function (done) {
        callTwice('multipart/mixed; boundary=foo', 'multipart/mixed; boundary=foo', 2, done);
      });

      it('should not keep values that are not strings', function (done) {
        callTwice(['html'], 'application/octet-stream', 2, done);
      });
    });

    describe('edge cases', function () {
      it('should handle empty string gracefully', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.type('').end('test');
        });

        request(app)
          .get('/')
          .expect('Content-Type', 'application/octet-stream')
          .end(done);
      });

      it('should handle file extension with dots', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.type('.json').end('{"test": true}');
        });

        request(app)
          .get('/')
          .expect('Content-Type', 'application/json; charset=utf-8')
          .end(done);
      });

      it('should handle multiple file extensions', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.type('file.tar.gz').end('compressed');
        });

        request(app)
          .get('/')
          .expect('Content-Type', 'application/gzip')
          .end(done);
      });

      it('should handle uppercase extensions', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.type('FILE.JSON').end('{"test": true}');
        });

        request(app)
          .get('/')
          .expect('Content-Type', 'application/json; charset=utf-8')
          .end(done);
      });

      it('should handle extension with special characters', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.type('file@test.json').end('{"test": true}');
        });

        request(app)
          .get('/')
          .expect('Content-Type', 'application/json; charset=utf-8')
          .end(done);
      });
    });
  });

  describe('.contentType(str)', function () {
    it('should be an alias of res.type()', function () {
      assert.strictEqual(express.response.contentType, express.response.type);
    });
  });
});
