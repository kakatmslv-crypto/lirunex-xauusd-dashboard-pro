import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT_DIR / "web"
if str(WEB_DIR) not in sys.path:
    sys.path.insert(0, str(WEB_DIR))

from server import DashboardHandler as _DashboardHandler  # noqa: E402


class handler(_DashboardHandler):
    """Vercel Python Serverless entrypoint routing /api/* to DashboardHandler."""
    pass
