let currentUnit = "metric";

// ── PWA Service Worker ─────────────────────────────────────────────────────────
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/static/sw.js").catch(console.error);
  });
}

// ── Loading Overlay ────────────────────────────────────────────────────────────
function showLoader() {
  let overlay = document.getElementById("loaderOverlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "loaderOverlay";
    overlay.innerHTML = `<img src="/static/favicon.png" class="loader-favicon" alt="loading" />`;
    document.body.appendChild(overlay);
  }
  overlay.classList.add("active");
}

function hideLoader() {
  const overlay = document.getElementById("loaderOverlay");
  if (overlay) overlay.classList.remove("active");
}

// ── Unit Toggle ────────────────────────────────────────────────────────────────
function toggleUnit() {
  currentUnit = currentUnit === "metric" ? "imperial" : "metric";
  document.getElementById("unitToggle").textContent =
    currentUnit === "metric" ? "°C / °F" : "°F / °C";
  const city = document.getElementById("cityName").textContent;
  if (city) searchCity(city);
}

// ── Search by city ─────────────────────────────────────────────────────────────
async function searchCity(cityOverride) {
  const input = document.getElementById("searchInput");
  const city  = cityOverride || input.value.trim();
  clearError();

  if (!city) {
    showError("// please enter a city name");
    return;
  }

  showLoader();
  try {
    const res  = await fetch(`/api/weather/city?city=${encodeURIComponent(city)}&units=${currentUnit}`);
    const data = await res.json();
    if (!res.ok) { showError("// " + data.error); return; }
    renderWeather(data);
  } catch {
    showError("// network error");
  } finally {
    hideLoader();
  }
}

// ── Geolocation ────────────────────────────────────────────────────────────────
function getLocation() {
  clearError();
  if (!navigator.geolocation) {
    showError("// geolocation not supported");
    return;
  }
  showLoader();
  navigator.geolocation.getCurrentPosition(
    async pos => {
      const { latitude: lat, longitude: lon } = pos.coords;
      try {
        const res  = await fetch(`/api/weather/coords?lat=${lat}&lon=${lon}&units=${currentUnit}`);
        const data = await res.json();
        if (!res.ok) { showError("// " + data.error); return; }
        renderWeather(data);
      } catch {
        showError("// network error");
      } finally {
        hideLoader();
      }
    },
    () => {
      hideLoader();
      showError("// location access denied");
    }
  );
}

// ── Render ─────────────────────────────────────────────────────────────────────
function renderWeather(d) {
  // Body theme
  const themes = {
    Clear: "clear", Clouds: "clouds", Rain: "rain", Drizzle: "rain",
    Snow: "snow", Thunderstorm: "thunderstorm", Mist: "mist",
    Fog: "mist", Haze: "mist",
  };
  document.body.className = themes[d.condition] || "clear";

  // Current
  document.getElementById("cityName").textContent      = `${d.city}, ${d.country}`;
  document.getElementById("conditionText").textContent = d.description;
  document.getElementById("tempDisplay").textContent   = `${d.temp}${d.unit}`;
  document.getElementById("feelsLike").textContent     = `${d.feels_like}${d.unit}`;
  document.getElementById("humidity").textContent      = `${d.humidity}%`;
  document.getElementById("wind").textContent          = `${d.wind} ${currentUnit === "metric" ? "m/s" : "mph"}`;
  document.getElementById("tempHigh").textContent      = `${d.temp_max}°`;
  document.getElementById("tempLow").textContent       = `${d.temp_min}°`;
  document.getElementById("weatherIcon").src           =
    `https://openweathermap.org/img/wn/${d.icon}@2x.png`;

  document.getElementById("currentCard").style.display     = "block";
  document.getElementById("forecastSection").style.display = "block";
  document.getElementById("emptyState").style.display      = "none";

  // Forecast
  const row = document.getElementById("forecastRow");
  row.innerHTML = d.forecast.map(f => {
    const date  = new Date(f.date);
    const label = date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    return `
      <div class="forecast-card">
        <p class="forecast-date">${label}</p>
        <img class="forecast-icon"
          src="https://openweathermap.org/img/wn/${f.icon}@2x.png"
          alt="${f.description}" />
        <p class="forecast-temp">${f.temp}${d.unit}</p>
        <p class="forecast-desc">${f.condition}</p>
      </div>
    `;
  }).join("");
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function showError(msg) {
  document.getElementById("errorMsg").textContent = msg;
}

function clearError() {
  document.getElementById("errorMsg").textContent = "";
}

// Enter key support
document.getElementById("searchInput").addEventListener("keydown", e => {
  if (e.key === "Enter") searchCity();
});
