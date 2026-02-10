# ESP32 Biometric Voting System Integration Guide

## Overview

This document explains the complete integration between the Next.js frontend application and the ESP32 fingerprint scanner hardware.

## System Architecture

```
ESP32 (Fingerprint Sensor)
    ↓ (WiFi HTTP Requests)
Next.js API Route (/api/esp32)
    ↓ (State Management)
Frontend Pages (/register, /verify)
    ↓ (Polling)
Voter Database (/data/voters.json)
```

## Communication Flow

### 1. ESP32 Setup (ESP32_CODE.ino)

The provided `ESP32_CODE.ino` file contains the complete code for the ESP32.

The ESP32 Arduino sketch:
- Connects to WiFi using SSID/password
- Polls the server at `/api/esp32?action=status` every 1 second
- Operates in three modes: `standby`, `register`, `verify`
- Sends scan results to `/api/esp32` with POST request

**Hardware Requirements:**
- ESP32 Development Board
- Optical Fingerprint Sensor (e.g., R307, R503)
- Connections:
  - Sensor VCC -> ESP32 3.3V (or 5V)
  - Sensor GND -> ESP32 GND
  - Sensor TX -> ESP32 GPIO 16 (RX2)
  - Sensor RX -> ESP32 GPIO 17 (TX2)

**Setup Steps:**
1. Open `ESP32_CODE.ino` in Arduino IDE.
2. Install the **ArduinoJson** library via Library Manager.
3. Install the **Adafruit Fingerprint Sensor Library**.
4. Update the configuration lines at the top of the file:
   ```cpp
   const char* ssid = "YOUR_WIFI_NAME";
   const char* password = "YOUR_WIFI_PASSWORD";
   String serverBaseUrl = "http://YOUR_COMPUTER_IP:3000/api/esp32"; 
   ```
5. Upload to ESP32.

### 2. API Endpoint (/api/esp32/route.ts)

#### GET Requests

**Status Check:**
```
GET /api/esp32?action=status
Response: { mode: "verify"|"register"|"standby", enroll_id: number }
```

**Poll Results:**
```
GET /api/esp32?action=poll_result
Response: { action, type: "verify"|"enroll", id, status: "success"|"failed"|"error" }
```

#### POST Requests

**Set Mode:**
```
POST /api/esp32
Body: { action: "set_mode", mode: "register"|"verify", id: number }
```

**Send Scan Result (from ESP32):**
```
POST /api/esp32
Body: { action: "result", type: "verify"|"enroll", id: number, status: "success"|"failed" }
```

### 3. Frontend Integration

#### Registration Flow (`/register`)

1. User enters voter details and captures face
2. Clicks "Start Fingerprint Enrollment" button
3. Frontend calls `setESP32Mode('register', voterId)`
4. ESP32 receives mode change and enters enrollment mode
5. User places finger on ESP32 sensor twice
6. ESP32 sends `{ action: "result", type: "enroll", id, status: "success" }`
7. Frontend polling detects result and marks fingerprint as captured
8. User submits form with fingerprint ID stored in database

