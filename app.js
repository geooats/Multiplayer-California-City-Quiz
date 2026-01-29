/*************************
 * SOCKET.IO CLIENT
 *************************/

const socket = io();

/***********************
 * MAP SETUP
 ***********************/

// Create map inside the sized #map div
const map = L.map("map", {
  maxBounds: [
    [32.5, -124.5],
    [42.1, -114.1]
  ],
  maxBoundsViscosity: 1.0
}).setView([37.25, -119.5], 6);

// NO-LABEL basemap
L.tileLayer(
  "https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png",
  {
    attribution: "© OpenStreetMap, © CARTO"
  }
).addTo(map);


/***********************
 * GAME STATE
 ***********************/

let cities = [];
let guessed = new Set();
let score = 0;
let timeLeft = 1200; // seconds
let totalPopulation = 0;
let guessedPopulation = 0;

// DOM elements
const input = document.getElementById("cityInput");
const scoreEl = document.getElementById("score");
const timeEl = document.getElementById("time");
const popPercentEl = document.getElementById("popPercent");
const guessedList = document.getElementById("guessedList");


/***********************
 * HELPERS
 ***********************/

function normalize(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .trim();
}


/***********************
 * LOAD DATA
 ***********************/

fetch("california_cities.json")
  .then(res => res.json())
  .then(data => {
    cities = data.map(city => ({
      ...city,
      key: normalize(city.name)
    }));

    cities.sort((a, b) => b.population - a.population);

    totalPopulation = cities.reduce(
      (sum, c) => sum + c.population,
      0
    );

    // Build hidden list
    cities.forEach(city => {
      const div = document.createElement("div");
      div.textContent = city.name;
      div.className = "city-hidden";
      div.id = `city-${city.key}`;
      guessedList.appendChild(div);
    });
  });


/***********************
 * COUNTDOWN TIMER
 ***********************/

timeEl.textContent = timeLeft;

const timer = setInterval(() => {
  timeLeft--;
  timeEl.textContent = timeLeft;

  if (timeLeft <= 0) {
    clearInterval(timer);
    input.disabled = true;
    input.placeholder = "Time's up!";
  }
}, 1000);


/***********************
 * INPUT HANDLING
 ***********************/

input.addEventListener("keydown", e => {
  if (e.key !== "Enter") return;

  const guess = normalize(input.value);
  input.value = "";

  if (!guess) return;

  // 🔥 ONLY send to server — no local logic
  socket.emit("guessCity", guess);
});

socket.on("cityGuessed", city => {
  if (guessed.has(city.key)) return;

  guessed.add(city.key);

  // Update score
  score++;
  scoreEl.textContent = score;

  // Population %
  guessedPopulation += city.population;
  const percent = (guessedPopulation / totalPopulation) * 100;
  popPercentEl.textContent = percent.toFixed(2);

  // Reveal city in list
  const hidden = document.getElementById(`city-${city.key}`);
  if (hidden) {
    hidden.textContent = `${city.name} (${city.population.toLocaleString()})`;
    hidden.className = "city-revealed";
    hidden.dataset.population = city.population;
  }

  // Add marker
  L.circleMarker([city.lat, city.lon], {
    radius: Math.max(4, Math.log10(city.population) * 3),
    fillColor: "#2a7fff",
    color: "#000",
    weight: 1,
    fillOpacity: 0.85
  })
    .addTo(map)
    .bindPopup(
      `<strong>${city.name}</strong><br>
       Population: ${city.population.toLocaleString()}`
    );
});
