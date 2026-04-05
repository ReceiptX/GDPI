# SpringSight Pi MVP Setup

This is the shortest path to a mountable SpringSight device MVP.

## Goal

Run the existing live monitor on a Raspberry Pi so one fixed garage door can:

- capture a door cycle from camera + mic
- analyze it locally
- upload the result to GarageGuard AI
- update the SpringSight dashboard and Door Fax history

## Hardware

- Raspberry Pi 5
- Camera Module 3 Wide or a supported USB webcam
- USB microphone or Pi-compatible mic board
- official power supply
- microSD or SSD boot drive
- fixed mounting hardware

## 1. Install base software

Use Raspberry Pi OS Bookworm. Then install system packages:

```bash
sudo apt update
sudo apt install -y \
  git \
  ffmpeg \
  python3-venv \
  python3-pip \
  libsndfile1 \
  portaudio19-dev
```

If you are using the Raspberry Pi camera module, enable the camera in Raspberry Pi configuration.

## 2. Clone the repo and install Python dependencies

```bash
sudo mkdir -p /opt/garage-door-ai
sudo chown "$USER":"$USER" /opt/garage-door-ai
git clone <your-repo-url> /opt/garage-door-ai
cd /opt/garage-door-ai
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r ml/requirements.txt
```

## 3. Create the live-monitor config

Start from the example file already in the repo:

```bash
mkdir -p /etc/springsight
cp ml/examples/springsight-live-config.example.json /etc/springsight/springsight-live.json
```

Update these fields in `/etc/springsight/springsight-live.json`:

- `deviceId`
- `apiBaseUrl`
- `cameraSource`
- `audioDevice`
- `captureDirectory`

## 4. Register the device in the web app

Use the live MVP page in GarageGuard AI:

- open `/springsight/live`
- register the door
- copy the real device ID into the config
- keep the Door Fax number with the install record

## 5. Capture the baseline

Run the baseline once and select the crop:

```bash
cd /opt/garage-door-ai
source .venv/bin/activate
python -m ml.scripts.springsight_live_monitor \
  --config /etc/springsight/springsight-live.json \
  --select-roi \
  --capture-baseline \
  --write-config
```

## 6. Run one test cycle

```bash
cd /opt/garage-door-ai
source .venv/bin/activate
python -m ml.scripts.springsight_live_monitor \
  --config /etc/springsight/springsight-live.json \
  --run-once
```

Confirm:

- the clip is written under `ml/output/live/...`
- the analysis uploads successfully
- the SpringSight dashboard updates
- the Door Fax record shows the new event

## 7. Install the service

Copy the systemd unit in `ops/springsight/springsight-monitor.service`:

```bash
sudo cp ops/springsight/springsight-monitor.service /etc/systemd/system/springsight-monitor.service
sudo systemctl daemon-reload
sudo systemctl enable springsight-monitor
sudo systemctl start springsight-monitor
sudo systemctl status springsight-monitor
```

## Notes

- Use a fixed straight-on camera view. Crooked framing creates false slope.
- Use USB mic input if you want the least driver friction.
- This product is informational only. Do not connect it to door controls or safety hardware.
