#pragma once

// Copy this file to secrets.h and set your Wi-Fi/MQTT values. Do not commit secrets.h.
constexpr char WIFI_SSID[] = "YOUR_WIFI_SSID";
constexpr char WIFI_PASSWORD[] = "YOUR_WIFI_PASSWORD";
constexpr char MQTT_HOST[] = "192.168.1.10";
constexpr uint16_t MQTT_PORT = 1883;  // Use 8883 + TLS for production.
constexpr char BUILDING_ID[] = "b1";
constexpr char FLOOR_ID[] = "f1";
constexpr char ROOM_ID[] = "r101";
