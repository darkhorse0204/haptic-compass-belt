// firebase_client.h — Firebase Realtime Database HTTP Client

#ifndef FIREBASE_CLIENT_H
#define FIREBASE_CLIENT_H

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

class FirebaseClient {
public:
  FirebaseClient();
  
  void begin(const char* host, const char* apiKey);
  
  // Write telemetry to /belt_telemetry
  bool writeTelemetry(const String& jsonPayload);
  
  // Read commands from /belt_commands
  String readCommands();
  
  // Parse command JSON
  struct Command {
    String mode;        // "idle", "guide_home", "panic"
    float destLat;
    float destLng;
    String alertLevel;
    String ledPattern;
    bool valid;
  };
  
  Command parseCommand(const String& json);
  
  bool isConnected() const;

private:
  String baseUrl;
  String apiKey;
  bool connected;
  WiFiClientSecure wifiClient;
  
  String httpGET(const String& path);
  bool httpPATCH(const String& path, const String& payload);
};

#endif
