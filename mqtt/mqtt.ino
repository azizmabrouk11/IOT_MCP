
// Libraries: PubSubClient (by Nick O'Leary) -> install from Library Manager
#include <ESP8266WiFi.h>
#include <PubSubClient.h>
#include <Wire.h>
#include <DHT.h>

// ---- CONFIG: change these ----
const char* WIFI_SSID = "dlink-C9A8";
const char* WIFI_PASS = "bjcbg71291";
const char* MQTT_HOST = "192.168.0.142";   // IP of the PC running Mosquitto
const int   MQTT_PORT = 1883;

const char* TOPIC_CMD   = "home/led/cmd";    // receives "ON" / "OFF"
const char* TOPIC_STATE = "home/led/state";  // publishes "ON" / "OFF"
const char* MQTT_USER = nullptr;           // set both if you enable auth
const char* MQTT_PASS = nullptr;
#define ROOM "salon"

// Pins (NodeMCU labels)
#define PIN_SDA     D2   // GPIO4  -> GY-521 SDA
#define PIN_SCL     D1   // GPIO5  -> GY-521 SCL
#define PIN_DHT     D5   // GPIO14
#define PIN_PIR     D6   // GPIO12
#define PIN_R       D7   // GPIO13
#define PIN_G       D8   // GPIO15 (boot pin: must be LOW at boot)
#define PIN_B       D3   // GPIO0  (boot pin: must be HIGH at boot)
#define PIN_BUZZER  D0   // GPIO16
#define PIN_FAN     D4   // GPIO2  = built-in LED, ACTIVE-LOW
#define PIN_LDR     A0   // only analog pin, 0..1023

// Hardware quirks - flip if behaviour is inverted
#define PIN_SDA     D2   // GPIO4  -> GY-521 SDA
#define PIN_SCL     D1   // GPIO5  -> GY-521 SCL
#define PIN_DHT     D5   // GPIO14
#define PIN_PIR     D6   // GPIO12
#define PIN_R       D7   // GPIO13
#define PIN_G       D8   // GPIO15 (boot pin: must be LOW at boot)
#define PIN_B       D3   // GPIO0  (boot pin: must be HIGH at boot)
#define PIN_BUZZER  D0   // GPIO16
#define PIN_FAN     D4   // GPIO2  = built-in LED, ACTIVE-LOW
#define PIN_LDR     A0   // only analog pin, 0..1023

// Hardware quirks - flip if behaviour is inverted
#define RGB_COMMON_ANODE  false
#define LDR_INVERT        false   // true if higher voltage = darker

// Tuning
#define SENSOR_PERIOD_MS   5000
#define IMU_PERIOD_MS      20
#define SHOCK_THRESHOLD_G  0.5f   // |magnitude - 1g| above this = shock
#define TILT_ALARM_DEG     15.0f  // change vs. armed baseline = "lifted"
#define ARM_GRACE_MS       5000   // time to step away after arming
#define EVENT_HOLD_MS      3000   // lockout between shock events
#define ALARM_MS           3000
#define DEBUG_IMU          true   // print raw accel values every second (Serial Monitor)
#define BUZZER_MAX_MS      5000   // hard limit enforced on the device
// ---------------------------------------------------------------------

uint8_t mpuAddr = 0x68;   // auto-detected: 0x68 (AD0 low/open) or 0x69 (AD0 high)

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);
DHT dht(PIN_DHT, DHT11);

// ---- state ----
bool fanOn = false;
bool buzzerOn = false;
unsigned long buzzerOffAt = 0;
int rgbR = 0, rgbG = 0, rgbB = 0;

bool armed = false;
unsigned long armedAt = 0;
float tiltBaseline = 0;
float currentTilt = 0;
bool shockActive = false;
unsigned long shockClearAt = 0;

bool lastPresence = false;
bool presenceInit = false;

unsigned long lastSensorPub = 0, lastImu = 0, lastMqttTry = 0;

