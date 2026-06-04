#!/bin/bash
set -e

# Színek
RED='\033[0;31m'
GREEN='\033[0;32m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${CYAN}"
echo "  _     _                   ____ ____  "
echo " | |   (_)_ __  _   ___  __/ ___|  _ \ "
echo " | |   | | '_ \| | | \ \/ / |   | |_) |"
echo " | |___| | | | | |_| |>  <| |___|  __/ "
echo " |_____|_|_| |_|\__,_/_/\_\\____|_|    "
echo -e "${NC}"
echo "Linux Control Panel – Telepítő"
echo "================================"
echo ""

# Root ellenőrzés
if [ "$EUID" -ne 0 ]; then
    echo -e "${RED}Hiba: Root jogosultság szükséges. Futtasd: sudo bash install.sh${NC}"
    exit 1
fi

echo -e "${CYAN}[1/6] Függőségek telepítése...${NC}"
apt update -qq
apt install -y python3 python3-pip python3-venv nginx python3-pam curl

echo -e "${CYAN}[2/6] LinuxCP mappák létrehozása...${NC}"
mkdir -p /opt/linuxcp/backend
mkdir -p /var/www/linuxcp

echo -e "${CYAN}[3/6] Backend telepítése...${NC}"
cp -r backend/* /opt/linuxcp/backend/
python3 -m venv /opt/linuxcp/venv
/opt/linuxcp/venv/bin/pip install fastapi uvicorn psutil python-pam --quiet

echo -e "${CYAN}[4/6] Frontend telepítése...${NC}"
cp -r frontend/dist/* /var/www/linuxcp/

echo -e "${CYAN}[5/6] Nginx beállítása...${NC}"
cat > /etc/nginx/sites-available/linuxcp <<'EOF'
server {
    listen 80;
    server_name _;

    root /var/www/linuxcp;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
EOF

ln -sf /etc/nginx/sites-available/linuxcp /etc/nginx/sites-enabled/linuxcp
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo -e "${CYAN}[6/6] Systemd service beállítása...${NC}"
cat > /etc/systemd/system/linuxcp.service <<'EOF'
[Unit]
Description=LinuxCP – Linux Control Panel
After=network.target

[Service]
ExecStart=/opt/linuxcp/venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
WorkingDirectory=/opt/linuxcp/backend
Restart=always
RestartSec=3
User=root

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable linuxcp
systemctl restart linuxcp

echo ""
echo -e "${GREEN}=====================================${NC}"
echo -e "${GREEN}  LinuxCP sikeresen telepítve!${NC}"
echo -e "${GREEN}=====================================${NC}"
echo ""
echo -e "  Elérhető: ${CYAN}http://$(hostname -I | awk '{print $1}')${NC}"
echo ""
echo "  Leállítás:   sudo systemctl stop linuxcp"
echo "  Indítás:     sudo systemctl start linuxcp"
echo "  Státusz:     sudo systemctl status linuxcp"
echo ""