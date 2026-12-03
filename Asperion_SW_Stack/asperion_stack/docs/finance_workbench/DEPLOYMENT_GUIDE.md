# ASPERION FINANCE — ENTERPRISE DEPLOYMENT GUIDE (RELEASE 1.0)

**Entity:** Asperion Digital Technologies Private Limited  
**Stack:** React 19 SPA + Python 3.13 Backend + SQLite 3 (WAL Mode)  
**Port Configurations:**
- Backend API & Static SPA: `http://127.0.0.1:8080` (or reverse proxied via Nginx / Caddy on `:443`)
- Frontend Dev Server (Optional): `http://localhost:3000`

---

## 1. Prerequisites & Environment Setup

### System Requirements:
- Python 3.11+ (Python 3.13 Recommended)
- Node.js 20+ and npm 10+
- 2 GB RAM minimum (4 GB recommended)
- 10 GB SSD Storage

### Environment Variables:
Create `.env` in `asperion_finance/` or configure in system environment:
```env
# Server Configuration
PORT=8080
FINANCE_DB=data/finance.db

# Authentication Override (Optional: if set, replaces default in-memory demo map)
# FINANCE_USERS='{"admin-prod": {"token": "PROD_TOKEN_...", "role": "admin", "title": "System Administrator"}}'

# Security Settings
ALLOW_DEV_LOGIN=false
ENFORCE_HTTPS=true
```

---

## 2. Production Build & Assembly

### Step 1: Compile Frontend Production Assets
```powershell
Set-Location "e:\asperion finance\asperion finance\asperion finance\asperion_finance\frontend"
npm install
npm run build
```
This outputs compiled production assets into `web_dist/`. The Python backend automatically detects `web_dist/index.html` and serves the production SPA directly on port 8080 with automatic client-side routing fallback.

### Step 2: Initialize Database & Apply High-Performance Indexes
```powershell
Set-Location "e:\asperion finance\asperion finance\asperion finance\asperion_finance"
py -c "from finance.store import initialize; initialize('data/finance.db')"
```

---

## 3. Launching Production Daemon

### Windows Service / PowerShell:
```powershell
Set-Location "e:\asperion finance\asperion finance\asperion finance\asperion_finance"
py -m finance.server
```

### Linux (Systemd Service):
Create `/etc/systemd/system/asperion-finance.service`:
```ini
[Unit]
Description=Asperion Corporate Finance Workbench
After=network.target

[Service]
Type=simple
User=asperion
WorkingDirectory=/opt/asperion_finance
ExecStart=/usr/bin/python3 -m finance.server
Restart=always
RestartSec=5
Environment=PORT=8080
Environment=FINANCE_DB=/opt/asperion_finance/data/finance.db

[Install]
WantedBy=multi-user.target
```

---

## 4. Reverse Proxy & HTTPS Configuration (Nginx)

```nginx
server {
    listen 443 ssl http2;
    server_name finance.asperion.internal;

    ssl_certificate /etc/ssl/certs/asperion_finance.crt;
    ssl_certificate_key /etc/ssl/private/asperion_finance.key;

    # Security Headers
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 5. Automated Backup Scheduling

Configure automated daily backups via Windows Task Scheduler or Linux Cron:

### Linux Crontab (`crontab -e`):
```bash
# Run verified online backup every 6 hours
0 */6 * * * /usr/bin/python3 /opt/asperion_finance/scripts/backup_manager.py --backup --tag "cron_scheduled" >> /var/log/asperion_backup.log 2>&1
```

### Windows Task Scheduler (PowerShell):
```powershell
Register-ScheduledTask -TaskName "AsperionFinanceBackup" `
  -Action (New-ScheduledTaskAction -Execute "py.exe" -Argument "scripts\backup_manager.py --backup --tag scheduled") `
  -Trigger (New-ScheduledTaskTrigger -Daily -At 2:00AM)
```

---

## 6. Rollback & Emergency Recovery Procedure

If a failure occurs during operational release:
1. Stop backend process.
2. Run restore tool pointing to the last verified pre-release snapshot:
   ```powershell
   py scripts/backup_manager.py --restore "data/backups/finance_backup_20261119_092303_pre_audit.db"
   ```
3. Restart backend server and verify `/api/health`.