// ---------------------- topic / publish helpers ----------------------
void topicFor(char* out, size_t n, const char* dev, const char* leaf) {
  snprintf(out, n, "home/%s/%s/%s", ROOM, dev, leaf);
}

void pubRaw(const char* dev, const char* leaf, const char* payload, bool retain) {
  char t[64];
  topicFor(t, sizeof(t), dev, leaf);
  mqtt.publish(t, payload, retain);
}

void pubNum(const char* dev, float v, const char* unit) {
  char b[64];
  snprintf(b, sizeof(b), "{\"value\":%.1f,\"unit\":\"%s\"}", v, unit);
  pubRaw(dev, "state", b, true);
}

void pubBool(const char* dev, bool v) {
  char b[32];
  snprintf(b, sizeof(b), "{\"value\":%s}", v ? "true" : "false");
  pubRaw(dev, "state", b, true);
}

void pubStr(const char* dev, const char* v) {
  char b[48];
  snprintf(b, sizeof(b), "{\"value\":\"%s\"}", v);
  pubRaw(dev, "state", b, true);
}

void pubRgbState() {
  char b[64];
  snprintf(b, sizeof(b), "{\"r\":%d,\"g\":%d,\"b\":%d}", rgbR, rgbG, rgbB);
  pubRaw("rgb", "state", b, true);
}

// ------------------------- actuators ---------------------------------
void setFan(bool on) {
  fanOn = on;
  digitalWrite(PIN_FAN, on ? LOW : HIGH);   // built-in LED is active-low
  pubStr("fan", on ? "ON" : "OFF");
}

void setBuzzer(bool on, unsigned long durationMs = BUZZER_MAX_MS) {
  buzzerOn = on;
  digitalWrite(PIN_BUZZER, on ? HIGH : LOW);
  if (on) {
    if (durationMs > BUZZER_MAX_MS) durationMs = BUZZER_MAX_MS;  // device-side limit
    buzzerOffAt = millis() + durationMs;
  }
  pubStr("buzzer", on ? "ON" : "OFF");
}

void writeChannel(int pin, int v) {
  analogWrite(pin, RGB_COMMON_ANODE ? 255 - v : v);
}

void setRgb(int r, int g, int b) {
  rgbR = r; rgbG = g; rgbB = b;
  writeChannel(PIN_R, r);
  writeChannel(PIN_G, g);
  writeChannel(PIN_B, b);
  pubRgbState();
}

void setArmed(bool on) {
  armed = on;
  if (on) {
    armedAt = millis();
    tiltBaseline = currentTilt;
  }
  pubStr("security", on ? "ARMED" : "DISARMED");
}

// ---------------------------- MPU6050 --------------------------------
bool mpuReady = false;
unsigned long lastMpuTry = 0;

bool i2cPresent(uint8_t addr) {
  Wire.beginTransmission(addr);
  return Wire.endTransmission() == 0;
}

void mpuInit() {
  lastMpuTry = millis();
  Wire.begin(PIN_SDA, PIN_SCL);
  Wire.setClock(100000);
  if (i2cPresent(0x68)) mpuAddr = 0x68;
  else if (i2cPresent(0x69)) mpuAddr = 0x69;
  else {
    Serial.println("MPU6050: nothing answers on I2C (0x68/0x69). Check VCC=3.3V, GND, SDA=D2, SCL=D1.");
    mpuReady = false;
    return;
  }
  Wire.beginTransmission(mpuAddr); Wire.write(0x75); Wire.endTransmission(false);   // WHO_AM_I
  Wire.requestFrom(mpuAddr, (uint8_t)1);
  uint8_t who = Wire.available() ? Wire.read() : 0xFF;
  Serial.printf("MPU6050 found at 0x%02X, WHO_AM_I=0x%02X\n", mpuAddr, who);
  Wire.beginTransmission(mpuAddr); Wire.write(0x6B); Wire.write(0x00); Wire.endTransmission();  // wake up
  delay(100);
  Wire.beginTransmission(mpuAddr); Wire.write(0x1C); Wire.write(0x08); Wire.endTransmission();  // +/-4g
  mpuReady = true;
}

