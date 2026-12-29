'use strict';

const after = require('after');
const assert = require('node:assert');
const AsyncLocalStorage = require('node:async_hooks').AsyncLocalStorage;
const { Buffer } = require('node:buffer');

const express = require('..');
const path = require('node:path');
const request = require('supertest');
const utils = require('./support/utils');

const FIXTURES_PATH = path.join(__dirname, 'fixtures');

describe('res', function () {
  describe('.download(path)', function () {
    it('should transfer as an attachment', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.download('test/fixtures/user.html');
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/html; charset=utf-8')
        .expect('Content-Disposition', 'attachment; filename=user.html')
        .expect(200, '<p>{{user.name}}</p>', done);
    });

    it('should accept range requests', function (done) {
      const app = express();

      app.get('/', function (req, res) {
        res.download('test/fixtures/user.html');
      });

      request(app)
        .get('/')
        .expect('Accept-Ranges', 'bytes')
        .expect(200, '<p>{{user.name}}</p>', done);
    });

    it('should respond with requested byte range', function (done) {
      const app = express();

      app.get('/', function (req, res) {
        res.download('test/fixtures/user.html');
      });

      request(app)
        .get('/')
        .set('Range', 'bytes=0-2')
        .expect('Content-Range', 'bytes 0-2/20')
        .expect(206, '<p>', done);
    });
  });

  describe('.download(path, filename)', function () {
    it('should provide an alternate filename', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.download('test/fixtures/user.html', 'document');
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/html; charset=utf-8')
        .expect('Content-Disposition', 'attachment; filename=document')
        .expect(200, done);
    });
  });

  describe('.download(path, fn)', function () {
    it('should invoke the callback', function (done) {
      const app = express();
      const cb = after(2, done);

      app.use(function (req, res) {
        res.download('test/fixtures/user.html', cb);
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/html; charset=utf-8')
        .expect('Content-Disposition', 'attachment; filename=user.html')
        .expect(200, cb);
    });

    describe('async local storage', function () {
      it('should persist store', function (done) {
        const app = express();
        const cb = after(2, done);
        const store = { foo: 'bar' };

        app.use(function (req, res, next) {
          req.asyncLocalStorage = new AsyncLocalStorage();
          req.asyncLocalStorage.run(store, next);
        });

        app.use(function (req, res) {
          res.download('test/fixtures/name.txt', function (err) {
            if (err) return cb(err);

            const local = req.asyncLocalStorage.getStore();

            assert.strictEqual(local.foo, 'bar');
            cb();
          });
        });

        request(app)
          .get('/')
          .expect('Content-Type', 'text/plain; charset=utf-8')
          .expect('Content-Disposition', 'attachment; filename=name.txt')
          .expect(200, 'tobi', cb);
      });

      it('should persist store on error', function (done) {
        const app = express();
        const store = { foo: 'bar' };

        app.use(function (req, res, next) {
          req.asyncLocalStorage = new AsyncLocalStorage();
          req.asyncLocalStorage.run(store, next);
        });

        app.use(function (req, res) {
          res.download('test/fixtures/does-not-exist', function (err) {
            const local = req.asyncLocalStorage.getStore();

            if (local) {
              res.setHeader('x-store-foo', String(local.foo));
            }

            res.send(err ? 'got ' + err.status + ' error' : 'no error');
          });
        });

        request(app)
          .get('/')
          .expect(200)
          .expect('x-store-foo', 'bar')
          .expect('got 404 error')
          .end(done);
      });
    });
  });

  describe('.download(path, options)', function () {
    it('should allow options to res.sendFile()', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.download('test/fixtures/.name', {
          dotfiles: 'allow',
          maxAge: '4h'
        });
      });

      request(app)
        .get('/')
        .expect(200)
        .expect('Content-Disposition', 'attachment; filename=.name')
        .expect('Cache-Control', 'public, max-age=14400')
        .expect(utils.shouldHaveBody(Buffer.from('tobi')))
        .end(done);
    });

    it('should ignore null as third argument when options are passed', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.download('test/fixtures/.name', {
          dotfiles: 'allow',
          maxAge: '4h'
        }, null);
      });

      request(app)
        .get('/')
        .expect(200)
        .expect('Content-Disposition', 'attachment; filename=.name')
        .expect('Cache-Control', 'public, max-age=14400')
        .expect(utils.shouldHaveBody(Buffer.from('tobi')))
        .end(done);
    });

    it('should allow null filename and null options', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.download('test/fixtures/user.html', null, null);
      });

      request(app)
        .get('/')
        .expect(200)
        .expect('Content-Disposition', 'attachment; filename=user.html')
        .expect('<p>{{user.name}}</p>', done);
    });

    it('should invoke callback when options are passed with null as third argument', function (done) {
      const app = express();
      const cb = after(2, done);

      app.use(function (req, res) {
        res.download('test/fixtures/user.html', {}, null, cb);
      });

      request(app)
        .get('/')
        .expect(200)
        .expect('Content-Disposition', 'attachment; filename=user.html')
        .expect('<p>{{user.name}}</p>', cb);
    });

    describe('with "headers" option', function () {
      it('should set headers on response', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.download('test/fixtures/user.html', {
            headers: {
              'X-Foo': 'Bar',
              'X-Bar': 'Foo'
            }
          });
        });

        request(app)
          .get('/')
          .expect(200)
          .expect('X-Foo', 'Bar')
          .expect('X-Bar', 'Foo')
          .end(done);
      });

      it('should use last header when duplicated', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.download('test/fixtures/user.html', {
            headers: {
              'X-Foo': 'Bar',
              'x-foo': 'bar'
            }
          });
        });

        request(app)
          .get('/')
          .expect(200)
          .expect('X-Foo', 'bar')
          .end(done);
      });

      it('should override Content-Type', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.download('test/fixtures/user.html', {
            headers: {
              'Content-Type': 'text/x-custom'
            }
          });
        });

        request(app)
          .get('/')
          .expect(200)
          .expect('Content-Type', 'text/x-custom')
          .end(done);
      });

      it('should not set headers on 404', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.download('test/fixtures/does-not-exist', {
            headers: {
              'X-Foo': 'Bar'
            }
          });
        });

        request(app)
          .get('/')
          .expect(404)
          .expect(utils.shouldNotHaveHeader('X-Foo'))
          .end(done);
      });

      describe('when headers contains Content-Disposition', function () {
        it('should be ignored', function (done) {
          const app = express();

          app.use(function (req, res) {
            res.download('test/fixtures/user.html', {
              headers: {
                'Content-Disposition': 'inline'
              }
            });
          });

          request(app)
            .get('/')
            .expect(200)
            .expect('Content-Disposition', 'attachment; filename=user.html')
            .end(done);
        });

        it('should be ignored case-insensitively', function (done) {
          const app = express();

          app.use(function (req, res) {
            res.download('test/fixtures/user.html', {
              headers: {
                'content-disposition': 'inline'
              }
            });
          });

          request(app)
            .get('/')
            .expect(200)
            .expect('Content-Disposition', 'attachment; filename=user.html')
            .end(done);
        });
      });
    });

    describe('with "root" option', function () {
      it('should allow relative path', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.download('name.txt', {
            root: FIXTURES_PATH
          });
        });

        request(app)
          .get('/')
          .expect(200)
          .expect('Content-Disposition', 'attachment; filename=name.txt')
          .expect(utils.shouldHaveBody(Buffer.from('tobi')))
          .end(done);
      });

      it('should allow up within root', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.download('fake/../name.txt', {
            root: FIXTURES_PATH
          });
        });

        request(app)
          .get('/')
          .expect(200)
          .expect('Content-Disposition', 'attachment; filename=name.txt')
          .expect(utils.shouldHaveBody(Buffer.from('tobi')))
          .end(done);
      });

      it('should reject up outside root', function (done) {
        const app = express();

        app.use(function (req, res) {
          const p = '..' + path.sep +
            path.relative(path.dirname(FIXTURES_PATH), path.join(FIXTURES_PATH, 'name.txt'));

          res.download(p, {
            root: FIXTURES_PATH
          });
        });

        request(app)
          .get('/')
          .expect(403)
          .expect(utils.shouldNotHaveHeader('Content-Disposition'))
          .end(done);
      });

      it('should reject reading outside root', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.download('../name.txt', {
            root: FIXTURES_PATH
          });
        });

        request(app)
          .get('/')
          .expect(403)
          .expect(utils.shouldNotHaveHeader('Content-Disposition'))
          .end(done);
      });
    });
  });

  describe('.download(path, filename, fn)', function () {
    it('should invoke the callback', function (done) {
      const app = express();
      const cb = after(2, done);

      app.use(function (req, res) {
        res.download('test/fixtures/user.html', 'document', cb);
      });

      request(app)
        .get('/')
        .expect('Content-Type', 'text/html; charset=utf-8')
        .expect('Content-Disposition', 'attachment; filename=document')
        .expect(200, cb);
    });
  });

  describe('.download(path, filename, options, fn)', function () {
    it('should invoke the callback', function (done) {
      const app = express();
      const cb = after(2, done);
      const options = {};

      app.use(function (req, res) {
        res.download('test/fixtures/user.html', 'document', options, cb);
      });

      request(app)
        .get('/')
        .expect(200)
        .expect('Content-Type', 'text/html; charset=utf-8')
        .expect('Content-Disposition', 'attachment; filename=document')
        .end(cb);
    });

    it('should allow options to res.sendFile()', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.download('test/fixtures/.name', 'document', {
          dotfiles: 'allow',
          maxAge: '4h'
        });
      });

      request(app)
        .get('/')
        .expect(200)
        .expect('Content-Disposition', 'attachment; filename=document')
        .expect('Cache-Control', 'public, max-age=14400')
        .expect(utils.shouldHaveBody(Buffer.from('tobi')))
        .end(done);
    });

    describe('when options.headers contains Content-Disposition', function () {
      it('should be ignored', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.download('test/fixtures/user.html', 'document', {
            headers: {
              'Content-Type': 'text/x-custom',
              'Content-Disposition': 'inline'
            }
          });
        });

        request(app)
          .get('/')
          .expect(200)
          .expect('Content-Type', 'text/x-custom')
          .expect('Content-Disposition', 'attachment; filename=document')
          .end(done);
      });

      it('should be ignored case-insensitively', function (done) {
        const app = express();

        app.use(function (req, res) {
          res.download('test/fixtures/user.html', 'document', {
            headers: {
              'content-type': 'text/x-custom',
              'content-disposition': 'inline'
            }
          });
        });

        request(app)
          .get('/')
          .expect(200)
          .expect('Content-Type', 'text/x-custom')
          .expect('Content-Disposition', 'attachment; filename=document')
          .end(done);
      });
    });
  });

  describe('on failure', function () {
    it('should invoke the callback', function (done) {
      const app = express();

      app.use(function (req, res, next) {
        res.download('test/fixtures/foobar.html', function (err) {
          if (!err) return next(new Error('expected error'));
          res.send('got ' + err.status + ' ' + err.code);
        });
      });

      request(app)
        .get('/')
        .expect(200, 'got 404 ENOENT', done);
    });

    it('should remove Content-Disposition', function (done) {
      const app = express();

      app.use(function (req, res, next) {
        res.download('test/fixtures/foobar.html', function (err) {
          if (!err) return next(new Error('expected error'));
          res.end('failed');
        });
      });

      request(app)
        .get('/')
        .expect(utils.shouldNotHaveHeader('Content-Disposition'))
        .expect(200, 'failed', done);
    });
  });

  describe('on empty path', function () {
    it('should error when path is empty string', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.download('');
      });

      request(app)
        .get('/')
        .expect(500, /TypeError: path argument is required to res\.sendFile/, done);
    });

    it('should error when path is empty string with filename', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.download('', 'report.pdf');
      });

      request(app)
        .get('/')
        .expect(500, /TypeError: path argument is required to res\.sendFile/, done);
    });

    it('should error when path is empty string with root option', function (done) {
      const app = express();

      app.use(function (req, res) {
        res.download('', { root: FIXTURES_PATH });
      });

      request(app)
        .get('/')
        .expect(500, /TypeError: path argument is required to res\.sendFile/, done);
    });
  });
});
