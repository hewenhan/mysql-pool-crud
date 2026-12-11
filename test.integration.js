'use strict';

const assert = require('assert');
const createQuery = require('./query');

const config = {
	host: process.env.MYSQL_TEST_HOST,
	port: process.env.MYSQL_TEST_PORT
		? Number(process.env.MYSQL_TEST_PORT)
		: 3306,
	user: process.env.MYSQL_TEST_USER,
	password: process.env.MYSQL_TEST_PASSWORD,
	database: process.env.MYSQL_TEST_DATABASE
};

const required = ['MYSQL_TEST_HOST', 'MYSQL_TEST_USER', 'MYSQL_TEST_PASSWORD', 'MYSQL_TEST_DATABASE'];
const missing = required.filter(function (key) {
	return !process.env[key];
});

if (missing.length > 0) {
	console.log('Skipped: set ' + missing.join(', ') + ' to run the integration test.');
	process.exit(0);
}

const query = createQuery(config);
query('SELECT 1 AS result', function (err, rows) {
	if (err) {
		throw err;
	}

	assert.deepStrictEqual(rows, [{ result: 1 }]);
	console.log('ok - MySQL query with configured authentication');
	process.exit(0);
});

setTimeout(function () {
	throw new Error('Integration query timed out');
}, 10000);
