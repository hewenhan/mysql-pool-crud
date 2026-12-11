module.exports = function (mysqlConfig, mysqlDriver) {
	require("./crud")(mysqlConfig, mysqlDriver);
};
