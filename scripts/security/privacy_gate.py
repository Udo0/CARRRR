import re
import os
import subprocess
import sys

BLOCKED_EXTENSIONS = {
    ".bak", ".trn", ".mdf", ".ldf", ".ndf",
    ".bacpac", ".bundle", ".sqlite", ".sqlite3",
    ".db", ".dump", ".pem", ".key", ".pfx", ".p12"
}

BLOCKED_DIRECTORIES = {
    "privatedata", "productiondata", "exports",
    "backups", "privatescreenshots", ".auth",
    "playwright-report", "test-results"
}

BLOCKED_NAMES = {
    "secrets.json",
    "credentials.json",
    "appsettings.local.json",
    "appsettings.production.json"
}

SECRET_PATTERNS = [
    re.compile(rb"ghp_[A-Za-z0-9]{36,}"),
    re.compile(rb"github_pat_[A-Za-z0-9_]{40,}"),
    re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
]


def blocked_path(path):
    parts = path.lower().split("/")
    name = parts[-1]

    if name == ".env.example":
        env_blocked = False
    else:
        env_blocked = name == ".env" or name.startswith(".env.")

    return (
        env_blocked
        or name in BLOCKED_NAMES
        or any(name.endswith(ext) for ext in BLOCKED_EXTENSIONS)
        or any(part in BLOCKED_DIRECTORIES for part in parts[:-1])
    )


def main():
    repo_root = subprocess.check_output(
        ["git", "rev-parse", "--show-toplevel"],
        text=True
    ).strip()

    os.chdir(repo_root)
    files = subprocess.check_output(
        ["git", "ls-files", "-z"]
    ).decode("utf-8").split("\0")

    violations = []

    for path in filter(None, files):
        if blocked_path(path):
            violations.append(("Blocked file", path))
            continue

        content = subprocess.check_output(
            ["git", "show", ":" + path]
        )

        if any(pattern.search(content) for pattern in SECRET_PATTERNS):
            violations.append(("Potential credential", path))

    if violations:
        for category, path in violations:
            print(f"FAIL: {category}: {path}")

        print("PRIVACY GATE FAILED")
        return 1

    print("PRIVACY GATE PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
