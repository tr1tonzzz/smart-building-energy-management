#include <Arduino.h>
#include <ArduinoJson.h>
#include <AsyncMqttClient.h>
#include <BH1750.h>
#include <DHT.h>
#include <WiFi.h>
#include <Wire.h>
#include <time.h>
#include <Adafruit_INA219.h>

#include "secrets.h"

namespace {
constexpr uint8_t PIN_OCCUPANCY = 14;
constexpr uint8_t PIN_DHT = 4;
constexpr uint8_t PIN_RELAY_HVAC = 25;
constexpr uint8_t PIN_RELAY_LIGHT = 33;
constexpr unsigned long TELEMETRY_INTERVAL_MS = 5'000;

AsyncMqttClient mqttClient;
Adafruit_INA219 ina219;
BH1750 lightMeter;
DHT dht(PIN_DHT, DHT22);
unsigned long lastTelemetryAt = 0;

String telemetryTopic() {
  return String("sbems/telemetry/") + BUILDING_ID + "/" + FLOOR_ID + "/" + ROOM_ID;
}

String commandTopic() {
  return String("sbems/cmd/") + BUILDING_ID + "/" + FLOOR_ID + "/" + ROOM_ID + "/relay";
}

String acknowledgementTopic() {
  return String("sbems/ack/") + BUILDING_ID + "/" + FLOOR_ID + "/" + ROOM_ID + "/relay";
}

void connectToWifi() { WiFi.begin(WIFI_SSID, WIFI_PASSWORD); }

void publishTelemetry() {
  StaticJsonDocument<384> payload;
  payload["timestamp"] = static_cast<uint32_t>(time(nullptr));
  payload["device_id"] = WiFi.macAddress();
  JsonObject metrics = payload["metrics"].to<JsonObject>();
  metrics["temperature"] = dht.readTemperature();
  metrics["humidity"] = dht.readHumidity();
  metrics["lux"] = lightMeter.readLightLevel();
  metrics["occupancy"] = digitalRead(PIN_OCCUPANCY) == HIGH;
  metrics["power_w"] = ina219.getPower_mW() / 1'000.0F;

  char buffer[384];
  const size_t length = serializeJson(payload, buffer);
  mqttClient.publish(telemetryTopic().c_str(), 1, false, buffer, length);
}

void publishAcknowledgement(const char* commandId, const char* status) {
  StaticJsonDocument<256> payload;
  payload["command_id"] = commandId;
  payload["status"] = status;
  payload["relay_1_hvac_current"] = digitalRead(PIN_RELAY_HVAC) ? "ON" : "OFF";
  payload["relay_2_light_current"] = digitalRead(PIN_RELAY_LIGHT) ? "ON" : "OFF";
  char buffer[256];
  const size_t length = serializeJson(payload, buffer);
  mqttClient.publish(acknowledgementTopic().c_str(), 1, false, buffer, length);
}

void onMqttMessage(char* topic, char* message, AsyncMqttClientMessageProperties,
                   size_t length, size_t, size_t) {
  if (String(topic) != commandTopic()) return;
  StaticJsonDocument<256> command;
  if (deserializeJson(command, message, length)) return;
  const char* commandId = command["command_id"] | "unknown";
  const char* hvac = command["relay_1_hvac"] | "IGNORE";
  const char* light = command["relay_2_light"] | "IGNORE";
  if (strcmp(hvac, "ON") == 0) digitalWrite(PIN_RELAY_HVAC, HIGH);
  if (strcmp(hvac, "OFF") == 0) digitalWrite(PIN_RELAY_HVAC, LOW);
  if (strcmp(light, "ON") == 0) digitalWrite(PIN_RELAY_LIGHT, HIGH);
  if (strcmp(light, "OFF") == 0) digitalWrite(PIN_RELAY_LIGHT, LOW);
  publishAcknowledgement(commandId, "SUCCESS");
}
}  // namespace

void setup() {
  Serial.begin(115200);
  pinMode(PIN_OCCUPANCY, INPUT);
  pinMode(PIN_RELAY_HVAC, OUTPUT);
  pinMode(PIN_RELAY_LIGHT, OUTPUT);
  digitalWrite(PIN_RELAY_HVAC, LOW);
  digitalWrite(PIN_RELAY_LIGHT, LOW);
  Wire.begin(21, 22);
  ina219.begin();
  lightMeter.begin();
  dht.begin();

  WiFi.onEvent([](WiFiEvent_t event, WiFiEventInfo_t) {
    if (event == ARDUINO_EVENT_WIFI_STA_GOT_IP) {
      configTime(0, 0, "pool.ntp.org", "time.nist.gov");
      mqttClient.connect();
    }
  });
  mqttClient.onConnect([](bool) { mqttClient.subscribe(commandTopic().c_str(), 1); });
  mqttClient.onMessage(onMqttMessage);
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  connectToWifi();
}

void loop() {
  if (mqttClient.connected() && millis() - lastTelemetryAt >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryAt = millis();
    publishTelemetry();
  }
}
