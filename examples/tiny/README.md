# Tiny

Tiny is a small HTTP client for testing documentation.

Tiny retries a failed request 3 times before giving up. The default timeout is 30 seconds.
Set the `TINY_MODE` environment variable to `fast` to enable fast mode.
Run `tiny serve --port 8080` to start the server. The `/health` endpoint returns the text `ok`.
Tiny supports webhooks for delivery notifications.
The maximum payload size is 10 MB.
