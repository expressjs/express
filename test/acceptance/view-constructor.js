'use strict'

var app = require('../../examples/view-constructor')
var https = require('node:https')
var PassThrough = require('node:stream').PassThrough
var request = require('supertest')

describe('view-constructor', function () {
  var httpsRequest = https.request

  afterEach(function () {
    https.request = httpsRequest
  })

  // replace the request to GitHub, so the tests do not need network access
  function stubRequest(respond) {
    https.request = function (opts, callback) {
      var req = new PassThrough()
      process.nextTick(respond, req, callback)
      return req
    }
  }

  function stubResponse(statusCode, body) {
    stubRequest(function (req, callback) {
      var res = new PassThrough()
      res.statusCode = statusCode
      callback(res)
      res.end(body)
    })
  }

  it('should render the remote template', function (done) {
    stubResponse(200, '# {title}')

    request(app)
      .get('/')
      .expect(200, /<h1[^>]*>Example<\/h1>/, done)
  })

  it('should respond with an error when the template is missing', function (done) {
    stubResponse(404, '404: Not Found')

    request(app)
      .get('/')
      .expect(500, /Failed to fetch/, done)
  })

  it('should respond with an error when the request fails', function (done) {
    stubRequest(function (req) {
      req.emit('error', new Error('network down'))
    })

    request(app)
      .get('/')
      .expect(500, /network down/, done)
  })
})
