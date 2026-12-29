'use strict';

const express = require('../../');

const app = module.exports = express();

app.get('/', function (req, res) {
  res.send('Hello World');
});

/* istanbul ignore next */
if (require.main === module) {
  app.listen(3000);
  console.log('Express started on port 3000');
}
