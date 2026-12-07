const express = require('express');
const app = express();
const path = require('path');
const helmet = require('helmet');
const limiter = require('./utils/RateLimit');
const morgan = require('morgan');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const http = require('http');
const { initSocket } = require("./config/socket");
const server = http.createServer(app);



initSocket(server);
app.use(express.json());
app.use(express.urlencoded({extended:true}));

app.use(helmet())
app.use(limiter)
app.use(morgan('dev'))
app.use(cookieParser())

app.use(
  cors({
    origin: ["http://localhost:5173", "http://localhost:3000"],
    credentials: true, // ✅ required for cookies
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Accept",
      "x-secret-key",
      "x-csrf-token", // 👈 add if you add CSRF protection later
    ],
  })
);


const indexrouter = require('../src/router/index')
app.use(indexrouter)

const homerouter = require('../src/router/homerouter');
app.use(homerouter)



app.set("view engine","ejs");
app.set("views",path.join(__dirname,"views"))



module.exports=app