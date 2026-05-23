import subprocess
import re
import platform
from concurrent.futures import ThreadPoolExecutor

DEFAULT_HOSTS = ["8.8.8.8", "1.1.1.1", "google.com", "localhost"]


def _ping_cmd(host: str) -> list:
    """Return the right ping command for the current OS."""
    system = platform.system()
    if system == "Windows":
        return ["ping", "-n", "1", "-w", "2000", host]
    elif system == "Darwin":
        # macOS: -W is timeout in milliseconds
        return ["ping", "-c", "1", "-W", "2000", host]
    else:
        # Linux: -W is timeout in seconds
        return ["ping", "-c", "1", "-W", "2", host]


def ping_host(host: str) -> dict:
    """
    Ping one host once.
    Returns {"host", "status": "up"|"down", "latency_ms": float|None}
    """
    try:
        result = subprocess.run(
            _ping_cmd(host),
            capture_output=True,
            text=True,
            timeout=5,
        )
        if result.returncode == 0:
            # Extract RTT from a line like "64 bytes from ...: time=12.4 ms"
            match = re.search(r"time[=<]([\d.]+)\s*ms", result.stdout)
            latency = round(float(match.group(1)), 1) if match else None
            return {"host": host, "status": "up", "latency_ms": latency}
        return {"host": host, "status": "down", "latency_ms": None}
    except Exception:
        return {"host": host, "status": "down", "latency_ms": None}


def ping_all(hosts: list = None) -> dict:
    """
    Ping all hosts in parallel (so four pings take ~2s, not ~8s).
    Returns aggregated results plus summary counts.
    """
    if hosts is None:
        hosts = DEFAULT_HOSTS

    # ThreadPoolExecutor runs each ping_host() call in its own thread
    with ThreadPoolExecutor(max_workers=len(hosts)) as pool:
        results = list(pool.map(ping_host, hosts))

    up_results = [r for r in results if r["status"] == "up"]
    latencies = [r["latency_ms"] for r in up_results if r["latency_ms"] is not None]
    avg = round(sum(latencies) / len(latencies), 1) if latencies else None

    return {
        "results": results,
        "hosts_up": len(up_results),
        "hosts_down": len(results) - len(up_results),
        "avg_latency": avg,
    }