bool mpuRead(float& ax, float& ay, float& az) {
  if (!mpuReady) return false;
  Wire.beginTransmission(mpuAddr);
  Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0) { mpuReady = false; return false; }   // will re-init
  if (Wire.requestFrom(mpuAddr, (uint8_t)6) != 6) return false;
  uint8_t b[6];
  for (int i = 0; i < 6; i++) b[i] = Wire.read();          // explicit order (no undefined evaluation order)
  int16_t x = (int16_t)((b[0] << 8) | b[1]);
  int16_t y = (int16_t)((b[2] << 8) | b[3]);
  int16_t z = (int16_t)((b[4] << 8) | b[5]);
  ax = x / 8192.0f; ay = y / 8192.0f; az = z / 8192.0f;
  return true;
}

void raiseSecurityEvent(const char* type, float value) {
  char b[96];
  snprintf(b, sizeof(b), "{\"type\":\"%s\",\"value\":%.2f,\"armed\":%s}",
           type, value, armed ? "true" : "false");
  pubRaw("security", "event", b, false);   // not retained: it is an event
  if (armed) setBuzzer(true, ALARM_MS);
}

void handleImu() {
  float ax, ay, az;
  if (!mpuRead(ax, ay, az)) return;
  float mag = sqrtf(ax * ax + ay * ay + az * az);
  currentTilt = atan2f(sqrtf(ax * ax + ay * ay), az) * 180.0f / PI;

  bool graceOver = !armed || (millis() - armedAt > ARM_GRACE_MS);

  if (DEBUG_IMU) {
    static unsigned long lastDbg = 0;
    if (millis() - lastDbg > 1000) {
      lastDbg = millis();
      Serial.printf("IMU ax=%.2f ay=%.2f az=%.2f |a|=%.2f tilt=%.1f\n", ax, ay, az, mag, currentTilt);
    }
  }

  // shock
  if (!shockActive && fabsf(mag - 1.0f) > SHOCK_THRESHOLD_G) {
    shockActive = true;
    shockClearAt = millis() + EVENT_HOLD_MS;
    pubRaw("shock", "state", "{\"value\":true}", true);
    if (graceOver) raiseSecurityEvent("shock", mag);
  }
  if (shockActive && millis() > shockClearAt) {
    shockActive = false;
    pubRaw("shock", "state", "{\"value\":false}", true);
  }

  // tilt change while armed (object lifted / moved)
  if (armed && graceOver && fabsf(currentTilt - tiltBaseline) > TILT_ALARM_DEG) {
    raiseSecurityEvent("tilt", currentTilt - tiltBaseline);
    tiltBaseline = currentTilt;            // avoid re-triggering every cycle
  }
}

// --------------------------- sensors ---------------------------------
void publishSensors() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (!isnan(t)) pubNum("temp", t, "C");
  if (!isnan(h)) pubNum("humidity", h, "%");

  int raw = analogRead(PIN_LDR);              // 0..1023 on ESP8266
  float pct = raw * 100.0f / 1023.0f;
  if (LDR_INVERT) pct = 100.0f - pct;
  pubNum("light", pct, "%");

  if (mpuReady) pubNum("tilt", currentTilt, "deg");   // no reading = no fake 0
}

void handlePir() {
  bool p = digitalRead(PIN_PIR) == HIGH;
  if (!presenceInit || p != lastPresence) {
    presenceInit = true;
    lastPresence = p;
    pubBool("presence", p);
  }
}

// ----------------------- command handling ----------------------------
int jsonInt(const String& s, const char* key, int def) {
  String k = String("\"") + key + "\"";
  int i = s.indexOf(k);
  if (i < 0) return def;
  i = s.indexOf(':', i);
  if (i < 0) return def;
  return s.substring(i + 1).toInt();
}

