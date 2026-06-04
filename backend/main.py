from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import grp
import os
import psutil
import secrets
import subprocess
import time

app = FastAPI(title="LinuxCP")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoginRequest(BaseModel):
    username: str
    password: str


class UserCreate(BaseModel):
    username: str
    password: str
    sudo: bool = False


class ServiceAction(BaseModel):
    action: str


class FirewallRule(BaseModel):
    action: str
    port: str
    proto: str = "tcp"


class CronJob(BaseModel):
    schedule: str
    command: str


class FileWrite(BaseModel):
    path: str
    content: str


class AppInstallRequest(BaseModel):
    package: str


sessions = {}

APP_CATALOG = [
    {"id": "nginx", "name": "Nginx", "package": "nginx", "category": "web", "description": "Lightweight web server and reverse proxy."},
    {"id": "apache2", "name": "Apache", "package": "apache2", "category": "web", "description": "Classic HTTP server for websites and apps."},
    {"id": "mariadb", "name": "MariaDB", "package": "mariadb-server", "category": "database", "description": "MySQL-compatible relational database server."},
    {"id": "postgresql", "name": "PostgreSQL", "package": "postgresql", "category": "database", "description": "Advanced SQL database server."},
    {"id": "docker", "name": "Docker", "package": "docker.io", "category": "containers", "description": "Run applications in containers."},
    {"id": "fail2ban", "name": "Fail2Ban", "package": "fail2ban", "category": "security", "description": "Protect services from brute-force attacks."},
    {"id": "ufw", "name": "UFW", "package": "ufw", "category": "security", "description": "Simple firewall management for Ubuntu and Debian."},
    {"id": "redis", "name": "Redis", "package": "redis-server", "category": "cache", "description": "In-memory data store and cache."},
    {"id": "php", "name": "PHP", "package": "php", "category": "runtime", "description": "PHP runtime for web applications."},
    {"id": "nodejs", "name": "Node.js", "package": "nodejs", "category": "runtime", "description": "JavaScript runtime for backend and tooling."},
]


def user_role(username: str) -> str:
    try:
        sudo_group = grp.getgrnam("sudo")
        if username in sudo_group.gr_mem:
            return "admin"
    except KeyError:
        pass
    return "user"


def get_current_user(authorization: str = Header(default="")):
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Missing access token")
    token = authorization.removeprefix("Bearer ").strip()
    current_user = sessions.get(token)
    if not current_user:
        raise HTTPException(401, "Invalid or expired token")
    return current_user


