#include <WiFi.h>
#include <HTTPClient.h>
#include <Adafruit_Fingerprint.h>
#include <ArduinoJson.h> // You MUST install "ArduinoJson" library via Library Manager

// --- USER CONFIGURATION ---
const char* ssid = "GNXS-2.4G-857B02";
const char* password = "B48618857B02";
// YOUR LAPTOP IP (Check via ipconfig/ifconfig). KEEP THE PORT 3000.
String serverBaseUrl = "http://192.168.1.40:3000/api/esp32"; 

// --- PINS (RX2=16, TX2=17 for your specific board) ---
HardwareSerial mySerial(2);
Adafruit_Fingerprint finger = Adafruit_Fingerprint(&mySerial);

// --- GLOBAL STATE ---
String currentMode = "standby"; // can be "standby", "register", "verify"
int nextEnrollId = 0;           // ID to save the new finger as
unsigned long lastPollTime = 0;

void setup() {
  Serial.begin(115200);
  
  // Initialize Sensor
  mySerial.begin(57600, SERIAL_8N1, 16, 17);
  if (finger.verifyPassword()) {
    Serial.println("Fingerprint Sensor Ready.");
  } else {
    Serial.println("Sensor not found. Check wiring.");
    while (1) { delay(1); }
  }

  // Initialize WiFi
  WiFi.begin(ssid, password);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi Connected!");
}

void loop() {
  // 1. Poll the Server every 1 second to check Mode
  if (millis() - lastPollTime > 1000) {
    checkServerStatus();
    lastPollTime = millis();
  }

  // 2. Execute Logic based on Mode
  if (currentMode == "register") {
    handleEnrollment();
  } 
  else if (currentMode == "verify") {
    handleVerification();
  }
  else if (currentMode == "clear_database") {
    handleClearDatabase();
  }
  
  delay(100); // Small delay to prevent CPU overheating
}

// --- NETWORK FUNCTIONS ---

void checkServerStatus() {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    // GET /api/esp32?action=status
    http.begin(serverBaseUrl + "?action=status"); 
    int httpCode = http.GET();

    if (httpCode == 200) {
      String payload = http.getString();
      // Parse JSON: {"mode": "register", "enroll_id": 101}
      StaticJsonDocument<200> doc;
      deserializeJson(doc, payload);
      
      String newMode = doc["mode"].as<String>();
      int newId = doc["enroll_id"];

      // Only print if mode changes to avoid spam
      if (newMode != currentMode) {
        Serial.println("Mode switched to: " + newMode);
        currentMode = newMode;
        if (newId > 0) nextEnrollId = newId;
      }
    }
    http.end();
  }
}

void sendScanResult(String type, int id, String status) {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverBaseUrl);
    http.addHeader("Content-Type", "application/json");
    
    // JSON: {"action": "result", "type": "verify", "id": 1, "status": "success"}
    String json = "{\"action\":\"result\", \"type\":\"" + type + "\", \"id\":" + String(id) + ", \"status\":\"" + status + "\"}";
    
    http.POST(json);
    http.end();
  }
}

void sendInstruction(String msg) {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverBaseUrl);
    http.addHeader("Content-Type", "application/json");
    String json = "{\"action\":\"instruction\", \"message\":\"" + msg + "\"}";
    http.POST(json);
    http.end();
  }
}

// --- FINGERPRINT LOGIC ---

void handleVerification() {
  uint8_t p = finger.getImage();
  if (p != FINGERPRINT_OK) return;

  p = finger.image2Tz();
  if (p != FINGERPRINT_OK) return;

  p = finger.fingerFastSearch();
  if (p == FINGERPRINT_OK) {
    Serial.print("Found ID #"); Serial.println(finger.fingerID);
    sendScanResult("verify", finger.fingerID, "success");
    // Add a delay so we don't send 50 requests for the same finger press
    delay(2000); 
  } else {
    Serial.println("Not Found.");
    sendScanResult("verify", 0, "failed");
    delay(2000);
  }
}

// --- MAINTENANCE ---

void handleClearDatabase() {
  Serial.println("Clearing Database...");
  finger.emptyDatabase();
  Serial.println("Database Empty!");
  sendScanResult("clear", 0, "success");
  currentMode = "standby"; 
}

void handleEnrollment() {
  Serial.print("Enrolling ID #"); Serial.println(nextEnrollId);
  sendInstruction("Place finger to start enrollment...");
  
  int p = -1;
  // Step 1: Wait for finger
  while (p != FINGERPRINT_OK) {
    p = finger.getImage();
    // Keep checking server in case user cancels on website
    if (millis() - lastPollTime > 1000) { checkServerStatus(); lastPollTime = millis(); if(currentMode != "register") return; }
  }

  p = finger.image2Tz(1);
  if (p != FINGERPRINT_OK) return;
  
  Serial.println("Remove finger");
  sendInstruction("Remove finger now");
  delay(2000);
  
  p = 0;
  while (p != FINGERPRINT_NOFINGER) {
    p = finger.getImage();
  }
  
  Serial.println("Place same finger again");
  sendInstruction("Place same finger again to confirm");
  p = -1;
  while (p != FINGERPRINT_OK) {
    p = finger.getImage();
  }

  p = finger.image2Tz(2);
  if (p != FINGERPRINT_OK) {
    Serial.println("Bad Image (Step 2)");
    sendInstruction("Bad image. Try again.");
    sendScanResult("enroll", 0, "failed");
    currentMode = "standby";
    return;
  }

  p = finger.createModel();
  if (p != FINGERPRINT_OK) {
    Serial.println("Fingers did not match!");
    sendInstruction("Fingerprints did not match.");
    sendScanResult("enroll", 0, "failed");
    currentMode = "standby";
    return;
  }

  p = finger.storeModel(nextEnrollId);
  if (p == FINGERPRINT_OK) {
    Serial.println("Stored!");
    sendInstruction("Success! Enrollment complete.");
    sendScanResult("enroll", nextEnrollId, "success");
    // Automatically switch back to standby locally to prevent loop
    currentMode = "standby"; 
  } else {
    Serial.println("Error storing");
    sendInstruction("Storage error.");
    sendScanResult("enroll", nextEnrollId, "error");
  }
}
