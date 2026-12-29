'use strict'

var express = require('..');
var request = require('supertest');

describe('res', function(){
  describe('.links(obj)', function(){
    it('should set Link header field', function (done) {
      var app = express();

      app.use(function (req, res) {
        res.links({
          next: 'http://api.example.com/users?page=2',
          last: 'http://api.example.com/users?page=5'
        });
        res.end();
      });

      request(app)
      .get('/')
      .expect('Link', '<http://api.example.com/users?page=2>; rel="next", <http://api.example.com/users?page=5>; rel="last"')
      .expect(200, done);
    })

    it('should set Link header field for multiple calls', function (done) {
      var app = express();

      app.use(function (req, res) {
        res.links({
          next: 'http://api.example.com/users?page=2',
          last: 'http://api.example.com/users?page=5'
        });

        res.links({
          prev: 'http://api.example.com/users?page=1'
        });

        res.end();
      });

      request(app)
      .get('/')
      .expect('Link', '<http://api.example.com/users?page=2>; rel="next", <http://api.example.com/users?page=5>; rel="last", <http://api.example.com/users?page=1>; rel="prev"')
      .expect(200, done);
    })

    it('should set multiple links for single rel', function (done) {
      var app = express();

      app.use(function (req, res) {
        res.links({
          next: 'http://api.example.com/users?page=2',
          last: ['http://api.example.com/users?page=5', 'http://api.example.com/users?page=1']
        });

        res.end();
      });

      request(app)
      .get('/')
      .expect('Link', '<http://api.example.com/users?page=2>; rel="next", <http://api.example.com/users?page=5>; rel="last", <http://api.example.com/users?page=1>; rel="last"')
      .expect(200, done);
    })

    it('should skip rel values that are null or undefined', function (done) {
      var app = express();

      app.use(function (req, res) {
        // pagination helpers often build the map with a missing page
        res.links({
          next: 'http://api.example.com/users?page=2',
          prev: undefined,
          first: null
        });

        res.end();
      });

      request(app)
      .get('/')
      .expect('Link', '<http://api.example.com/users?page=2>; rel="next"')
      .expect(200, done);
    })

    it('should skip nullish entries inside array rel values', function (done) {
      var app = express();

      app.use(function (req, res) {
        res.links({
          next: [undefined, 'http://api.example.com/users?page=2', null]
        });

        res.end();
      });

      request(app)
      .get('/')
      .expect('Link', '<http://api.example.com/users?page=2>; rel="next"')
      .expect(200, done);
    })

    it('should leave the Link header untouched when all rel values are nullish', function (done) {
      var app = express();

      app.use(function (req, res) {
        res.links({
          next: 'http://api.example.com/users?page=2'
        });

        res.links({
          prev: undefined,
          first: null
        });

        res.end();
      });

      request(app)
      .get('/')
      .expect('Link', '<http://api.example.com/users?page=2>; rel="next"')
      .expect(200, done);
    })

    it('should not set a Link header when all rel values are nullish', function (done) {
      var app = express();

      app.use(function (req, res) {
        res.links({
          prev: undefined,
          first: null
        });

        res.end();
      });

      request(app)
      .get('/')
      .expect(function (res) {
        if ('link' in res.headers) {
          throw new Error('expected no Link header, got ' + res.headers.link);
        }
      })
      .expect(200, done);
    })
  })
})
