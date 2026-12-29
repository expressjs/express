// install the dependencies first:
// $ npm install

// then, with Node.js >= 22.18:
// $ npm start

// Node.js does not check the types, to do it:
// $ npm run typecheck

// https://expressjs.com/en/starter/installing/

import express, { type Express, type Request, type Response } from 'express';

const app: Express = express();

app.get('/', (req: Request, res: Response) => {
  res.send('Hello World!');
});

app.listen(3000);
console.log('Express started on port 3000');
