# Nasazení v Dockeru (hra + HTTPS přes Caddy)

Na 192.168.1.46 běží dva kontejnery (`deploy/compose.yaml`), oba bez rootu, read-only,
bez capabilities, s limitem paměti a procesů:

- `korunari-game` – `server.py` (kód repa je připojený jen pro čtení), port 18080 jen na LAN.
- `korunari-caddy` – HTTPS na `https://janca.hopto.org:18443/`, jen s pozvánkou `?k=KLÍČ`
  (klíč se uloží do cookie na 30 dní). Nextcloud ani nic jiného přes Caddy nejde.

Router: TCP 18443 → 192.168.1.46:18443, TCP 80 → 192.168.1.46:18081 (Let's Encrypt, HTTP-01).

Klíč: `~/.config/korunari/caddy.env` (`KOR_KEY=...`, chmod 600), mimo repo.
Certifikáty: `~/.local/share/korunari/caddy`.

Příkazy (v `~/Korunari/deploy`):
- spustit / aktualizovat: `docker compose up -d`
- logy: `docker compose logs -f`
- vypnout všechno: `docker compose down`
- jen vypnout přístup zvenku: `docker compose stop caddy`
- nový klíč: upravit `caddy.env`, pak `docker compose up -d --force-recreate caddy`

Automatický deploy (`~/Korunari-deploy.sh`, timer co minutu) po změně `server.py`
restartuje kontejner `korunari-game`, po změně `deploy/` udělá `docker compose up -d`.
