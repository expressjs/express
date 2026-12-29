const app = require('../../examples/error-pages');
const request = require('supertest');
const assert = require('node:assert');

describe('error-pages', function () {
  describe('GET /', function () {
    it('should respond with page list', function (done) {
      request(app)
        .get('/')
        .expect(/Pages Example/, done);
    });
  });

  describe('Accept: text/html', function () {
    describe('GET /403', function () {
      it('should respond with 403', function (done) {
        request(app)
          .get('/403')
          .expect(403, done);
      });
    });

    describe('GET /404', function () {
      it('should respond with 404', function (done) {
        request(app)
          .get('/404')
          .expect(404, done);
      });
    });

    describe('GET /500', function () {
      it('should respond with 500', function (done) {
        request(app)
          .get('/500')
          .expect(500, /keyboard cat!/, done);
      });

      describe('when "verbose errors" is disabled', function () {
        before(function () {
          app.disable('verbose errors');
        });

        after(function () {
          app.enable('verbose errors');
        });

        it('should not include the error message', function (done) {
          request(app)
            .get('/500')
            .expect(500)
            .expect(/An error occurred!/)
            .expect(function (res) {
              assert.ok(!res.text.includes('keyboard cat!'));
            })
            .end(done);
        });
      });
    });
  });

  describe('Accept: application/json', function () {
    describe('GET /403', function () {
      it('should respond with 403', function (done) {
        request(app)
          .get('/403')
          .set('Accept', 'application/json')
          .expect(403, done);
      });
    });

    describe('GET /404', function () {
      it('should respond with 404', function (done) {
        request(app)
          .get('/404')
          .set('Accept', 'application/json')
          .expect(404, { error: 'Not found' }, done);
      });
    });

    describe('GET /500', function () {
      it('should respond with 500', function (done) {
        request(app)
          .get('/500')
          .set('Accept', 'application/json')
          .expect(500, done);
      });
    });
  });

  describe('Accept: text/plain', function () {
    describe('GET /403', function () {
      it('should respond with 403', function (done) {
        request(app)
          .get('/403')
          .set('Accept', 'text/plain')
          .expect(403, done);
      });
    });

    describe('GET /404', function () {
      it('should respond with 404', function (done) {
        request(app)
          .get('/404')
          .set('Accept', 'text/plain')
          .expect(404)
          .expect('Not found', done);
      });
    });

    describe('GET /500', function () {
      it('should respond with 500', function (done) {
        request(app)
          .get('/500')
          .set('Accept', 'text/plain')
          .expect(500, done);
      });
    });
  });
});
