const request = require('supertest');
const app = require('../../examples/ssl');

describe('ssl', function () {
  describe('GET /', function () {
    it('should respond with a greeting', function (done) {
      request(app)
        .get('/')
        .expect(200, 'Hello from an HTTPS server!', done);
    });
  });
});