void onMessage(char* topic, byte* payload, unsigned int len) {
  String msg;
  for (unsigned int i = 0; i < len; i++) msg += (char)payload[i];
  msg.trim();
  String t(topic);
  Serial.printf("[MQTT] %s -> %s\n", topic, msg.c_str());

  String up = msg; up.toUpperCase();

  if (t.endsWith("/fan/cmd")) {
    if (up == "ON") setFan(true);
    else if (up == "OFF") setFan(false);
  }
  else if (t.endsWith("/buzzer/cmd")) {
    if (up == "ON") setBuzzer(true);          // auto-off after BUZZER_MAX_MS
    else if (up == "OFF") setBuzzer(false);
  }
  else if (t.endsWith("/security/cmd")) {
    if (up == "ARM") setArmed(true);
    else if (up == "DISARM") { setArmed(false); setBuzzer(false); }
  }
  else if (t.endsWith("/rgb/cmd")) {
    int r = jsonInt(msg, "r", -1), g = jsonInt(msg, "g", -1), b = jsonInt(msg, "b", -1);
    if (r >= 0 && r <= 255 && g >= 0 && g <= 255 && b >= 0 && b <= 255) setRgb(r, g, b);
    else Serial.println("RGB command rejected (missing or out of range)");
  }
  // anything else is ignored: the device is the last line of defense
}

// ----------------------- connectivity --------------------------------
void connectWiFi() {
  Serial.printf("WiFi: connecting to %s", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.printf("\nWiFi OK, IP %s\n", WiFi.localIP().toString().c_str());
}

void subscribeAll() {
  char t[64];
  const char* cmds[] = {"fan", "rgb", "buzzer", "security"};
  for (auto c : cmds) {
    topicFor(t, sizeof(t), c, "cmd");
    mqtt.subscribe(t);
  }
}

void publishAllActuatorStates() {
  pubStr("fan", fanOn ? "ON" : "OFF");
  pubStr("buzzer", buzzerOn ? "ON" : "OFF");
  pubStr("security", armed ? "ARMED" : "DISARMED");
  pubRgbState();
  pubRaw("shock", "state", "{\"value\":false}", true);
}

void tryMqtt() {
  if (mqtt.connected() || millis() - lastMqttTry < 2000) return;
  lastMqttTry = millis();
  char willTopic[64];
  snprintf(willTopic, sizeof(willTopic), "home/%s/status", ROOM);
  Serial.print("MQTT: connecting... ");
  if (mqtt.connect("esp8266-smart-room", MQTT_USER, MQTT_PASS, willTopic, 1, true, "offline")) {
    Serial.println("OK");
    mqtt.publish(willTopic, "online", true);
    subscribeAll();
    publishAllActuatorStates();
  } else {
    Serial.printf("failed rc=%d\n", mqtt.state());
  }
}

// ------------------------------ main ---------------------------------
void setup() {
  Serial.begin(115200);

  pinMode(PIN_FAN, OUTPUT);     digitalWrite(PIN_FAN, HIGH);     // off (active-low)
  pinMode(PIN_BUZZER, OUTPUT);  digitalWrite(PIN_BUZZER, LOW);
  pinMode(PIN_PIR, INPUT);

  analogWriteRange(255);                                          // 0..255 like the ESP32 version
  pinMode(PIN_R, OUTPUT); pinMode(PIN_G, OUTPUT); pinMode(PIN_B, OUTPUT);
  setRgb(0, 0, 0);                                                // MQTT not up yet: state sent on connect

  dht.begin();
  mpuInit();

  connectWiFi();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setBufferSize(512);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  tryMqtt();
  mqtt.loop();

  unsigned long now = millis();

  if (buzzerOn && now > buzzerOffAt) setBuzzer(false);   // enforce max duration

  if (!mpuReady && now - lastMpuTry > 5000) mpuInit();   // keep retrying if the chip was not found

  if (now - lastImu >= IMU_PERIOD_MS) {
    lastImu = now;
    handleImu();
  }

  if (mqtt.connected()) {
    handlePir();
    if (now - lastSensorPub >= SENSOR_PERIOD_MS) {
      lastSensorPub = now;
      publishSensors();
    }
  }
}