module.exports = function (mysqlConfig, mysqlDriver) {
	var mysql = mysqlDriver || require('mysql2');
	var pool = mysql.createPool(mysqlConfig);
	var transAction = require('./transAction')(mysqlConfig, mysql);

	return function (sql, callback, isStream) {
		if (typeof sql === 'object' && typeof sql.length === 'number') {
			transAction(sql, callback);
			return;
		}

		callback = typeof callback === 'function' ? callback : function () {};

		pool.getConnection(function (err, connection) {
			if (err) {
				callback(err, null, sql);
				return;
			}

			if (sql === 'transAction') {
				connection.doneCallback = function (doneCallback) {
					doneCallback = typeof doneCallback === 'function' ? doneCallback : function () {};
					if (connection.released) {
						return;
					}
					connection.released = true;
					connection.release();
					doneCallback();
				};
				connection.autoRollback = function (doneCallback) {
					connection.rollback(function () {
						connection.doneCallback(doneCallback);
					});
				};
				connection.autoCommit = function (doneCallback) {
					connection.commit(function () {
						connection.doneCallback(doneCallback);
					});
				};
				connection.transQuery = function (transactionSql, transactionCallback) {
					transactionCallback = typeof transactionCallback === 'function'
						? transactionCallback
						: function () {};

					connection.query({
						sql: transactionSql,
						timeout: 5000
					}, function (queryErr, results) {
						if (!queryErr) {
							transactionCallback(null, results, transactionSql);
							return;
						}

						connection.autoRollback(function () {
							transactionCallback(queryErr, results, transactionSql);
						});
					});
					return connection;
				};
				connection.beginTransaction(function (beginErr) {
					if (beginErr) {
						connection.release();
						connection.released = true;
						callback(beginErr);
						return;
					}
					connection.released = false;
					callback(connection);
				});
				return;
			}

			if (isStream) {
				var completed = false;
				var finish = function (streamErr, success) {
					if (completed) {
						return;
					}
					completed = true;
					connection.release();
					callback(streamErr, null, function () {}, success, sql);
				};

				connection.query(sql)
					.on('error', function (queryErr) {
						finish(queryErr, false);
					})
					.on('result', function (row) {
						connection.pause();
						callback(null, row, connection.resume.bind(connection), false, sql);
					})
					.on('end', function () {
						finish(null, true);
					});
				return;
			}

			connection.query(sql, function (queryErr, results) {
				connection.release();
				callback(queryErr, results, sql);
			});
		});
	};
};
