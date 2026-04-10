// actuator_leds.cpp — LED Control Implementation

#include "actuator_leds.h"

LEDController::LEDController() 
  : currentPattern(PAT_NONE), lastPatternUpdate(0), patternStep(0) {
  for (int i = 0; i < NUM_LEDS; i++) {
    pins[i] = 0;
    states[i] = false;
  }
}

void LEDController::begin(int pin1, int pin2, int pin3, int pin4) {
  pins[0] = pin1; pins[1] = pin2; pins[2] = pin3; pins[3] = pin4;
  
  for (int i = 0; i < NUM_LEDS; i++) {
    pinMode(pins[i], OUTPUT);
    digitalWrite(pins[i], LOW);
  }
  
  Serial.printf("[LEDs] Initialized: GPIO%d, GPIO%d, GPIO%d, GPIO%d\n", pin1, pin2, pin3, pin4);
}

void LEDController::setLED(int index, bool state) {
  if (index < 0 || index >= NUM_LEDS) return;
  states[index] = state;
  digitalWrite(pins[index], state ? HIGH : LOW);
}

void LEDController::setAll(bool state) {
  for (int i = 0; i < NUM_LEDS; i++) {
    setLED(i, state);
  }
}

void LEDController::setPattern(bool s1, bool s2, bool s3, bool s4) {
  setLED(0, s1); setLED(1, s2); setLED(2, s3); setLED(3, s4);
}

void LEDController::patternIdle() {
  currentPattern = PAT_NONE;
  setAll(false);
}

void LEDController::patternNavigation() {
  currentPattern = PAT_NONE;
  setPattern(true, true, false, false);
}

void LEDController::patternPanic() {
  currentPattern = PAT_BLINK_ALL;
}

void LEDController::patternArrived() {
  currentPattern = PAT_CHASE;
  patternStep = 0;
}

bool LEDController::getLEDState(int index) const {
  if (index < 0 || index >= NUM_LEDS) return false;
  return states[index];
}

void LEDController::update() {
  unsigned long now = millis();
  
  switch (currentPattern) {
    case PAT_BLINK_ALL:
      if (now - lastPatternUpdate >= 250) {
        lastPatternUpdate = now;
        bool newState = !states[0];
        setAll(newState);
      }
      break;
      
    case PAT_CHASE:
      if (now - lastPatternUpdate >= 150) {
        lastPatternUpdate = now;
        setAll(false);
        setLED(patternStep % NUM_LEDS, true);
        patternStep++;
        if (patternStep >= NUM_LEDS * 3) {
          currentPattern = PAT_NONE;
          setAll(true);
        }
      }
      break;
      
    default:
      break;
  }
}
