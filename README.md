# mysql-pool-crud

`mysql-pool-crud` uses `mysql2`, which supports the
`caching_sha2_password` authentication used by current MySQL servers.
The public `select`, `insert`, `update`, `insertOrUpdate`, `selectPrePage`,
`query`, and transaction APIs remain unchanged.

## Usage

```
var mysqlConfig = {
	connectionLimit: 20,
	host: "127.0.0.1",
	port: 3306,
	user: 'hewenhan',
	password: '123456',
	database: 'uu'
};
require("mysql-pool-crud")(mysqlConfig);

var selectJson = {
	tableName: "test.users"
};

select(selectJson, function (err, rows, sql) {
	if (err) {
		console.log(sql);
		console.log(err);
		return;
	}
	console.log(rows);
});
```

All connection errors are passed to the operation callback. Do not treat a
missing result as a successful query; callers should always handle `err`
first.

## Tests

Run deterministic callback/transaction/stream tests:

```bash
npm test
```

Run a real read-only connectivity test:

```bash
MYSQL_TEST_HOST=127.0.0.1 \
MYSQL_TEST_PORT=3306 \
MYSQL_TEST_USER=test_user \
MYSQL_TEST_PASSWORD=test_password \
MYSQL_TEST_DATABASE=test_database \
npm run test:integration
```

The integration test executes only `SELECT 1`.
