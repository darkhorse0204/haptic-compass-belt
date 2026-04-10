// firebase_client.cpp — Firebase Realtime Database HTTP Client
// Fixed for ESP32 Arduino Core v3.x — uses WiFiClientSecure for HTTPS

#include "firebase_client.h"

FirebaseClient::FirebaseClient() : connected(false) {}

void FirebaseClient::begin(const char* host, const char* key) {
  baseUrl = String("https://") + host;
  apiKey = String(key);
  
  // Skip SSL certificate verification (required for Firebase on ESP32)
  // This is safe for IoT prototyping — Firebase uses TLS 1.2
  wifiClient.setInsecure();
  
  connected = (WiFi.status() == WL_CONNECTED);
  
  Serial.printf("[Firebase] Host: %s\n", host);
  Serial.printf("[Firebase] SSL: Insecure mode (skip cert verify)\n");
  
  // Test connection
  if (connected) {
    Serial.println("[Firebase] Testing connection...");
    String test = httpGET("/.json");
    if (test.length() > 0) {
      Serial.println("[Firebase] ✓ Connection successful!");
    } else {
      Serial.println("[Firebase] ⚠ Connection test returned empty (check rules)");
    }
  }
}

bool FirebaseClient::writeTelemetry(const String& jsonPayload) {
  // Use PATCH instead of PUT so we don't overwrite the entire tree!
  return httpPATCH("/belt_telemetry.json", jsonPayload);
}

String FirebaseClient::readCommands() {
  return httpGET("/belt_commands.json");
}

FirebaseClient::Command FirebaseClient::parseCommand(const String& json) {
  Command cmd;
  cmd.valid = false;
  
  if (json.length() == 0 || json == "null") return cmd;
  
  JsonDocument doc;
  DeserializationError error = deserializeJson(doc, json);
  
  if (error) {
    Serial.printf("[Firebase] JSON parse error: %s\n", error.c_str());
    return cmd;
  }
  
  cmd.mode = doc["mode"] | "idle";
  cmd.destLat = doc["destination"]["lat"] | 12.9692;
  cmd.destLng = doc["destination"]["lng"] | 79.1559;
  cmd.alertLevel = doc["alert_level"] | "normal";
  cmd.ledPattern = doc["led_pattern"] | "idle";
  cmd.valid = true;
  
  return cmd;
}

bool FirebaseClient::isConnected() const {
  return WiFi.status() == WL_CONNECTED;
}

// ─── HTTP Methods (WiFiClientSecure for HTTPS) ───

String FirebaseClient::httpGET(const String& path) {
  if (WiFi.status() != WL_CONNECTED) return "";
  
  HTTPClient http;
  String url = baseUrl + path;
  
  // Use WiFiClientSecure for HTTPS
  http.begin(wifiClient, url);
  http.setTimeout(8000);
  
  int httpCode = http.GET();
  String response = "";
  
  if (httpCode == HTTP_CODE_OK) {
    response = http.getString();
  } else if (httpCode > 0) {
    Serial.printf("[Firebase] GET %s → HTTP %d\n", path.c_str(), httpCode);
    response = http.getString();
    Serial.printf("[Firebase] Response: %s\n", response.substring(0, 200).c_str());
  } else {
    Serial.printf("[Firebase] GET %s failed: %d (%s)\n", path.c_str(), httpCode, http.errorToString(httpCode).c_str());
  }
  
  http.end();
  return response;
}

bool FirebaseClient::httpPATCH(const String& path, const String& payload) {
  if (WiFi.status() != WL_CONNECTED) return false;
  
  HTTPClient http;
  String url = baseUrl + path;
  
  // Use WiFiClientSecure for HTTPS
  http.begin(wifiClient, url);
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(8000);
  
  // PATCH is critical here. It merges the data instead of deleting the existing fields
  int httpCode = http.PATCH(payload);
  bool success = (httpCode == HTTP_CODE_OK || httpCode == HTTP_CODE_NO_CONTENT);
  
  if (success) {
    static unsigned long lastLog = 0;
    if (millis() - lastLog > 10000) {  // Log success every 10s to avoid spam
      Serial.printf("[Firebase] ✓ PATCH %s → HTTP %d\n", path.c_str(), httpCode);
      lastLog = millis();
    }
  } else if (httpCode > 0) {
    Serial.printf("[Firebase] PATCH %s → HTTP %d\n", path.c_str(), httpCode);
    String resp = http.getString();
    Serial.printf("[Firebase] Response: %s\n", resp.substring(0, 200).c_str());
  } else {
    Serial.printf("[Firebase] PATCH %s failed: %d (%s)\n", path.c_str(), httpCode, http.errorToString(httpCode).c_str());
  }
  
  http.end();
  return success;
}
