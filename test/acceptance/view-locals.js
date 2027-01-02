const request = require('supertest');
const app = require('../../examples/view-locals');

describe('view-locals', function () {
  for (const path of ['/', '/middleware', '/middleware-locals']) {
    describe(`GET ${path}`, function () {
      it('should list the ferrets with their age', function (done) {
        request(app)
          .get(path)
          .expect(/<strong>Tobi<\/strong> is a 2 year old ferret/)
          .expect(/<strong>Jane<\/strong> is a 6 year old ferret/)
          .expect(200, done);
      });
    });
  }
});
