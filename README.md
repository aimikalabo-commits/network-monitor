# Network Monitor Dashboard

A real-time network monitoring dashboard built with Python Flask, HTML, CSS, and JavaScript. Developed as an undergraduate IT systems networking project.

## Features

- **Ping Monitor** — pings 4 hosts every 10 seconds, shows round-trip latency and up/down status
- **Latency History Chart** — live line chart tracking RTT over the last 20 readings (~3 minutes)
- **Network Interfaces** — reads all adapters on your machine: name, IP/CIDR, MAC address, status
- **Port Scanner** — scans 15 common TCP ports on any host you enter

## Prerequisites

- Python 3.9 or higher
- pip

## Installation

```bash
cd network-monitor
pip3 install -r requirements.txt
```

## Running

```bash
python3 app.py
```

Open your browser at **http://127.0.0.1:5001**

> Press `Ctrl+C` in the terminal to stop the server.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Dashboard page |
| GET | `/api/ping` | Ping all default hosts, returns JSON |
| GET | `/api/interfaces` | All network interfaces on this machine |
| POST | `/api/scan` | TCP port scan — body: `{"host": "192.168.1.1"}` |

## Project Structure

```
network-monitor/
├── app.py                       # Flask server and API routes
├── requirements.txt             # Python dependencies
├── network/
│   ├── ping.py                  # ICMP ping via subprocess + parallel threads
│   ├── interfaces.py            # Network interface reader via psutil
│   └── scanner.py               # TCP port scanner via socket
├── static/
│   ├── css/style.css            # Dark-theme dashboard styles
│   ├── img/favicon.svg          # Browser tab icon
│   ├── js/dashboard.js          # Live updates, Chart.js, polling
│   └── js/chart.umd.min.js      # Chart.js (bundled locally)
└── templates/
    └── index.html               # Jinja2 dashboard template
```

## Networking Concepts Covered

| Concept | Implementation |
|---------|---------------|
| ICMP / Ping | `network/ping.py` — subprocess calls OS `ping`, parses RTT |
| Round-trip time (RTT) | Ping monitor table and latency history chart |
| TCP three-way handshake | `network/scanner.py` — `socket.connect_ex()` probes each port |
| Well-known ports | Port scanner maps port numbers to service names |
| Network interfaces | `network/interfaces.py` — psutil reads adapters, IP, MAC |
| Subnet / CIDR notation | Netmask converted to `/24` style in interfaces module |
| DNS resolution | `socket.gethostbyname()` in port scanner |
| REST API design | Flask JSON endpoints consumed by browser fetch() |
| HTTP polling | `setInterval` in dashboard.js re-fetches data every 10 s |
| Parallel I/O | `ThreadPoolExecutor` runs pings and port probes concurrently |

## Technologies

**Backend**
- Python, Flask
- psutil (network interface info)
- subprocess, socket, concurrent.futures (networking primitives)

**Frontend**
- Vanilla JavaScript (Fetch API, DOM manipulation)
- Chart.js (latency history line chart)
- HTML5, CSS3 (Grid, custom properties, animations)
