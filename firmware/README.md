# Firmware

This directory is reserved for embedded code, device-side firmware, and microcontroller configuration related to AntiCarbon sensor nodes and gateway devices.

## ESP32 sensor node

The ESP32 firmware is in:

```text
firmware/esp32-sensor-node/esp32-sensor-node.ino
```

It reads:

- DHT22 temperature on GPIO 21
- DHT22 humidity on GPIO 21
- MQ135 analog value on GPIO 35

It publishes MQTT payloads to:

```text
anticarbon/devices/{ESP32_MAC}/data
```

Example payload:

```json
{
  "co2": 415,
  "temperature": 26.5,
  "humidity": 60.3,
  "mac": "00:70:07:1A:EF:44",
  "timestamp": "2026-05-03T19:50:11Z"
}
```

## Arduino IDE setup

Install these libraries from Library Manager:

- PubSubClient
- ArduinoJson
- DHT sensor library
- Adafruit Unified Sensor

Before uploading, create the local firmware environment file:

```text
cp firmware/esp32-sensor-node/.env.example firmware/esp32-sensor-node/.env
```

Then edit `firmware/esp32-sensor-node/.env` with your real Wi-Fi and MQTT values.

The `.env` file is ignored by Git and must not be committed. It uses C/C++ `#define` syntax because Arduino includes it directly from `esp32-sensor-node.ino`.

Select an ESP32 board, open `esp32-sensor-node.ino`, then upload.

After flashing, open Serial Monitor at `115200` baud and confirm the MAC address printed by the ESP32 exists in the backend device table.
