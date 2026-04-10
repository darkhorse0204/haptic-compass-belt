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
  if (states[index] == state) return; // Prevent unnecessary GPIO writes (stops flickering)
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

void LEDController::patternCompass(float yaw) {
  currentPattern = PAT_NONE;
  
  // Normalize yaw to 0-360
  while (yaw < 0) yaw += 360.0;
  while (yaw >= 360.0) yaw -= 360.0;
  
  // Split into 8 distinct 45-degree zones (N, NE, E, SE, S, SW, W, NW)
  if (yaw >= 337.5 || yaw < 22.5) {
    setPattern(true, false, false, false); // Facing North -> North is Front
  } else if (yaw >= 22.5 && yaw < 67.5) {
    setPattern(true, false, false, true); // Facing NorthEast -> North is Front-Left
  } else if (yaw >= 67.5 && yaw < 112.5) {
    setPattern(false, false, false, true); // Facing East -> North is Left
  } else if (yaw >= 112.5 && yaw < 157.5) {
    setPattern(false, false, true, true); // Facing SouthEast -> North is Back-Left
  } else if (yaw >= 157.5 && yaw < 202.5) {
    setPattern(false, false, true, false); // Facing South -> North is Back
  } else if (yaw >= 202.5 && yaw < 247.5) {
    setPattern(false, true, true, false); // Facing SouthWest -> North is Back-Right
  } else if (yaw >= 247.5 && yaw < 292.5) {
    setPattern(false, true, false, false); // Facing West -> North is Right
  } else if (yaw >= 292.5 && yaw < 337.5) {
    setPattern(true, true, false, false); // Facing NorthWest -> North is Front-Right
  }
}

void LEDController::patternPanic() {
  currentPattern = PAT_BLINK_ALL;
}

void LEDController::patternRandom() {
  currentPattern = PAT_RANDOM;
}

void LEDController::patternDemoNavigation() {
  if (currentPattern != PAT_DEMO_NAV) {
    currentPattern = PAT_DEMO_NAV;
    lastPatternUpdate = millis();
  }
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
      if (now - lastPatternUpdate >= 50) { // Very low delay for continuous strobe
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
      }
      break;
      
    case PAT_RANDOM:
      if (now - lastPatternUpdate >= 250) {
        lastPatternUpdate = now;
        setAll(false);
        int numToLight = random(1, 3); // Light up either 1 or 2 LEDs randomly
        for(int i = 0; i < numToLight; i++) {
          setLED(random(0, NUM_LEDS), true);
        }
      }
      break;
      
    case PAT_DEMO_NAV: {
      unsigned long elapsed = now - lastPatternUpdate;
      
      // Video Sequence: GPS traces out path, but LEDs must blink randomly!
      if (elapsed < 25000) {
        // Blink random LEDs every 250ms (independent of direction)
        if (now - patternStep >= 250) { // Using patternStep as an auxiliary timer for random ticks
          patternStep = now;
          setAll(false);
          int numToLight = random(1, 3);
          for(int i = 0; i < numToLight; i++) {
            setLED(random(0, NUM_LEDS), true);
          }
        }
      } else {
        // Switch to the 'Arrived' chase sequence (1->2->3->4 continuous)
        patternArrived();
      }
      break;
    }
      
    default:
      break;
  }
}
