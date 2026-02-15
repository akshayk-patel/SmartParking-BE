const express = require('express');
const routes = require('./routes');
const attachServices = require('./middleware/attachServices');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(express.json());

attachServices(app);

app.use(routes);

app.use(errorHandler);

module.exports = app;
