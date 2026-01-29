const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Load city data
let cities = JSON.parse(
  fs.readFileSync(path.join(__dirname, "california_cities.json"), "utf8")
);

// Normalize city keys for lookup
cities = cities.map(city => ({
  ...city,
  key: city.name.toLowerCase().replace(/[^a-z\s]/g, "").trim()
}));

// Keep track of guessed cities (server-authoritative)
const guessedCities = new Set();

// Serve static files
app.use(express.static(__dirname));

// Socket.IO logic
io.on("connection", socket => {
  console.log("User connected:", socket.id);

  // Send already-guessed cities to new player
  guessedCities.forEach(key => {
    const city = cities.find(c => c.key === key);
    if (city) {
      socket.emit("cityGuessed", city);
    }
  });

  socket.on("guessCity", key => {
    if (guessedCities.has(key)) return;

    const city = cities.find(c => c.key === key);
    if (!city) return;

    guessedCities.add(key);
    console.log(`City guessed: ${city.name}`);

    // Broadcast to everyone
    io.emit("cityGuessed", city);
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
