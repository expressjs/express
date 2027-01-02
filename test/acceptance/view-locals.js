'use strict';

const app = require('../../examples/view-locals');
const request = require('supertest');

describe('view-locals', function () {
  describe('GET /', function () {
    it('should display user ages', function (done) {
      request(app)
        .get('/')
        .expect(200, /<strong>Tobi<\/strong> is a 2 year old ferret/, done);
    });
  });
});