```typescript
// In /register page
const startFingerprintEnrollment = async () => {
  const newVoterId = `V${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`
  setVoterId(newVoterId)
  setEnrollmentInProgress(true)
  await setESP32Mode('register', parseInt(newVoterId.substring(1)))
}
```

#### Verification Flow (`/verify`)

1. Officer opens verification dashboard
2. Frontend sets ESP32 to `verify` mode
3. ESP32 continuously scans for fingerprints
4. When user places finger, ESP32 searches enrolled fingerprints
5. ESP32 sends `{ action: "result", type: "verify", id, status: "success" }`
6. Frontend polls and retrieves voter details using fingerprint ID
7. Officer confirms voter identity and authorizes vote

```typescript
// In /verify page
useEffect(() => {
  setESP32Mode('verify')
}, [])

// Polling loop
setInterval(async () => {
  const result = await pollESP32Result()
  if (result.status === 'success' && result.type === 'verify') {
    verifyUser(result.id)
  }
}, 1000)
```

## Database Schema

### Voters Table Structure

```json
{
  "voterId": "V001",
  "name": "John Doe",
  "dob": "1990-05-15",
  "fingerprintId": 12,
  "faceDescriptor": [0.1, 0.2, ...],
  "photoUrl": "data:image/jpeg;base64,...",
  "constituency": "District A",
  "gender": "Male",
  "age": 34,
  "hasVoted": false,
  "createdAt": "2024-01-15T10:00:00Z"
}
```

**Key Fields:**
- `fingerprintId`: Maps to ESP32 fingerprint template ID (1-127)
- `photoUrl`: Base64 encoded face photo for verification
- `faceDescriptor`: Array for face recognition feature vector

## Utility Functions

### ESP32 Library (`/lib/esp32.ts`)

```typescript
import { setESP32Mode, pollESP32Result, getESP32Status } from '@/lib/esp32'

// Set ESP32 to register mode with voter ID 42
await setESP32Mode('register', 42)

// Poll for latest scan result
const result = await pollESP32Result()

// Get current ESP32 status
const status = await getESP32Status()
```

## Hardware Pinouts

### ESP32 to Fingerprint Sensor (UART2)
- RX2 (Pin 16) → Sensor TX
- TX2 (Pin 17) → Sensor RX
- GND → Sensor GND
- 5V → Sensor VCC

### ESP32 WiFi
- Built-in WiFi module (2.4 GHz)
- SSID and password configured in char.cpp

## Troubleshooting

### ESP32 Not Connecting to Server
1. Verify WiFi credentials in char.cpp
2. Check server IP address (use `ipconfig` on Windows or `ifconfig` on Linux)
3. Ensure firewall allows port 3000
4. Check serial monitor for connection errors

### Fingerprint Enrollment Failing
1. Ensure fingers are clean and dry
2. Use consistent finger placement (same area each time)
3. Sensor may require calibration - check Adafruit documentation
4. Verify sensor is powered correctly (5V, proper ground)

### Verification Taking Too Long
1. Check ESP32 polling interval (currently 1 second)
2. Verify WiFi signal strength
3. Ensure server is running and `/api/esp32` is responding
4. Check browser console for polling errors

## Security Considerations

1. **Fingerprint Data**: Stored locally on ESP32 sensor (cannot be extracted)
2. **API Authentication**: Consider adding API key validation in production
3. **HTTPS**: Use HTTPS in production (not HTTP)
4. **Network**: Deploy on secure local network only
5. **Database**: Store voter data securely with proper access controls

## Future Enhancements

1. Add multi-match fingerprint database search
2. Implement soft failover for ESP32 disconnections
3. Add fingerprint quality feedback to users
4. Implement two-factor authentication (face + fingerprint)
5. Add remote ESP32 management capabilities
6. Support multiple ESP32 sensors in one polling system

## Testing the Integration

### Step 1: Start Development Server
```bash
npm run dev
```

### Step 2: Configure ESP32
Update char.cpp with:
- Your WiFi SSID and password
- Your laptop's IP address (check with ipconfig/ifconfig)
- Ensure Serial Monitor shows "WiFi Connected!"

### Step 3: Test Registration
1. Open http://localhost:3000/register
2. Fill in voter details
3. Capture face
4. Click "Start Fingerprint Enrollment"
5. Place finger on sensor (twice)
6. Verify successful enrollment message

### Step 4: Test Verification
1. Open http://localhost:3000/verify
2. Place finger on sensor
3. Verify voter details appear
4. Click "Authorize Vote"
5. Confirm vote authorization

## API Response Examples

### Successful Enrollment
```json
{
  "action": "result",
  "type": "enroll",
  "id": 42,
  "status": "success"
}
```

### Successful Verification
```json
{
  "action": "result",
  "type": "verify",
  "id": 12,
  "status": "success"
}
```

### Status Request
```json
{
  "mode": "register",
  "enroll_id": 42
}
```

## References

- [Adafruit Fingerprint Sensor Documentation](https://adafruit.com/products/751)
- [ESP32 Arduino IDE Setup](https://docs.espressif.com/projects/arduino-esp-idf/en/latest/esp32/boards.html)
- [ArduinoJson Library](https://arduinojson.org/)
