// actuator_motors.h — Vibration Motor Control via 2N2222 NPN Transistor

#ifndef ACTUATOR_MOTORS_H
#define ACTUATOR_MOTORS_H

#include <Arduino.h>

class MotorController {
public:
  MotorController();
  
  void begin(int leftPin, int rightPin, int pwmFreq = 5000, int resolution = 8);
  
  // Set individual motor PWM (0-255)
  void setLeft(uint8_t pwm);
  void setRight(uint8_t pwm);
  
  // Set both motors
  void setBoth(uint8_t leftPwm, uint8_t rightPwm);
  
  // Stop both motors immediately
  void stop();
  
  // Pulse a motor (on for durationMs, then off)
  void pulseLeft(uint8_t pwm, unsigned int durationMs);
  void pulseRight(uint8_t pwm, unsigned int durationMs);
  
  // Get current state
  uint8_t getLeftPWM() const;
  uint8_t getRightPWM() const;
  bool isLeftActive() const;
  bool isRightActive() const;

private:
  int pinLeft, pinRight;
  uint8_t currentLeftPWM, currentRightPWM;
  int channelLeft, channelRight;
};

#endif
