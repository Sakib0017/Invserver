const app = require('./src/app');
const config = require('./src/config');
const cors = require("cors");
app.use(cors({
  origin: ["https://inventoryrepol.vercel.app", "http://localhost:5173"],
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
}));
app.options("*", cors()); 
// Vercel's zero-configuration Express support expects this file to export the
// app. Exporting it also makes `require('./server')` safe in serverless mode.
module.exports = app;
if (require.main === module) {
  app.listen(process.env.PORT || 5000, () => console.log("API running"));
}

