# Nasazení HTTPS (Caddy)

Zvenku je dostupná jen hra na `https://janca.hopto.org:18443/`, a to jen s pozvánkou
(`?k=KLÍČ`, klíč se uloží do cookie). Nextcloud ani jiné služby přes Caddy nejdou.

Instalace na 192.168.1.46 (jako uživatel `rich`, bez rootu):

1. Router: TCP 18443 → 192.168.1.46:18443, TCP 80 → 192.168.1.46:18081.
2. Binárka Caddy do `~/.local/bin/caddy` (oficiální release z github.com/caddyserver/caddy).
3. `mkdir -p ~/.config/korunari ~/.local/share/korunari` a do `~/.config/korunari/caddy.env`:
   `KOR_KEY=<náhodný klíč>` (např. `python3 -c "import secrets;print(secrets.token_urlsafe(18))"`), `chmod 600`.
4. `caddy validate --config deploy/Caddyfile --adapter caddyfile` (s načteným env).
5. `cp deploy/korunari-caddy.service ~/.config/systemd/user/ && systemctl --user daemon-reload && systemctl --user enable --now korunari-caddy`.
6. Testerům poslat `https://janca.hopto.org:18443/?k=KLÍČ`.

Vypnutí: `systemctl --user disable --now korunari-caddy` a zrušit přesměrování na routeru.
Výměna klíče: změnit `caddy.env`, `systemctl --user restart korunari-caddy` (staré odkazy přestanou platit).
