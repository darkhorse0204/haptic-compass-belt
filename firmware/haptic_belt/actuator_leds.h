// actuator_leds.h — LED Control Module

#ifndef ACTUATOR_LEDS_H
#define ACTUATOR_LEDS_H

#include <Arduino.h>

#define NUM_LEDS 4

class LEDController {
public:
  LEDController();
  
  void begin(int pin1, int pin2, int pin3, int pin4);
  
  void setLED(int index, bool state);
  void setAll(bool state);
  void setPattern(bool s1, bool s2, bool s3, bool s4);
  
  // Predefined patterns
  void patternIdle();           // All off
  void patternNavigation();     // LED 1,2 on
  void patternCompass(float yaw); // Shows North based on Yaw
  void patternDemoNavigation(); // Video recording sequence pattern
  void patternRandom();         // Random blinking
  void patternPanic();          // All blinking
  void patternArrived();        // Sequential chase
  
  bool getLEDState(int index) const;
  
  // Call in loop for blink/animation patterns
  void update();

private:
  int pins[NUM_LEDS];
  bool states[NUM_LEDS];
  
  enum Pattern { PAT_NONE, PAT_BLINK_ALL, PAT_CHASE, PAT_RANDOM, PAT_DEMO_NAV } currentPattern;
  unsigned long lastPatternUpdate;
  int patternStep;
};

#endif
