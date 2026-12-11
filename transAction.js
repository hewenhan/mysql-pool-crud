module.exports = function (mysqlConfig, mysqlDriver) {
	var mysql = mysqlDriver || require('mysql2');
	var pool = mysql.createPool(mysqlConfig);
	var async = require('async');
	var _ = require('lodash');

	return function (queryArr, callback) {
		callback = typeof callback === 'function' ? callback : function () {};
		var completed = false;
		var finish = function (err, result) {
			if (completed) {
				return;
			}
			completed = true;
			callback(err, result);
		};

		pool.getConnection(function (err, connection) {
			if (err) {
				finish(err, null);
				return;
			}

			connection.beginTransaction(function (beginErr) {
				if (beginErr) {
					connection.release();
					finish(beginErr, null);
					return;
				}

				var tasks = [];
				_.each(queryArr, function (item) {
					tasks.push(function (next) {
						connection.query(item, function (queryErr, result) {
							next(queryErr, result);
						});
					});
				});

				async.series(tasks, function (queryErr, results) {
					if (queryErr) {
						connection.rollback(function () {
							connection.release();
							finish(queryErr, null);
						});
						return;
					}

					connection.commit(function (commitErr) {
						if (!commitErr) {
							connection.release();
							finish(null, results);
							return;
						}

						connection.rollback(function () {
							connection.release();
							finish(commitErr, null);
						});
					});
				});
			});
		});
	};
};
