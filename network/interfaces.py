import psutil
import socket


def _cidr(netmask: str) -> str:
    """
    Convert a dotted-decimal netmask to CIDR prefix length.
    e.g. "255.255.255.0" → "/24"

    How it works: each octet is converted to binary and we count the 1-bits.
    255 = 11111111 (8 ones), 0 = 00000000 (0 ones).
    So 255.255.255.0 → 8+8+8+0 = 24 → "/24"
    """
    bits = sum(bin(int(b)).count("1") for b in netmask.split("."))
    return f"/{bits}"


def get_interfaces() -> list:
    """
    Return all network interfaces on this machine with their addresses.

    psutil.net_if_addrs()  → dict of { interface_name: [address objects] }
    psutil.net_if_stats()  → dict of { interface_name: stats (isup, speed, …) }

    Address families we care about:
      socket.AF_INET   → IPv4  (e.g. 192.168.1.5)
      psutil.AF_LINK   → MAC / hardware address (e.g. a4:b1:c2:d3:e4:f5)
    """
    addrs = psutil.net_if_addrs()
    stats = psutil.net_if_stats()
    result = []

    for name, addr_list in addrs.items():
        ipv4 = netmask = mac = None

        for addr in addr_list:
            if addr.family == socket.AF_INET:
                ipv4    = addr.address
                netmask = addr.netmask
            elif addr.family == psutil.AF_LINK:
                mac = addr.address if addr.address else None

        stat  = stats.get(name)
        is_up = bool(stat and stat.isup)

        result.append({
            "name":    name,
            "ip":      ipv4,
            "cidr":    _cidr(netmask) if netmask else None,
            "netmask": netmask,
            "mac":     mac,
            "status":  "up" if is_up else "down",
        })

    # Show active (up) interfaces first, then sort by name within each group
    result.sort(key=lambda x: (0 if x["status"] == "up" else 1, x["name"]))
    return result
