#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <time.h>

#include ".env"

#ifndef WIFI_SSID
#error "Missing firmware/esp32-sensor-node/.env. Copy .env.example to .env and fill your values."
#endif

// ----------------------------------------------------------------
// PINS
// ----------------------------------------------------------------
#define DHT_PIN           21
#define DHT_TYPE          DHT22
#define MQ135_PIN         35

// ----------------------------------------------------------------
// TIMING
// ----------------------------------------------------------------
#define SEND_INTERVAL     30000
#define WIFI_TIMEOUT      20000
#define MQTT_RETRY_DELAY  5000

// ----------------------------------------------------------------
// NTP - UTC timestamps because backend expects ISO time with Z
// ----------------------------------------------------------------
#define NTP_SERVER        "pool.ntp.org"
#define GMT_OFFSET_SEC    0
#define DAYLIGHT_OFFSET   0

// ----------------------------------------------------------------
// OBJECTS
// ----------------------------------------------------------------
DHT dht(DHT_PIN, DHT_TYPE);
WiFiClient espClient;
PubSubClient mqttClient(espClient);

// ----------------------------------------------------------------
// GLOBALS
// ----------------------------------------------------------------
unsigned long lastSendTime  = 0;
unsigned long lastReconnect = 0;
String macAddress           = "";
String mqttTopic            = "";
bool timeSynced             = false;

// ================================================================
// LED
// ================================================================
#define LED_PIN 2

void ledOn() {
  digitalWrite(LED_PIN, HIGH);
}

void ledOff() {
  digitalWrite(LED_PIN, LOW);
}

void ledBlink(int times, int ms) {
  for (int i = 0; i < times; i++) {
    ledOn();
    delay(ms);
    ledOff();
    delay(ms);
  }
}

// ================================================================
// WIFI
// ================================================================
bool connectWiFi() {
  Serial.println("\n[WiFi] Connecting to: " + String(WIFI_SSID));

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long start = millis();

  while (WiFi.status() != WL_CONNECTED) {
    if (millis() - start > WIFI_TIMEOUT) {
      Serial.println("\n[WiFi] Timeout");
      return false;
    }

    delay(500);
    Serial.print(".");
  }

  macAddress = WiFi.macAddress();
  mqttTopic = "anticarbon/devices/" + macAddress + "/data";

  Serial.println("\n[WiFi] Connected!");
  Serial.println("[WiFi] IP  : " + WiFi.localIP().toString());
  Serial.println("[WiFi] MAC : " + macAddress);
  Serial.println("[MQTT] Topic: " + mqttTopic);

  ledBlink(3, 100);
  return true;
}

// ================================================================
// NTP
// ================================================================
void syncTime() {
  Serial.print("[NTP] Syncing time");

  configTime(GMT_OFFSET_SEC, DAYLIGHT_OFFSET, NTP_SERVER);

  struct tm timeinfo;
  int retries = 0;

  while (!getLocalTime(&timeinfo) && retries < 10) {
    Serial.print(".");
    delay(1000);
    retries++;
  }

  if (retries < 10) {
    timeSynced = true;

    char buf[25];
    strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);

    Serial.println("\n[NTP] Synced: " + String(buf));
  } else {
    timeSynced = false;
    Serial.println("\n[NTP] Sync failed");
  }
}

String getTimestamp() {
  if (!timeSynced) {
    return "1970-01-01T00:00:00Z";
  }

  struct tm timeinfo;

  if (!getLocalTime(&timeinfo)) {
    return "1970-01-01T00:00:00Z";
  }

  char buf[25];
  strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);

  return String(buf);
}

// ================================================================
// MQTT
// ================================================================
bool connectMQTT() {
  if (mqttClient.connected()) {
    return true;
  }

  Serial.print("[MQTT] Connecting...");

  bool ok = mqttClient.connect(MQTT_CLIENT_ID, MQTT_USER, MQTT_PASSWORD);

  if (ok) {
    Serial.println(" connected");
    ledBlink(2, 200);
  } else {
    Serial.println(" failed, rc=" + String(mqttClient.state()));
  }

  return ok;
}

// ================================================================
// SENSORS
// ================================================================
float readTemperature() {
  float v = dht.readTemperature();
  return isnan(v) ? -999.0 : v;
}

float readHumidity() {
  float v = dht.readHumidity();
  return isnan(v) ? -999.0 : v;
}

float readCO2() {
  int raw = analogRead(MQ135_PIN);

  if (raw <= 0) {
    return -999.0;
  }

  return map(raw, 0, 4095, 400, 5000);
}

// ================================================================
// SEND DATA
// ================================================================
void sendData() {
  float temp = readTemperature();
  float hum  = readHumidity();
  float co2  = readCO2();

  String timestamp = getTimestamp();

  StaticJsonDocument<256> doc;

  doc["co2"]         = (co2  == -999.0) ? 0 : co2;
  doc["temperature"] = (temp == -999.0) ? 0 : temp;
  doc["humidity"]    = (hum  == -999.0) ? 0 : hum;
  doc["mac"]         = macAddress;
  doc["timestamp"]   = timestamp;

  char payload[256];
  serializeJson(doc, payload, sizeof(payload));

  if (mqttClient.publish(mqttTopic.c_str(), payload, true)) {
    Serial.println("\n======== Sensor Readings ========");
    Serial.println("Topic   : " + mqttTopic);
    Serial.println("Payload : " + String(payload));
    Serial.println("=================================\n");

    ledBlink(1, 500);
  } else {
    Serial.println("[MQTT] Publish failed");
    ledBlink(5, 100);
  }
}

// ================================================================
// SETUP
// ================================================================
void setup() {
  Serial.begin(115200);

  pinMode(LED_PIN, OUTPUT);
  ledOff();

  dht.begin();
  delay(2000);

  if (!connectWiFi()) {
    delay(10000);
    ESP.restart();
  }

  syncTime();

  mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
  mqttClient.setBufferSize(512);
  mqttClient.setKeepAlive(60);
  mqttClient.setSocketTimeout(10);

  connectMQTT();

  Serial.println("[SETUP] Ready\n");
}

// ================================================================
// LOOP
// ================================================================
void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    if (connectWiFi()) {
      syncTime();
    } else {
      delay(5000);
      return;
    }
  }

  if (!mqttClient.connected()) {
    unsigned long now = millis();

    if (now - lastReconnect > MQTT_RETRY_DELAY) {
      lastReconnect = now;
      connectMQTT();
    }
  }

  mqttClient.loop();

  if (millis() - lastSendTime >= SEND_INTERVAL) {
    lastSendTime = millis();

    if (mqttClient.connected()) {
      sendData();
    } else {
      Serial.println("[LOOP] MQTT not connected, skipping");
    }
  }
}
