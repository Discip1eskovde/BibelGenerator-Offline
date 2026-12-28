#!/bin/bash
# Service Manager - startar en lokal server på Mac (dubbelklicka på filen).
cd "$(dirname "$0")" || exit 1
PORT=8000
URL="http://127.0.0.1:$PORT/"

echo "===================================================="
echo "          SERVICE MANAGER"
echo "===================================================="

if curl -s --max-time 1 "$URL" | grep -q "<title>Service Manager"; then
  echo "Servern körs redan. Öppnar webbläsaren..."
  open "$URL"; exit 0
fi

if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $PORT används av ett annat program. Stäng det och försök igen."
  read -r -p "Tryck Enter för att stänga."; exit 1
fi

( for _ in $(seq 50); do curl -s --max-time 1 "$URL" >/dev/null && break; sleep 0.1; done; open "$URL" ) &
echo "Servern kör på $URL  (stäng detta fönster för att avsluta)"

# /usr/bin/python3 utan utvecklarverktyg är bara en installationsdialog, så den hoppas över.
PY="$(command -v python3)"
if [ -n "$PY" ] && { [ "$PY" != "/usr/bin/python3" ] || xcode-select -p >/dev/null 2>&1; }; then
  exec "$PY" -m http.server "$PORT" --bind 127.0.0.1
elif command -v ruby >/dev/null 2>&1 && ruby -e 'require "webrick"' >/dev/null 2>&1; then
  exec ruby -run -e httpd . -b 127.0.0.1 -p "$PORT"
else
  echo "Hittar varken Python eller Ruby. Installera Python från https://www.python.org/downloads/"
  read -r -p "Tryck Enter för att stänga."; exit 1
fi
