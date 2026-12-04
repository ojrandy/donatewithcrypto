// cPanel "Setup Node.js App" (Passenger) startup file.
// Passenger injects the port/socket through process.env.PORT; Next serves the production build from .next.
const { createServer } = require("http");
const next = require("next");

const port = process.env.PORT || 3000;
const app = next({ dev: false, hostname: "0.0.0.0", port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => handle(req, res)).listen(port, () => {
    console.log(`DonateCrypto ready on ${port}`);
  });
});
