'use strict';

const after = require('after');
const assert = require('node:assert');
const express = require('..');
const request = require('supertest');

describe('app', function () {
  it('should emit "mount" when mounted', function (done) {
    const blog = express();
    const app = express();

    blog.on('mount', function (arg) {
      assert.strictEqual(arg, app);
      done();
    });

    app.use(blog);
  });

  describe('.use(app)', function () {
    it('should mount the app', function (done) {
      const blog = express();
      const app = express();

      blog.get('/blog', function (req, res) {
        res.end('blog');
      });

      app.use(blog);

      request(app)
        .get('/blog')
        .expect('blog', done);
    });

    it('should not throw when headers are already sent', function (done) {
      const blog = express();
      const app = express();

      app.use(function (req, res, next) {
        res.flushHeaders();
        next();
      });

      blog.get('/blog', function (req, res) {
        res.end('blog');
      });

      app.use(blog);

      request(app)
        .get('/blog')
        .expect(200, 'blog', done);
    });

    it('should support mount-points', function (done) {
      const blog = express();
      const forum = express();
      const app = express();
      const cb = after(2, done);

      blog.get('/', function (req, res) {
        res.end('blog');
      });

      forum.get('/', function (req, res) {
        res.end('forum');
      });

      app.use('/blog', blog);
      app.use('/forum', forum);

      request(app)
        .get('/blog')
        .expect(200, 'blog', cb);

      request(app)
        .get('/forum')
        .expect(200, 'forum', cb);
    });

    it('should set the child\'s .parent', function () {
      const blog = express();
      const app = express();

      app.use('/blog', blog);
      assert.strictEqual(blog.parent, app);
    });

    it('should support dynamic routes', function (done) {
      const blog = express();
      const app = express();

      blog.get('/', function (req, res) {
        res.end('success');
      });

      app.use('/post/:article', blog);

      request(app)
        .get('/post/once-upon-a-time')
        .expect('success', done);
    });

    it('should support mounted app anywhere', function (done) {
      const cb = after(3, done);
      const blog = express();
      const other = express();
      const app = express();

      function fn1 (req, res, next) {
        res.setHeader('x-fn-1', 'hit');
        next();
      }

      function fn2 (req, res, next) {
        res.setHeader('x-fn-2', 'hit');
        next();
      }

      blog.get('/', function (req, res) {
        res.end('success');
      });

      blog.once('mount', function (parent) {
        assert.strictEqual(parent, app);
        cb();
      });
      other.once('mount', function (parent) {
        assert.strictEqual(parent, app);
        cb();
      });

      app.use('/post/:article', fn1, other, fn2, blog);

      request(app)
        .get('/post/once-upon-a-time')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('success', cb);
    });
  });

  describe('.use(middleware)', function () {
    it('should accept multiple arguments', function (done) {
      const app = express();

      function fn1 (req, res, next) {
        res.setHeader('x-fn-1', 'hit');
        next();
      }

      function fn2 (req, res, next) {
        res.setHeader('x-fn-2', 'hit');
        next();
      }

      app.use(fn1, fn2, function fn3 (req, res) {
        res.setHeader('x-fn-3', 'hit');
        res.end();
      });

      request(app)
        .get('/')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('x-fn-3', 'hit')
        .expect(200, done);
    });

    it('should invoke middleware for all requests', function (done) {
      const app = express();
      const cb = after(3, done);

      app.use(function (req, res) {
        res.send('saw ' + req.method + ' ' + req.url);
      });

      request(app)
        .get('/')
        .expect(200, 'saw GET /', cb);

      request(app)
        .options('/')
        .expect(200, 'saw OPTIONS /', cb);

      request(app)
        .post('/foo')
        .expect(200, 'saw POST /foo', cb);
    });

    it('should accept array of middleware', function (done) {
      const app = express();

      function fn1 (req, res, next) {
        res.setHeader('x-fn-1', 'hit');
        next();
      }

      function fn2 (req, res, next) {
        res.setHeader('x-fn-2', 'hit');
        next();
      }

      function fn3 (req, res, next) {
        res.setHeader('x-fn-3', 'hit');
        res.end();
      }

      app.use([fn1, fn2, fn3]);

      request(app)
        .get('/')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('x-fn-3', 'hit')
        .expect(200, done);
    });

    it('should accept multiple arrays of middleware', function (done) {
      const app = express();

      function fn1 (req, res, next) {
        res.setHeader('x-fn-1', 'hit');
        next();
      }

      function fn2 (req, res, next) {
        res.setHeader('x-fn-2', 'hit');
        next();
      }

      function fn3 (req, res, next) {
        res.setHeader('x-fn-3', 'hit');
        res.end();
      }

      app.use([fn1, fn2], [fn3]);

      request(app)
        .get('/')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('x-fn-3', 'hit')
        .expect(200, done);
    });

    it('should accept nested arrays of middleware', function (done) {
      const app = express();

      function fn1 (req, res, next) {
        res.setHeader('x-fn-1', 'hit');
        next();
      }

      function fn2 (req, res, next) {
        res.setHeader('x-fn-2', 'hit');
        next();
      }

      function fn3 (req, res, next) {
        res.setHeader('x-fn-3', 'hit');
        res.end();
      }

      app.use([[fn1], fn2], [fn3]);

      request(app)
        .get('/')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('x-fn-3', 'hit')
        .expect(200, done);
    });
  });

  describe('.use(path, middleware)', function () {
    it('should require middleware', function () {
      const app = express();
      assert.throws(function () { app.use('/'); }, /^TypeError: app\.use\(\) requires a middleware function$/);
    });

    it('should reject string as middleware', function () {
      const app = express();
      assert.throws(function () { app.use('/', 'foo'); }, /argument handler must be a function/);
    });

    it('should reject number as middleware', function () {
      const app = express();
      assert.throws(function () { app.use('/', 42); }, /argument handler must be a function/);
    });

    it('should reject null as middleware', function () {
      const app = express();
      assert.throws(function () { app.use('/', null); }, /argument handler must be a function/);
    });

    it('should reject Date as middleware', function () {
      const app = express();
      assert.throws(function () { app.use('/', new Date()); }, /argument handler must be a function/);
    });

    it('should strip path from req.url', function (done) {
      const app = express();

      app.use('/foo', function (req, res) {
        res.send('saw ' + req.method + ' ' + req.url);
      });

      request(app)
        .get('/foo/bar')
        .expect(200, 'saw GET /bar', done);
    });

    it('should accept multiple arguments', function (done) {
      const app = express();

      function fn1 (req, res, next) {
        res.setHeader('x-fn-1', 'hit');
        next();
      }

      function fn2 (req, res, next) {
        res.setHeader('x-fn-2', 'hit');
        next();
      }

      app.use('/foo', fn1, fn2, function fn3 (req, res) {
        res.setHeader('x-fn-3', 'hit');
        res.end();
      });

      request(app)
        .get('/foo')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('x-fn-3', 'hit')
        .expect(200, done);
    });

    it('should invoke middleware for all requests starting with path', function (done) {
      const app = express();
      const cb = after(3, done);

      app.use('/foo', function (req, res) {
        res.send('saw ' + req.method + ' ' + req.url);
      });

      request(app)
        .get('/')
        .expect(404, cb);

      request(app)
        .post('/foo')
        .expect(200, 'saw POST /', cb);

      request(app)
        .post('/foo/bar')
        .expect(200, 'saw POST /bar', cb);
    });

    it('should work if path has trailing slash', function (done) {
      const app = express();
      const cb = after(3, done);

      app.use('/foo/', function (req, res) {
        res.send('saw ' + req.method + ' ' + req.url);
      });

      request(app)
        .get('/')
        .expect(404, cb);

      request(app)
        .post('/foo')
        .expect(200, 'saw POST /', cb);

      request(app)
        .post('/foo/bar')
        .expect(200, 'saw POST /bar', cb);
    });

    it('should accept array of middleware', function (done) {
      const app = express();

      function fn1 (req, res, next) {
        res.setHeader('x-fn-1', 'hit');
        next();
      }

      function fn2 (req, res, next) {
        res.setHeader('x-fn-2', 'hit');
        next();
      }

      function fn3 (req, res, next) {
        res.setHeader('x-fn-3', 'hit');
        res.end();
      }

      app.use('/foo', [fn1, fn2, fn3]);

      request(app)
        .get('/foo')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('x-fn-3', 'hit')
        .expect(200, done);
    });

    it('should accept multiple arrays of middleware', function (done) {
      const app = express();

      function fn1 (req, res, next) {
        res.setHeader('x-fn-1', 'hit');
        next();
      }

      function fn2 (req, res, next) {
        res.setHeader('x-fn-2', 'hit');
        next();
      }

      function fn3 (req, res, next) {
        res.setHeader('x-fn-3', 'hit');
        res.end();
      }

      app.use('/foo', [fn1, fn2], [fn3]);

      request(app)
        .get('/foo')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('x-fn-3', 'hit')
        .expect(200, done);
    });

    it('should accept nested arrays of middleware', function (done) {
      const app = express();

      function fn1 (req, res, next) {
        res.setHeader('x-fn-1', 'hit');
        next();
      }

      function fn2 (req, res, next) {
        res.setHeader('x-fn-2', 'hit');
        next();
      }

      function fn3 (req, res, next) {
        res.setHeader('x-fn-3', 'hit');
        res.end();
      }

      app.use('/foo', [fn1, [fn2]], [fn3]);

      request(app)
        .get('/foo')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('x-fn-3', 'hit')
        .expect(200, done);
    });

    it('should support array of paths', function (done) {
      const app = express();
      const cb = after(3, done);

      app.use(['/foo/', '/bar'], function (req, res) {
        res.send('saw ' + req.method + ' ' + req.url + ' through ' + req.originalUrl);
      });

      request(app)
        .get('/')
        .expect(404, cb);

      request(app)
        .get('/foo')
        .expect(200, 'saw GET / through /foo', cb);

      request(app)
        .get('/bar')
        .expect(200, 'saw GET / through /bar', cb);
    });

    it('should support array of paths with middleware array', function (done) {
      const app = express();
      const cb = after(2, done);

      function fn1 (req, res, next) {
        res.setHeader('x-fn-1', 'hit');
        next();
      }

      function fn2 (req, res, next) {
        res.setHeader('x-fn-2', 'hit');
        next();
      }

      function fn3 (req, res, next) {
        res.setHeader('x-fn-3', 'hit');
        res.send('saw ' + req.method + ' ' + req.url + ' through ' + req.originalUrl);
      }

      app.use(['/foo/', '/bar'], [[fn1], fn2], [fn3]);

      request(app)
        .get('/foo')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('x-fn-3', 'hit')
        .expect(200, 'saw GET / through /foo', cb);

      request(app)
        .get('/bar')
        .expect('x-fn-1', 'hit')
        .expect('x-fn-2', 'hit')
        .expect('x-fn-3', 'hit')
        .expect(200, 'saw GET / through /bar', cb);
    });

    it('should support regexp path', function (done) {
      const app = express();
      const cb = after(4, done);

      app.use(/^\/[a-z]oo/, function (req, res) {
        res.send('saw ' + req.method + ' ' + req.url + ' through ' + req.originalUrl);
      });

      request(app)
        .get('/')
        .expect(404, cb);

      request(app)
        .get('/foo')
        .expect(200, 'saw GET / through /foo', cb);

      request(app)
        .get('/zoo/bear')
        .expect(200, 'saw GET /bear through /zoo/bear', cb);

      request(app)
        .get('/get/zoo')
        .expect(404, cb);
    });

    it('should support empty string path', function (done) {
      const app = express();

      app.use('', function (req, res) {
        res.send('saw ' + req.method + ' ' + req.url + ' through ' + req.originalUrl);
      });

      request(app)
        .get('/')
        .expect(200, 'saw GET / through /', done);
    });

    it('should preserve path separator when req.url is rewritten in mounted router', function (done) {
      const app = express();
      const router = express.Router();
      const cb = after(3, done);

      router.get('/', function (req, res, next) {
        req.url = '/index.html';
        next();
      });

      app.use('/app', router);

      app.use(function (req, res) {
        res.send(req.url);
      });

      request(app)
        .get('/app')
        .expect(200, '/app/index.html', cb);

      request(app)
        .get('/app?a=1')
        .expect(200, '/app/index.html', cb);

      request(app)
        .get('/app/')
        .expect(200, '/app/index.html', cb);
    });

    it('should preserve query-only rewrites in mounted router', function (done) {
      const app = express();
      const router = express.Router();
      const cb = after(2, done);

      router.get('/', function (req, res, next) {
        req.url = req.url.indexOf('fizz=buzz') !== -1
          ? req.url.replace('fizz=buzz', 'fizz=bar')
          : req.url + '?fizz=buzz';
        next();
      });

      app.use('/app', router);

      app.use(function (req, res) {
        res.send(req.url);
      });

      request(app)
        .get('/app?fizz=buzz')
        .expect(200, '/app?fizz=bar', cb);

      request(app)
        .get('/app/')
        .expect(200, '/app/?fizz=buzz', cb);
    });
  });
});
