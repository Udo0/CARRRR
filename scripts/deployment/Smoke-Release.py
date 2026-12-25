import base64
import hashlib
import json
import os
import re
import secrets
import struct
import subprocess
import sys
import time
import urllib.error
import urllib.request

from datetime import date
from pathlib import Path


BASE = "http://127.0.0.1:5087"


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


client = urllib.request.build_opener(
    urllib.request.ProxyHandler({}),
    NoRedirect(),
)


def request(path, expected=200, token=None, payload=None):
    headers = {}

    if token:
        headers["Authorization"] = "Bearer " + token

    data = None

    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode()

    req = urllib.request.Request(
        BASE + path,
        data=data,
        headers=headers,
    )

    try:
        response = client.open(req, timeout=20)
    except urllib.error.HTTPError as error:
        response = error

    with response:
        status = response.code
        body = response.read()
        cache = response.headers.get("Cache-Control", "")

    require(
        status == expected,
        f"{path}: expected {expected}, received {status}",
    )

    if path.startswith("/api/"):
        require("no-store" in cache.lower(), "API cache protection missing")

    return body


def get_json(*args, **kwargs):
    return json.loads(request(*args, **kwargs))


def fixture_hash(password):
    # ASP.NET Identity V3 test fixture only.
    salt = secrets.token_bytes(16)
    key = hashlib.pbkdf2_hmac(
        "sha512", password.encode(), salt, 100000, 32
    )
    return base64.b64encode(
        b"\x01" + struct.pack(">III", 2, 100000, 16) + salt + key
    ).decode()


def main():
    require(
        os.environ.get("GITHUB_ACTIONS") == "true",
        "This test runs only in GitHub Actions",
    )

    release = Path(sys.argv[1]).resolve()
    revision = os.environ["GITHUB_SHA"]

    require(
        re.fullmatch(r"[a-f0-9]{40}", revision),
        "Invalid release revision",
    )

    require(
        (release / "wwwroot/carrr-release.txt")
        .read_text().strip() == revision,
        "Release revision mismatch",
    )

    db_password = os.environ["SQLCMDPASSWORD"]

    require(
        re.fullmatch(r"Ci![a-f0-9]{48}", db_password),
        "Invalid temporary database credentials",
    )

    password = secrets.token_hex(24)

    env = {
        **os.environ,
        "DOTNET_ENVIRONMENT": "Production",
        "ASPNETCORE_ENVIRONMENT": "Production",
        "ASPNETCORE_URLS": BASE,
        "ConnectionStrings__CarrrDB":
            "Server=127.0.0.1,1433;"
            "Database=CarrrDB_Test;"
            f"User Id=sa;Password={db_password};"
            "Encrypt=True;TrustServerCertificate=True",
        "Jwt__Key": secrets.token_hex(64),
        "Jwt__Issuer": "CarrrProductionSmoke",
        "Jwt__Audience": "CarrrProductionSmoke",
        "Owner__PasswordHash": fixture_hash(password),
    }

    app = subprocess.Popen(
        ["dotnet", str(release / "Carrr.API.dll")],
        cwd=release,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.STDOUT,
    )

    try:
        for attempt in range(60):
            require(app.poll() is None, "Published application stopped")

            try:
                request("/login")
                break
            except urllib.error.URLError:
                time.sleep(2)
        else:
            raise RuntimeError("Application startup timeout")

        print("PASS: Published application startup")

        index = (release / "wwwroot/index.html").read_bytes()

        for route in [
            "/login", "/dashboard", "/vehicles",
            "/history", "/reports", "/settings"
        ]:
            require(
                request(route) == index,
                f"SPA route failed: {route}",
            )

        require(
            request("/sw.js") ==
            (release / "wwwroot/sw.js").read_bytes(),
            "Service worker missing",
        )

        require(
            request("/carrr-release.txt").decode().strip() == revision,
            "Served revision mismatch",
        )

        print("PASS: SPA routes, service worker and release revision")

        request("/api/vehicles", expected=401)

        request(
            "/api/vehicles",
            expected=401,
            token="invalid-test-token",
        )

        request(
            "/api/auth/login",
            expected=401,
            payload={"password": "incorrect-test-password"},
        )

        login = get_json(
            "/api/auth/login",
            payload={"password": password},
        )

        token = login["token"]

        profile = get_json("/api/auth/me", token=token)

        require(
            profile["authenticated"] is True
            and profile["role"] == "Owner",
            "Owner authentication failed",
        )

        print("PASS: Real login, JWT and API protection")

        suffix = secrets.token_hex(4)

        vehicle = get_json(
            "/api/vehicles",
            expected=201,
            token=token,
            payload={
                "brand": "Synthetic",
                "model": "Release Smoke",
                "vehicleYear": 2020,
                "licensePlate": "DEMO-" + suffix,
                "chassisNumber": "DEMO-CHASSIS-" + suffix,
                "engineNumber": "DEMO-ENGINE-" + suffix,
                "licenseExpiryDate": "2099-12-31",
            },
        )

        vehicle_id = vehicle["vehicleId"]

        vehicles = get_json("/api/vehicles", token=token)

        require(
            any(v["vehicleId"] == vehicle_id for v in vehicles),
            "Database persistence failed",
        )

        history = get_json(
            f"/api/history/vehicle/{vehicle_id}",
            token=token,
        )

        require(
            history["vehicle"]["vehicleId"] == vehicle_id,
            "Vehicle history mismatch",
        )

        print("PASS: SQL Server write, read and history")

        get_json("/api/dashboard", token=token)
        get_json("/api/dashboard/revenue-forecast", token=token)

        period = (
            "?periodType=monthly"
            "&referenceDate=" + date.today().isoformat()
        )

        get_json("/api/reports/period" + period, token=token)

        report = get_json(
            "/api/reports/share/fleet" + period,
            token=token,
        )

        require(
            report["scope"] == "fleet" and bool(report["text"]),
            "Shareable report failed",
        )

        print("PASS: Dashboard, forecast and reports")

        request("/api/nonexistent", expected=404, token=token)
        request("/openapi/v1.json", expected=404, token=token)

        print("PASS: Production endpoint restrictions")
        print("::add-mask::" + password, flush=True)

        browser_env = {
            **os.environ,
            "CARRR_PRODUCTION_SMOKE": "1",
            "CARRR_SMOKE_PASSWORD": password,
            "CARRR_SMOKE_VEHICLE_ID": str(vehicle_id),
            "PLAYWRIGHT_BASE_URL": BASE,
        }

        browser_env.pop("SQLCMDPASSWORD", None)

        frontend = Path(__file__).resolve().parents[2] / "Frontend"

        subprocess.run(
            [
                "node",
                "node_modules/@playwright/test/cli.js",
                "test",
                "tests/e2e/production-release.spec.ts",
                "--project=Desktop Chromium",
                "--project=iPhone WebKit",
                "--reporter=list",
            ],
            cwd=frontend,
            env=browser_env,
            check=True,
            timeout=240,
        )

        print("PASS: Real desktop and mobile browser smoke")
        print("PRODUCTION RELEASE SMOKE PASSED")

    finally:
        app.terminate()

        try:
            app.wait(timeout=10)
        except subprocess.TimeoutExpired:
            app.kill()
            app.wait()


if __name__ == "__main__":
    main()
