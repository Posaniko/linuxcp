# LinuxCP

LinuxCP is a lightweight Linux control panel with:

- a FastAPI backend for system operations
- a React/Vite frontend
- an Nginx + systemd deployment flow

## Project layout

- `backend/` FastAPI application
- `frontend/` React frontend
- `install.sh` server install script
- `build.ps1` Windows packaging script

## Local build

### Frontend

```powershell
cd frontend
npm install
npm run build
```

### Backend check

```powershell
cd backend
python -m py_compile main.py
```

## Deploy to a Linux server

### Option 1: package from Windows

```powershell
cd C:\dev\linuxcp
.\build.ps1
```

This creates a release archive in `dist/`.

### Option 2: clone from GitHub on the server

```bash
git clone <YOUR_REPO_URL>
cd linuxcp
cd frontend
npm install
npm run build
cd ..
sudo bash install.sh
```

## Server requirements

- Ubuntu/Debian style system
- `apt`
- `systemd`
- `nginx`
- root or sudo access

## Important security note

The app now requires login for API access, and admin actions require a user in the `sudo` group. For public internet exposure, HTTPS is still strongly recommended.
