#!/bin/sh
set -eu
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/python -c "import pypdfium2, PIL" || .venv/bin/python -m pip install -r desktop/requirements.txt
exec .venv/bin/python desktop/server.py "$@"
