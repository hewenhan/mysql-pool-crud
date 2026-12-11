'use strict';

const assert = require('assert');
const EventEmitter = require('events');
const createQuery = require('./query');
const createTransaction = require('./transAction');

function driverWithPool(pool) {
	return {
		createPool: function () {
			return pool;
		}
	};
}

function connectionErrorIsReturned() {
	const expected = new Error('authentication failed');
	const driver = driverWithPool({
		getConnection: function (callback) {
			callback(expected);
		}
	});
	const query = createQuery({}, driver);

	query('SELECT 1', function (err, rows) {
		assert.strictEqual(err, expected);
		assert.strictEqual(rows, null);
	});
}

function normalQueryReleasesConnection() {
	const connection = {
		releaseCalls: 0,
		query: function (sql, callback) {
			assert.strictEqual(sql, 'SELECT 1');
			callback(null, [{ one: 1 }]);
		},
		release: function () {
			this.releaseCalls++;
		}
	};
	const query = createQuery({}, driverWithPool({
		getConnection: function (callback) {
			callback(null, connection);
		}
	}));

	query('SELECT 1', function (err, rows) {
		assert.ifError(err);
		assert.deepStrictEqual(rows, [{ one: 1 }]);
		assert.strictEqual(connection.releaseCalls, 1);
	});
}

function beginErrorReleasesConnection() {
	const expected = new Error('begin failed');
	const connection = {
		releaseCalls: 0,
		beginTransaction: function (callback) {
			callback(expected);
		},
		release: function () {
			this.releaseCalls++;
		}
	};
	const query = createQuery({}, driverWithPool({
		getConnection: function (callback) {
			callback(null, connection);
		}
	}));

	query('transAction', function (err) {
		assert.strictEqual(err, expected);
		assert.strictEqual(connection.releaseCalls, 1);
	});
}

function transactionConnectionErrorIsReturned() {
	const expected = new Error('database unavailable');
	const transaction = createTransaction({}, driverWithPool({
		getConnection: function (callback) {
			callback(expected);
		}
	}));

	transaction(['SELECT 1'], function (err) {
		assert.strictEqual(err, expected);
	});
}

function failedTransactionRollsBackAndReleases() {
	const expected = new Error('query failed');
	const connection = {
		releaseCalls: 0,
		rollbackCalls: 0,
		beginTransaction: function (callback) {
			callback(null);
		},
		query: function (sql, callback) {
			callback(expected);
		},
		rollback: function (callback) {
			this.rollbackCalls++;
			callback();
		},
		release: function () {
			this.releaseCalls++;
		}
	};
	const transaction = createTransaction({}, driverWithPool({
		getConnection: function (callback) {
			callback(null, connection);
		}
	}));

	transaction(['UPDATE test SET value = 1'], function (err) {
		assert.strictEqual(err, expected);
		assert.strictEqual(connection.rollbackCalls, 1);
		assert.strictEqual(connection.releaseCalls, 1);
	});
}

function streamErrorReleasesConnection() {
	const expected = new Error('stream failed');
	const emitter = new EventEmitter();
	const connection = {
		releaseCalls: 0,
		pause: function () {},
		resume: function () {},
		query: function () {
			return emitter;
		},
		release: function () {
			this.releaseCalls++;
		}
	};
	const query = createQuery({}, driverWithPool({
		getConnection: function (callback) {
			callback(null, connection);
		}
	}));

	let callbackCalls = 0;
	query('SELECT 1', function (err) {
		callbackCalls++;
		assert.strictEqual(err, expected);
	}, true);
	emitter.emit('error', expected);
	emitter.emit('end');

	assert.strictEqual(callbackCalls, 1);
	assert.strictEqual(connection.releaseCalls, 1);
}

[
	connectionErrorIsReturned,
	normalQueryReleasesConnection,
	beginErrorReleasesConnection,
	transactionConnectionErrorIsReturned,
	failedTransactionRollsBackAndReleases,
	streamErrorReleasesConnection
].forEach(function (test) {
	test();
	console.log('ok - ' + test.name);
});
