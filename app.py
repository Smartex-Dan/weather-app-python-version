import os
import requests
from flask import Flask, render_template, jsonify, request
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

API_KEY  = os.getenv("OPENWEATHER_API_KEY")
BASE_URL = "https://api.openweathermap.org/data/2.5"
GEO_URL  = "https://api.openweathermap.org/geo/1.0"


# ── Helpers ────────────────────────────────────────────────────────────────────

def kelvin_to_celsius(k):
    return round(k - 273.15)

def kelvin_to_fahrenheit(k):
    return round((k - 273.15) * 9/5 + 32)

def get_weather_by_coords(lat, lon, units="metric"):
    params = {
        "lat":   lat,
        "lon":   lon,
        "appid": API_KEY,
        "units": units,
    }
    current  = requests.get(f"{BASE_URL}/weather", params=params).json()
    forecast = requests.get(f"{BASE_URL}/forecast", params=params).json()
    return current, forecast

def get_coords_by_city(city):
    params = {"q": city, "limit": 1, "appid": API_KEY}
    res = requests.get(f"{GEO_URL}/direct", params=params).json()
    if not res:
        return None, None
    return res[0]["lat"], res[0]["lon"]


# ── Routes ─────────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/weather/city", methods=["GET"])
def weather_by_city():
    city = request.args.get("city", "").strip()
    if not city:
        return jsonify({"error": "City is required."}), 400

    lat, lon = get_coords_by_city(city)
    if lat is None:
        return jsonify({"error": f"City '{city}' not found."}), 404

    units = request.args.get("units", "metric")
    current, forecast = get_weather_by_coords(lat, lon, units)

    if current.get("cod") != 200:
        return jsonify({"error": "Failed to fetch weather."}), 500

    return jsonify(build_response(current, forecast, units))


@app.route("/api/weather/coords", methods=["GET"])
def weather_by_coords():
    try:
        lat   = float(request.args.get("lat"))
        lon   = float(request.args.get("lon"))
        units = request.args.get("units", "metric")
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid coordinates."}), 400

    current, forecast = get_weather_by_coords(lat, lon, units)

    if current.get("cod") != 200:
        return jsonify({"error": "Failed to fetch weather."}), 500

    return jsonify(build_response(current, forecast, units))


def build_response(current, forecast, units):
    unit_symbol = "°C" if units == "metric" else "°F"

    # Process 5-day forecast (pick one reading per day at noon)
    daily = {}
    for item in forecast.get("list", []):
        date = item["dt_txt"].split(" ")[0]
        time = item["dt_txt"].split(" ")[1]
        if time == "12:00:00" and date not in daily:
            daily[date] = {
                "date":      date,
                "temp":      round(item["main"]["temp"]),
                "feels_like": round(item["main"]["feels_like"]),
                "condition": item["weather"][0]["main"],
                "description": item["weather"][0]["description"].title(),
                "icon":      item["weather"][0]["icon"],
                "humidity":  item["main"]["humidity"],
                "wind":      round(item["wind"]["speed"]),
            }

    return {
        "city":        current["name"],
        "country":     current["sys"]["country"],
        "temp":        round(current["main"]["temp"]),
        "feels_like":  round(current["main"]["feels_like"]),
        "temp_min":    round(current["main"]["temp_min"]),
        "temp_max":    round(current["main"]["temp_max"]),
        "humidity":    current["main"]["humidity"],
        "wind":        round(current["wind"]["speed"]),
        "condition":   current["weather"][0]["main"],
        "description": current["weather"][0]["description"].title(),
        "icon":        current["weather"][0]["icon"],
        "unit":        unit_symbol,
        "forecast":    list(daily.values())[:5],
    }


# ── Entry ──────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(debug=False, host="0.0.0.0", port=port)
