// actuator_motors.cpp — Vibration Motor Control Implementation
// Compatible with ESP32 Arduino Core v3.x (new LEDC API)

#include "actuator_motors.h"

MotorController::MotorController() 
  : pinLeft(0), pinRight(0), currentLeftPWM(0), currentRightPWM(0),
    channelLeft(0), channelRight(1) {}

void MotorController::begin(int leftPin, int rightPin, int pwmFreq, int resolution) {
  pinLeft = leftPin;
  pinRight = rightPin;
  
  // ESP32 Arduino Core v3.x uses ledcAttach(pin, freq, resolution)
  ledcAttach(pinLeft, pwmFreq, resolution);
  ledcAttach(pinRight, pwmFreq, resolution);
  
  // Ensure motors are off initially
  stop();
  
  Serial.printf("[Motors] Initialized: L=GPIO%d R=GPIO%d\n", leftPin, rightPin);
}

void MotorController::setLeft(uint8_t pwm) {
  currentLeftPWM = pwm;
  ledcWrite(pinLeft, pwm);
}

void MotorController::setRight(uint8_t pwm) {
  currentRightPWM = pwm;
  ledcWrite(pinRight, pwm);
}

void MotorController::setBoth(uint8_t leftPwm, uint8_t rightPwm) {
  setLeft(leftPwm);
  setRight(rightPwm);
}

void MotorController::stop() {
  setLeft(0);
  setRight(0);
}

void MotorController::pulseLeft(uint8_t pwm, unsigned int durationMs) {
  setLeft(pwm);
  delay(durationMs);
  setLeft(0);
}

void MotorController::pulseRight(uint8_t pwm, unsigned int durationMs) {
  setRight(pwm);
  delay(durationMs);
  setRight(0);
}

uint8_t MotorController::getLeftPWM() const { return currentLeftPWM; }
uint8_t MotorController::getRightPWM() const { return currentRightPWM; }
bool MotorController::isLeftActive() const { return currentLeftPWM > 0; }
bool MotorController::isRightActive() const { return currentRightPWM > 0; }
