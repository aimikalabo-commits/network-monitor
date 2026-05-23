import socket
import time
from concurrent.futures import ThreadPoolExecutor
from functools import partial

# The most common TCP ports and the services that use them
KNOWN_PORTS = {
    21:   "FTP",
    22:   "SSH",
    23:   "Telnet",
    25:   "SMTP",
    53:   "DNS",
    80:   "HTTP",
    110:  "POP3",
    143:  "IMAP",
    443:  "HTTPS",
    445:  "SMB",
    3306: "MySQL",
    3389: "RDP",
    5432: "PostgreSQL",
    8080: "HTTP-Alt",
    8443: "HTTPS-Alt",
}

# How long (seconds) to wait for each connection attempt before giving up
TIMEOUT = 0.5


def scan_port(host: str, port: int) -> dict:
    """
    Try to open a TCP connection to host:port.

    socket.connect_ex() returns:
      0            → connection succeeded → port is OPEN
      non-zero     → connection refused or timed out → port is CLOSED
    """
    service = KNOWN_PORTS.get(port, "Unknown")
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(TIMEOUT)
        code = sock.connect_ex((host, port))
        sock.close()
        return {"port": port, "service": service, "status": "open" if code == 0 else "closed"}
    except Exception:
        return {"port": port, "service": service, "status": "closed"}


def scan_host(host: str, ports: list = None) -> dict:
    """
    Scan multiple ports on host in parallel.
    All ports are probed at the same time using threads, so scanning
    15 ports takes ~0.5 s instead of ~7.5 s.
    """
    if not host:
        return {"error": "Host is required."}

    if ports is None:
        ports = sorted(KNOWN_PORTS.keys())

    # Resolve the hostname to an IP address first.
    # If this fails (e.g. typo), we return an error immediately.
    try:
        resolved_ip = socket.gethostbyname(host)
    except socket.gaierror:
        return {"error": f"Cannot resolve hostname: {host}"}

    start = time.time()

    # partial(scan_port, resolved_ip) creates a one-argument function
    # that already has the host "baked in", so pool.map just passes each port.
    probe = partial(scan_port, resolved_ip)
    with ThreadPoolExecutor(max_workers=min(len(ports), 50)) as pool:
        results = list(pool.map(probe, ports))

    elapsed_ms = round((time.time() - start) * 1000)

    # Show open ports first, then closed, both sorted by port number
    results.sort(key=lambda r: (0 if r["status"] == "open" else 1, r["port"]))
    open_count = sum(1 for r in results if r["status"] == "open")

    return {
        "host":         host,
        "resolved_ip":  resolved_ip,
        "scan_time_ms": elapsed_ms,
        "open_count":   open_count,
        "results":      results,
    }
