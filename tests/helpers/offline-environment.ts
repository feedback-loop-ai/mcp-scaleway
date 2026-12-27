// The offline suites install synthetic credentials and select their own SDK defaults.
// Clear inherited values inside each test worker before the SDK or server is imported.
for (const name of [
	"SCW_ACCESS_KEY",
	"SCW_SECRET_KEY",
	"SCW_DEFAULT_PROJECT_ID",
	"SCW_DEFAULT_ORGANIZATION_ID",
	"SCW_DEFAULT_REGION",
	"SCW_DEFAULT_ZONE",
]) {
	delete process.env[name];
}
