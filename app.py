from flask import Flask, render_template, jsonify, request
import platform
import datetime
from network.ping import ping_all
from network.interfaces import get_interfaces
from network.scanner import scan_host

app = Flask(__name__)


@app.route("/")
def index():
    context = {
        "hostname": platform.node(),
        "os": f"{platform.system()} {platform.release()}",
        "now": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }
    return render_template("index.html", **context)


@app.route("/api/ping")
def api_ping():
    """
    Pings all default hosts and returns JSON.
    JavaScript calls this endpoint every 10 seconds to keep the dashboard live.
    """
    return jsonify(ping_all())


@app.route("/api/interfaces")
def api_interfaces():
    """Returns all network interfaces with IP, subnet, and MAC address."""
    return jsonify(get_interfaces())


@app.route("/api/scan", methods=["POST"])
def api_scan():
    """
    Accepts JSON: {"host": "192.168.1.1"}
    Returns port scan results for that host.
    POST is used (not GET) because we are sending data to the server,
    not just requesting a resource.
    """
    body = request.get_json(silent=True) or {}
    host = str(body.get("host", "")).strip()[:253]  # max DNS hostname length
    if not host:
        return jsonify({"error": "host is required"}), 400
    return jsonify(scan_host(host))


if __name__ == "__main__":
    app.run(debug=True, port=5001)