def require_admin(current_user=Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(403, "Admin access required")
    return current_user


def package_installed(package: str) -> bool:
    result = subprocess.run(
        ["dpkg-query", "-W", "-f=${Status}", package],
        capture_output=True,
        text=True,
    )
    return result.returncode == 0 and "install ok installed" in result.stdout


@app.post("/api/auth/login")
def login(req: LoginRequest):
    try:
        import pam
    except ImportError as exc:
        raise HTTPException(500, "PAM is not available") from exc

    p = pam.pam()
    if not p.authenticate(req.username, req.password):
        raise HTTPException(401, "Invalid username or password")

    role = user_role(req.username)
    token = secrets.token_urlsafe(32)
    sessions[token] = {
        "username": req.username,
        "role": role,
        "login_at": int(time.time()),
    }
    return {"status": "ok", "username": req.username, "role": role, "token": token}


@app.get("/api/auth/me")
def auth_me(current_user=Depends(get_current_user)):
    return {"status": "ok", **current_user}


@app.post("/api/auth/logout")
def logout(
    current_user=Depends(get_current_user),
    authorization: str = Header(default=""),
):
    token = authorization.removeprefix("Bearer ").strip()
    sessions.pop(token, None)
    return {"status": "ok"}


@app.get("/api/dashboard")
def dashboard(current_user=Depends(get_current_user)):
    return {
        "cpu": psutil.cpu_percent(interval=1),
        "ram": psutil.virtual_memory()._asdict(),
        "disk": psutil.disk_usage("/")._asdict(),
        "uptime": time.time() - psutil.boot_time(),
    }


@app.get("/api/users")
def list_users(current_user=Depends(require_admin)):
    users = []
    with open("/etc/passwd", encoding="utf-8") as f:
        for line in f:
            parts = line.strip().split(":")
            if len(parts) >= 7 and int(parts[2]) >= 1000 and parts[6] not in ["/usr/sbin/nologin", "/bin/false"]:
                users.append({
                    "username": parts[0],
                    "uid": parts[2],
                    "home": parts[5],
                    "shell": parts[6],
                })
    return users


@app.post("/api/users")
def create_user(user: UserCreate, current_user=Depends(require_admin)):
    r = subprocess.run(["useradd", "-m", user.username], capture_output=True, text=True)
    if r.returncode != 0:
        raise HTTPException(400, r.stderr)
    subprocess.run(["chpasswd"], input=f"{user.username}:{user.password}", text=True, check=False)
    if user.sudo:
        subprocess.run(["usermod", "-aG", "sudo", user.username], check=False)
    return {"status": "created"}


@app.delete("/api/users/{username}")
def delete_user(username: str, current_user=Depends(require_admin)):
    r = subprocess.run(["userdel", "-r", username], capture_output=True, text=True)
    if r.returncode != 0:
        raise HTTPException(400, r.stderr)
    return {"status": "deleted"}


@app.get("/api/services")
def list_services(current_user=Depends(require_admin)):
    r = subprocess.run(
        ["systemctl", "list-units", "--type=service", "--all", "--no-pager", "--no-legend"],
        capture_output=True,
        text=True,
    )
    services = []
    for line in r.stdout.strip().split("\n"):
        parts = line.split()
        if len(parts) >= 4:
            services.append({
                "name": parts[0].replace("●", "").strip(),
                "load": parts[1],
                "active": parts[2],
                "sub": parts[3],
                "description": " ".join(parts[4:]),
            })
    return services


@app.post("/api/services/{name}")
def service_action(name: str, body: ServiceAction, current_user=Depends(require_admin)):
    if body.action not in ["start", "stop", "restart", "enable", "disable"]:
        raise HTTPException(400, "Action is not allowed")
    r = subprocess.run(["systemctl", body.action, name], capture_output=True, text=True)
    return {"status": "ok" if r.returncode == 0 else "error", "output": r.stderr}


@app.get("/api/services/{name}/logs")
def service_logs(name: str, current_user=Depends(require_admin)):
    r = subprocess.run(["journalctl", "-u", name, "-n", "50", "--no-pager"], capture_output=True, text=True)
    return {"logs": r.stdout}


@app.get("/api/firewall")
def firewall_status(current_user=Depends(require_admin)):
    r = subprocess.run(["ufw", "status", "verbose"], capture_output=True, text=True)
    return {"output": r.stdout}


@app.post("/api/firewall/rule")
def add_rule(rule: FirewallRule, current_user=Depends(require_admin)):
    if rule.action not in ["allow", "deny"]:
        raise HTTPException(400, "Action is not allowed")
    r = subprocess.run(["ufw", rule.action, f"{rule.port}/{rule.proto}"], capture_output=True, text=True)
    return {"status": "ok" if r.returncode == 0 else "error", "output": r.stdout}


@app.delete("/api/firewall/rule/{port}/{proto}")
def delete_rule(port: str, proto: str, current_user=Depends(require_admin)):
    r = subprocess.run(["ufw", "delete", "allow", f"{port}/{proto}"], capture_output=True, text=True)
    return {"status": "ok" if r.returncode == 0 else "error"}


@app.get("/api/logs")
def get_logs(unit: str = "", lines: int = 100, current_user=Depends(require_admin)):
    cmd = ["journalctl", "-n", str(lines), "--no-pager"]
    if unit:
        cmd += ["-u", unit]
    r = subprocess.run(cmd, capture_output=True, text=True)
    return {"logs": r.stdout}


@app.get("/api/updates")
def check_updates(current_user=Depends(require_admin)):
    r = subprocess.run(["apt", "list", "--upgradable", "--quiet"], capture_output=True, text=True)
    packages = [line for line in r.stdout.strip().split("\n") if "/" in line]
    return {"packages": packages, "count": len(packages)}


@app.post("/api/updates/upgrade")
def run_upgrade(current_user=Depends(require_admin)):
    r = subprocess.run(["apt", "upgrade", "-y"], capture_output=True, text=True)
    return {"status": "ok" if r.returncode == 0 else "error", "output": r.stdout}


@app.get("/api/apps")
def list_apps(current_user=Depends(require_admin)):
    apps = []
    for app_info in APP_CATALOG:
        apps.append({**app_info, "installed": package_installed(app_info["package"])})
    return {"apps": apps}


@app.post("/api/apps/install")
def install_app(body: AppInstallRequest, current_user=Depends(require_admin)):
    app_info = next((item for item in APP_CATALOG if item["package"] == body.package), None)
    if not app_info:
        raise HTTPException(404, "Application is not in the catalog")
    if package_installed(body.package):
        return {"status": "ok", "message": f"{app_info['name']} is already installed"}
    subprocess.run(["apt", "update", "-y"], capture_output=True, text=True, check=False)
    result = subprocess.run(["apt", "install", "-y", body.package], capture_output=True, text=True)
    output = "\n".join(part for part in [result.stdout.strip(), result.stderr.strip()] if part)
    if result.returncode != 0:
        raise HTTPException(400, output or f"Failed to install {app_info['name']}")
    return {"status": "ok", "message": f"{app_info['name']} installed successfully", "output": output}


@app.get("/api/cron")
def list_cron(current_user=Depends(require_admin)):
    r = subprocess.run(["crontab", "-l"], capture_output=True, text=True)
    lines = [line for line in r.stdout.strip().split("\n") if line and not line.startswith("#")]
    return {"jobs": lines}


@app.post("/api/cron")
def add_cron(job: CronJob, current_user=Depends(require_admin)):
    r = subprocess.run(["crontab", "-l"], capture_output=True, text=True)
    existing = r.stdout if r.returncode == 0 else ""
    new_crontab = existing.rstrip() + f"\n{job.schedule} {job.command}\n"
    subprocess.run(["crontab", "-"], input=new_crontab, text=True, check=False)
    return {"status": "added"}


@app.delete("/api/cron/{index}")
def delete_cron(index: int, current_user=Depends(require_admin)):
    r = subprocess.run(["crontab", "-l"], capture_output=True, text=True)
    if r.returncode != 0:
        raise HTTPException(400, "No crontab entries found")
    lines = [line for line in r.stdout.split("\n") if line.strip()]
    jobs = [line for line in lines if not line.startswith("#")]
    if index >= len(jobs):
        raise HTTPException(400, "Task does not exist")
    jobs.pop(index)
    new_crontab = "\n".join(jobs) + "\n" if jobs else ""
    subprocess.run(["crontab", "-"], input=new_crontab, text=True, check=False)
    return {"status": "deleted"}


@app.get("/api/files")
def list_files(path: str = "/etc", current_user=Depends(require_admin)):
    if not path.startswith("/etc") and not path.startswith("/var/log"):
        raise HTTPException(403, "Only /etc and /var/log are allowed")
    entries = []
    try:
        for entry in os.scandir(path):
            entries.append({"name": entry.name, "is_dir": entry.is_dir(), "path": entry.path})
    except PermissionError as exc:
        raise HTTPException(403, "Access denied") from exc
    return {"path": path, "entries": sorted(entries, key=lambda item: (not item["is_dir"], item["name"]))}


@app.get("/api/files/content")
def read_file(path: str, current_user=Depends(require_admin)):
    if not path.startswith("/etc") and not path.startswith("/var/log"):
        raise HTTPException(403, "Path is not allowed")
    try:
        with open(path, encoding="utf-8") as f:
            return {"content": f.read()}
    except Exception as exc:
        raise HTTPException(400, "File is not readable") from exc


@app.post("/api/files/content")
def write_file(body: FileWrite, current_user=Depends(require_admin)):
    if not body.path.startswith("/etc"):
        raise HTTPException(403, "Only /etc is writable")
    backup = body.path + ".linuxcp.bak"
    try:
        with open(body.path, encoding="utf-8") as source:
            with open(backup, "w", encoding="utf-8") as backup_file:
                backup_file.write(source.read())
        with open(body.path, "w", encoding="utf-8") as target:
            target.write(body.content)
        return {"status": "saved", "backup": backup}
    except Exception as exc:
        raise HTTPException(400, str(exc)) from exc


if os.path.exists("/var/www/linuxcp"):
    app.mount("/", StaticFiles(directory="/var/www/linuxcp", html=True), name="static")
