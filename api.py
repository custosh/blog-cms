from fastapi import FastAPI, Request, Response, Depends, HTTPException, APIRouter, Cookie, Query, Body
from fastapi.security import OAuth2PasswordBearer
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.openapi.utils import get_openapi
from fastapi.exceptions import RequestValidationError
from fastapi.exception_handlers import http_exception_handler
from fastapi.routing import APIRouter
from starlette.middleware.base import BaseHTTPMiddleware
from pathlib import Path
from typing import Optional
from pydantic import BaseModel, EmailStr, Field
import bcrypt
import psycopg2
from psycopg2 import sql
from psycopg2 import errors as psycopg2_errors
from faker import Faker
from jose import JWTError, jwt, ExpiredSignatureError
import secrets
import smtplib
from email.message import EmailMessage
from datetime import datetime, timedelta, timezone
import json
from dotenv import load_dotenv
import os
import re
import html
import bleach
import markdown2
from bleach.css_sanitizer import CSSSanitizer
import time
import logging
import ipaddress
import sys

load_dotenv()

def _require_env(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value

# Configure logging - critical for Heroku visibility
logging.basicConfig(
    level=logging.DEBUG,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    force=True,
    stream=sys.stdout
)

allowed_tags = [
    'p', 'b', 'i', 'u', 'em', 'strong', 'a', 'ul', 'ol', 'li', 'code', 'pre',
    'img', 'div', 'span', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'blockquote', 'hr', 'table', 'thead', 'tbody', 'tr', 'td', 'th',
    'section', 'article', 'figure', 'figcaption', 'mark', 's', 'sub', 'sup'
]
allowed_attrs = {
    'a': ['href', 'title', 'target', 'rel'],
    'img': ['src', 'alt', 'style', 'width', 'height', 'loading', 'onerror'],
    'div': ['style', 'class'],
    'span': ['style', 'class'],
    'code': ['class'],
    'pre': ['class'],
    'hr': ['class'],
    'table': ['style', 'border'],
    'td': ['style'],
    'th': ['style'],
    'figure': ['style'],
    '*': ['style', 'title']
}
allowed_styles = [
    'color', 'background-color', 'text-align', 'width', 'height', 
    'padding', 'margin', 'border-radius', 'border', 'font-size', 
    'font-weight', 'line-height', 'text-decoration', 'display', 
    'max-width', 'border-radius'
]

# --- SMTP Settings ---
SMTP_HOST = os.getenv("SMTP_HOST", "smtp.example.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = _require_env("SMTP_USER")
SMTP_PASSWORD = _require_env("SMTP_PASSWORD")
FROM_ADDRESS = os.getenv("FROM_ADDRESS", SMTP_USER)

# --- Database Settings ---
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = _require_env("DB_NAME")
DB_USER = _require_env("DB_USER")
DB_PASSWORD = _require_env("DB_PASSWORD")

def get_db_connection():
    return psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD
    )

def get_db_cursor():
    conn = get_db_connection()
    conn.autocommit = True
    return conn, conn.cursor()

def get_site_settings_from_db():
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        cur.execute("""
            SELECT id, api_link, site_name, site_tagline, site_description, site_logo,
                   site_favicon, theme, primary_color, api_url, site_url, contact_email
            FROM site_settings
            ORDER BY id DESC
            LIMIT 1
        """)
        row = cur.fetchone()
        if not row:
            return None
        return {
            "id": row[0],
            "api_link": row[1],
            "site_name": row[2],
            "site_tagline": row[3],
            "site_description": row[4],
            "site_logo": row[5],
            "site_favicon": row[6],
            "theme": row[7],
            "primary_color": row[8],
            "api_url": row[9],
            "site_url": row[10],
            "contact_email": row[11]
        }
    except Exception:
        return None
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass

def upsert_site_settings(values: dict):
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        cur.execute("SELECT id FROM site_settings ORDER BY id DESC LIMIT 1")
        row = cur.fetchone()
        if row:
            settings_id = row[0]
            cur.execute("""
                UPDATE site_settings
                SET api_link = COALESCE(%s, api_link),
                    site_name = COALESCE(%s, site_name),
                    site_tagline = COALESCE(%s, site_tagline),
                    site_description = COALESCE(%s, site_description),
                    site_logo = COALESCE(%s, site_logo),
                    site_favicon = COALESCE(%s, site_favicon),
                    theme = COALESCE(%s, theme),
                    primary_color = COALESCE(%s, primary_color),
                    api_url = COALESCE(%s, api_url),
                    site_url = COALESCE(%s, site_url),
                    contact_email = COALESCE(%s, contact_email),
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = %s
            """, (
                values.get("api_link"),
                values.get("site_name"),
                values.get("site_tagline"),
                values.get("site_description"),
                values.get("site_logo"),
                values.get("site_favicon"),
                values.get("theme"),
                values.get("primary_color"),
                values.get("api_url"),
                values.get("site_url"),
                values.get("contact_email"),
                settings_id
            ))
        else:
            cur.execute("""
                INSERT INTO site_settings (
                    api_link, site_name, site_tagline, site_description, site_logo,
                    site_favicon, theme, primary_color, api_url, site_url, contact_email
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """, (
                values.get("api_link"),
                values.get("site_name"),
                values.get("site_tagline"),
                values.get("site_description"),
                values.get("site_logo"),
                values.get("site_favicon"),
                values.get("theme"),
                values.get("primary_color"),
                values.get("api_url"),
                values.get("site_url"),
                values.get("contact_email")
            ))
        return True
    except Exception:
        return False
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass

# --- translated ---
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
fake = Faker()
auth_router = APIRouter()
sanitizer = CSSSanitizer(allowed_css_properties=allowed_styles)
# router = APIRouter()
# app.include_router(router)

app.mount("/static", StaticFiles(directory="static"), name="static")

# CORS Configuration - Allow requests from frontend domains
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8001",
        "http://localhost:8000",
        "http://127.0.0.1:8001",
        "http://127.0.0.1:8000",
        "https://example.com",
        "https://www.example.com",
        "https://api.example.com",
        "https://example.com",
        "https://www.example.com",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

connection = get_db_connection()
connection.autocommit = True
cursor = connection.cursor()

def ensure_connection():
    """Ensure database connection is alive, reconnect if needed"""
    global connection, cursor
    try:
        # Test connection with simple query
        cursor.execute("SELECT 1")
    except Exception:
        # Connection is dead, recreate it
        try:
            if cursor:
                cursor.close()
        except Exception:
            pass
        try:
            if connection:
                connection.close()
        except Exception:
            pass
        
        # Create new connection
        connection = get_db_connection()
        connection.autocommit = True
        cursor = connection.cursor()
        logging.info("Database connection restored")

# --- Draft Preview Storage ---
# In-memory storage for temporary draft previews (token -> preview_data)
draft_previews_store = {}

def generate_draft_token():
    """Generate a unique token for draft preview"""
    return secrets.token_urlsafe(32)

# from fastapi import Request, Response
# 
# from jose import jwt, JWTError, ExpiredSignatureError

logger = logging.getLogger("auth_middleware")

def _cookie_secure(request: Request) -> bool:
    return request.url.scheme == "https"

# CORS helper to get allowed origin from request
def get_allowed_origin(request: Request) -> str:
    """Get the allowed origin from request origin header"""
    allowed_origins = [
        "http://localhost:8001",
        "http://localhost:8000",
        "http://127.0.0.1:8001",
        "http://127.0.0.1:8000",
        "https://example.com",
        "https://www.example.com",
        "https://api.example.com",
        "https://example.com",
        "https://www.example.com",
    ]
    origin = request.headers.get("origin")
    if origin in allowed_origins:
        return origin
    # Default fallback
    return "https://example.com"

@app.exception_handler(HTTPException)
async def custom_http_exception_handler(request: Request, exc: HTTPException):
    response = await http_exception_handler(request, exc)
    # Add CORS headers to HTTP exceptions
    origin = get_allowed_origin(request)
    response.headers["Access-Control-Allow-Origin"] = origin
    response.headers["Access-Control-Allow-Credentials"] = "true"
    response.headers["Access-Control-Allow-Methods"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "*"
    return response

@app.exception_handler(Exception)
async def custom_exception_handler(request: Request, exc: Exception):
    """Handle all unhandled exceptions with CORS headers"""
    logging.error(f"Unhandled exception: {exc}", exc_info=True)
    
    origin = get_allowed_origin(request)
    
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
        headers={
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
            "Access-Control-Allow-Methods": "*",
            "Access-Control-Allow-Headers": "*",
        }
    )

class TokenRefreshMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if request.url.path.startswith("/auth/"):
            return await call_next(request)
        try:
            connection.rollback()
        except Exception:
            pass
        access_token = request.cookies.get("access_token")
        refresh_token = request.cookies.get("refresh_token")

        if access_token:
            try:
                payload = jwt.decode(access_token, SECRET_KEY, algorithms=[ALGORITHM])
                request.state.user_payload = payload
            except ExpiredSignatureError:
                # translated translated
                if not refresh_token:
                    return JSONResponse(status_code=401, content={"detail": "Token expired and no refresh token"})
                try:
                    payload = jwt.decode(refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
                    if payload.get("type") != "refresh":
                        return JSONResponse(status_code=401, content={"detail": "Invalid refresh token type"})
                    
                    # translated translated access translated
                    new_access_token = create_access_token({
                        "sub": payload["sub"],
                        "uid": payload["uid"],
                        "role_id": payload["role_id"]
                    })
                    request.state.new_access_token = new_access_token
                    request.state.user_payload = payload  # translated require_role
                except JWTError:
                    return JSONResponse(status_code=401, content={"detail": "Invalid refresh token"})
        elif refresh_token:
            try:
                payload = jwt.decode(refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
                request.state.user_payload = payload
            except JWTError:
                return JSONResponse(status_code=401, content={"detail": "Invalid refresh token"})

        response = await call_next(request)

        # translated translated translated translated cookies
        if hasattr(request.state, "new_access_token"):
            response.set_cookie(
                "access_token",
                request.state.new_access_token,
                httponly=True,
                secure=_cookie_secure(request),
                max_age=ACCESS_TOKEN_EXPIRE_MINUTES*60,
                samesite="Lax"
            )

        return response

app.add_middleware(TokenRefreshMiddleware)

class AuditLogMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        try:
            response = await call_next(request)
            if response.status_code >= 500:
                level = "ERROR"
            elif response.status_code >= 400:
                level = "WARNING"
            else:
                level = "COMPLETE"
            user_payload = getattr(request.state, "user_payload", None)
            audit_log(
                "api_request",
                request.url.path,
                level,
                request=request,
                user=user_payload,
                details={"status": response.status_code}
            )
            return response
        except Exception as exc:
            user_payload = getattr(request.state, "user_payload", None)
            audit_log(
                "api_request",
                request.url.path,
                "ERROR",
                request=request,
                user=user_payload,
                details={"error": str(exc)}
            )
            raise

app.add_middleware(AuditLogMiddleware)

# --- translated translated translated ---
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

SECRET_KEY = _require_env("SECRET_KEY")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = 1

def create_access_token(data: dict, expires_delta: timedelta | None = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def create_refresh_token(data: dict, expires_delta: timedelta | None = None):
    expire = datetime.utcnow() + (expires_delta or timedelta(days=31))  # 7 translated, translated
    to_encode = data.copy()
    to_encode.update({"exp": expire, "type": "refresh"})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def hash_password(password: str) -> str:
    """Hash password using bcrypt. Automatically handles 72-byte limit."""
    password_bytes = password.encode('utf-8')
    hashed = bcrypt.hashpw(password_bytes, bcrypt.gensalt())
    return hashed.decode('utf-8')

valid_username_regex = re.compile(r'^[a-zA-Z0-9._]+$')
valid_email_regex = re.compile(r'^[a-zA-Z0-9._@]+$')

def verify_password(plain_password: str, hashed_password: str, username: str = "") -> bool:
    """Verify password using bcrypt. Automatically handles 72-byte limit."""
    try:
        password_bytes = plain_password.encode('utf-8')
        hashed_bytes = hashed_password.encode('utf-8')
        result = bcrypt.checkpw(password_bytes, hashed_bytes)
        return result
    except Exception as e:
        logging.error(f"[VERIFY_PASSWORD] Error for {username}: {e}")
        return False

def parse_duration(s):
    pattern = r'(?:(\d+)d)?\s*(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+)s)?'
    match = re.fullmatch(pattern, s.strip())
    if not match:
        raise ValueError("Invalid duration format")

    days, hours, minutes, seconds = (int(x) if x else 0 for x in match.groups())
    return timedelta(days=days, hours=hours, minutes=minutes, seconds=seconds)

def clear_auth_cookies(response: Response):
    response.delete_cookie("access_token")
    response.delete_cookie("refresh_token")

def get_current_user(request: Request, response: Response):
    token = request.cookies.get("access_token")
    refresh_token = request.cookies.get("refresh_token")

    if not token and not refresh_token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    payload = None
    new_access_token = None

    # translated translated access token
    if token:
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        except ExpiredSignatureError:
            # translated translated translated — translated, translated refresh token translated
            payload = None
        except JWTError:
            raise HTTPException(status_code=401, detail="Invalid access token")

    # translated access token translated translated translated, translated refresh token
    if not payload and refresh_token:
        try:
            refresh_payload = jwt.decode(refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
            if refresh_payload.get("type") != "refresh":
                raise HTTPException(status_code=401, detail="Invalid refresh token type")

            # translated translated access token
            payload = {
                "sub": refresh_payload["sub"],
                "uid": refresh_payload["uid"],
                "role_id": refresh_payload["role_id"],
                "type": "access",
                "exp": int(time.time()) + 3600  # 1 translated translated translated
            }
            new_access_token = create_access_token(payload)
            response.set_cookie(
                "access_token",
                new_access_token,
                httponly=True,
                secure=_cookie_secure(request),
                max_age=3600,
                samesite="Lax"
            )

        except ExpiredSignatureError:
            raise HTTPException(status_code=401, detail="Refresh token expired")
        except JWTError:
            raise HTTPException(status_code=401, detail="Invalid refresh token")

    # translated payload translated translated translated translated — translated translated translated
    if not payload:
        raise HTTPException(status_code=401, detail="Not authenticated")

    username = payload.get("sub")
    user_id = payload.get("uid")
    role_id = payload.get("role_id")

    if not all([username, user_id]):
        raise HTTPException(status_code=401, detail="Invalid token payload")

    # translated translated translated translated translated
    conn, cur = get_db_cursor()
    try:
        cur.execute(
            "SELECT id, username, role_id, status, is_banned, COALESCE(is_system, false) as is_system "
            "FROM users WHERE id = %s",
            (user_id,)
        )
        row = cur.fetchone()
    finally:
        cur.close()
        conn.close()
    if not row:
        raise HTTPException(status_code=401, detail="User not found")

    user_status = row[3]
    is_banned = bool(row[4])
    is_system = bool(row[5])

    # Prevent system/disabled/banned accounts from using the system
    if is_system:
        clear_auth_cookies(response)
        raise HTTPException(status_code=403, detail="System accounts cannot be used")
    if is_banned:
        clear_auth_cookies(response)
        raise HTTPException(status_code=403, detail="User is banned")
    if user_status != "active":
        clear_auth_cookies(response)
        raise HTTPException(status_code=403, detail="Account disabled")

    resolved_role_id = row[2] if row[2] is not None else 0

    return {
        "sub": row[1],
        "uid": row[0],
        "role_id": resolved_role_id,
        "exp": payload.get("exp", int(time.time()) + 3600),
        "type": "access"
    }

def get_role_permissions(role_id: int) -> set[str]:
    try:
        conn, cur = get_db_cursor()
        cur.execute(
            """
            SELECT p.permission_name
            FROM role_permissions rp
            JOIN permissions p ON p.id = rp.permission_id
            WHERE rp.role_id = %s
            """,
            (role_id,)
        )
        return {row[0] for row in cur.fetchall()}
    except psycopg2.Error:
        try:
            conn.rollback()
        except Exception:
            pass
        raise HTTPException(status_code=500, detail="Permissions tables are not initialized")
    finally:
        try:
            cur.close()
            conn.close()
        except Exception:
            pass

def ensure_user_permissions(user: dict) -> dict:
    if "permissions" not in user:
        user["permissions"] = get_role_permissions(user["role_id"])
    return user

def has_permission(user: dict, permission: str) -> bool:
    user = ensure_user_permissions(user)
    return permission in user["permissions"]

def has_any_permission(user: dict, permissions: list[str]) -> bool:
    user = ensure_user_permissions(user)
    return any(permission in user["permissions"] for permission in permissions)

def require_permissions(required: str | list[str], require_all: bool = True):
    def permission_checker(current_user=Depends(get_current_user)):
        current_user = ensure_user_permissions(current_user)
        required_set = {required} if isinstance(required, str) else set(required)
        if require_all:
            if not required_set.issubset(current_user["permissions"]):
                raise HTTPException(status_code=403, detail="Insufficient privileges")
        else:
            if not current_user["permissions"].intersection(required_set):
                raise HTTPException(status_code=403, detail="Insufficient privileges")
        return current_user
    return permission_checker

def mute_checker(user_id: int):
    cursor.execute("UPDATE mutes SET active = FALSE WHERE expires_at < NOW()")
    connection.commit()
    cursor.execute("SELECT id, expires_at FROM mutes WHERE user_id = %s AND active = TRUE LIMIT 1", (user_id,))
    data = cursor.fetchone()
    if data:
        is_muted = True
    else:
        is_muted = False

    return is_muted

def generate_verification_code() -> str:
    return f"{secrets.randbelow(1000000):06d}"

def send_email(to_email: str, subject: str, body: str):
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = SMTP_USER
    msg["To"] = to_email
    
    # plain text fallback (translated translated translated, translated translated translated HTML)
    msg.set_content("This is an HTML email. Please view in an HTML-compatible email client.")
    
    # translated HTML-translated translated
    msg.add_alternative(body, subtype="html")

    try:
        server = smtplib.SMTP(SMTP_HOST, SMTP_PORT)
        server.starttls()
        server.login(SMTP_USER, SMTP_PASSWORD)
        server.send_message(msg)
        server.quit()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def replace_static_url_for(html: str) -> str:
    """
    translated {{ url_for('static', filename='...') }} translated /static/...
    """
    pattern = re.compile(r"\{\{\s*url_for\(\s*['\"]static['\"]\s*,\s*filename=['\"]([^'\"]+)['\"]\s*\)\s*\}\}")
    return pattern.sub(r"/static/\1", html)

def format_time(dt: datetime) -> str:
    now = datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    diff = now - dt

    if diff < timedelta(minutes=1):
        return "just now"
    elif diff < timedelta(hours=1):
        minutes = int(diff.total_seconds() // 60)
        return f"{minutes} minute{'s' if minutes != 1 else ''} ago"
    elif diff < timedelta(days=1):
        hours = int(diff.total_seconds() // 3600)
        return f"{hours} hour{'s' if hours != 1 else ''} ago"
    elif diff < timedelta(days=30):
        days = diff.days
        return f"{days} day{'s' if days != 1 else ''} ago"
    else:
        return dt.strftime("%Y-%m-%d")

AUDIT_LOG_LEVEL = os.getenv("AUDIT_LOG_LEVEL", "INFO").upper()
AUDIT_SYSTEM_USER_ID = int(os.getenv("AUDIT_SYSTEM_USER_ID", "0"))
AUDIT_LEVELS = {
    "ERROR": 0,
    "WARNING": 1,
    "INFO": 2,
    "DEBUG": 3,
    "TRACE": 4,
    "COMPLETE": 5
}

def _audit_level_value(level: str) -> int:
    return AUDIT_LEVELS.get(level.upper(), AUDIT_LEVELS["INFO"])

def audit_log(action: str, target: str, log_level: str, request: Optional[Request] = None,
              user: Optional[dict] = None, details: Optional[dict] = None) -> None:
    if _audit_level_value(log_level) > _audit_level_value(AUDIT_LOG_LEVEL):
        return

    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()

        user_id = 0
        user_sub = None
        user_role_id = None
        if user and isinstance(user, dict):
            user_id = user.get("uid", 0) or 0
            user_sub = user.get("sub")
            user_role_id = user.get("role_id")

        if not user_id:
            if AUDIT_SYSTEM_USER_ID > 0:
                user_id = AUDIT_SYSTEM_USER_ID
            else:
                return

        method = request.method if request else None
        ip_address = request.client.host if request and request.client else None
        user_agent = request.headers.get("user-agent") if request else None
        request_path = request.url.path if request else None

        payload = {
            "level": log_level,
            "user": user_sub,
            "role_id": user_role_id
        }
        if details:
            payload["details"] = details

        cur.execute("""
            INSERT INTO user_activity_logs (
                user_id, action_type, action_target, method,
                ip_address, user_agent, request_path, additional_data
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s);
        """, (
            user_id,
            action or "unknown",
            target or "unknown",
            method,
            ip_address,
            user_agent,
            request_path,
            json.dumps(payload)
        ))
        conn.commit()
    except Exception:
        pass
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass

def anonimize_ip(value: Optional[str]) -> str:
    if not value:
        return "unknown"
    try:
        ip_obj = ipaddress.ip_address(value)
    except ValueError:
        return "unknown"

    if ip_obj.version == 4:
        parts = str(ip_obj).split(".")
        return ".".join(parts[:2] + ["x", "x"])
    return f"{ip_obj.exploded.split(':')[0]}:xxxx:xxxx:xxxx:xxxx"

#######################################################################
#                            PYDANTIC MODELS                          #
#######################################################################

class RegisterRequest(BaseModel):
    username: str
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=200)
    first_name: str
    last_name: str

class LoginRequest(BaseModel):
    username: str
    password: str = Field(..., max_length=200)

class User(BaseModel):
    username: str
    email: str
    password_hash: str
    first_name: str
    last_name: str
    role_id: int
    status: str
    created_at: datetime
    updated_at: datetime

class SendCodeRequest(BaseModel):
    email: EmailStr
    code: str

class ResendCodeRequest(BaseModel):
    email: EmailStr

class EmailRequest(BaseModel):
    email: EmailStr

class CommentRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=1000)
    post_id: Optional[int] = None
    parent_id: Optional[int] = None

class DeleteCommentRequest(BaseModel):
    comment_id: int

class ModifyCommentRequest(BaseModel):
    comment_id: Optional[int] = None
    content: str

class MuteRequest(BaseModel):
    user_id: int
    comment_id: Optional[int] = None
    comment_content: Optional[str] = None
    reason: str
    duration: str

class BanRequest(BaseModel):
    user_id: int
    comment_id: Optional[int] = None
    comment_content: Optional[str] = None
    reason: str

class UnmuteRequest(BaseModel):
    user_id: int

class CreatePostRequest(BaseModel):
    title: str
    description: str
    content: str
    slug: Optional[str] = None
    status: Optional[str] = None
    author: Optional[int] = None
    category_id: int
    tags: Optional[list[str]] = None

class TransferPostRequest(BaseModel):
    author_id: Optional[int] = None
    category_id: Optional[int] = None

class DeletePostRequest(BaseModel):
    post_id: int

class DraftPreviewRequest(BaseModel):
    title: str
    description: Optional[str] = None
    content: str
    slug: str
    category_id: int
    tags: Optional[list[str]] = None

class ModifyPostRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    content: Optional[str] = None
    category_id: Optional[int] = None
    new_owner: Optional[int] = None
    post_id: int

class SetApiRequest(BaseModel):
    api_link: str

class ReportRequest(BaseModel):
    type: int
    reason: Optional[str] = None
    comment_id: Optional[int] = None

class RequestActionRequest(BaseModel):
    id: int
    action: str = Query(None, pattern="^(approve|reject)$")
    restriction_type: Optional[str] = Query(None, pattern="^(ban|mute|shadowban)$")
    restriction_duration: Optional[str] = None

class AdminCreateRequest(BaseModel):
    username: str
    email: EmailStr
    password: str
    role_id: int
    status: Optional[str] = "active"

class AdminUpdateRequest(BaseModel):
    email: Optional[EmailStr] = None
    role_id: Optional[int] = None
    status: Optional[str] = None
    twofa_enabled: Optional[bool] = None

#######################################################################
#                             AUTH SYSTEM                             #
#######################################################################
@app.post("/auth/register")
def register_user(data: RegisterRequest, response: Response, request: Request):
    try:
        # translated username translated translated translated translated
        if not valid_username_regex.match(data.username):
            raise HTTPException(status_code=400, detail="Username contains invalid characters. Only English letters, dots and underscores are allowed.")

        # translated email translated translated translated translated
        if not valid_email_regex.match(data.email):
            raise HTTPException(status_code=400, detail="Email contains invalid characters. Only English letters, dots, underscores, and '@' are allowed.")
        
        hashed_password = hash_password(data.password)
        now = datetime.now()

        # translated IP-translated translated
        client_ip = request.client.host
        created_ip = client_ip
        last_ip = client_ip

        # translated translated translated (inactive translated translated translated email)
        status = "inactive"
        
        # translated translated email translated username translated translated translated
        cursor.execute("""
            SELECT id FROM users WHERE email = %s OR username = %s
        """, (data.email, data.username))
        
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="Username or email already exists")

        # translated translated translated translated translated
        cursor.execute("""
            INSERT INTO users (username, email, password_hash, first_name, last_name, role_id, status, created_at, updated_at, created_ip, last_ip)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id
        """, (
            data.username, data.email, hashed_password, data.first_name, data.last_name,
            1, status, now, now, created_ip, last_ip
        ))

        user_id = cursor.fetchone()[0]

        # translated translated translated translated
        connection.commit()

        # translated translated translated
        access_token = create_access_token(data={"sub": data.username, "uid": user_id, "role_id": 1})
        
        # translated translated translated translated
        response.set_cookie(
            key="access_token", value=access_token, httponly=True, secure=True, max_age=3600, samesite="Lax"
        )

        audit_log(
            "auth_register",
            data.username,
            "INFO",
            request=request,
            user={"uid": user_id, "sub": data.username},
            details={"status": status}
        )
        
        return {"message": "User registered successfully"}

    except psycopg2.IntegrityError:
        connection.rollback()
        raise HTTPException(status_code=400, detail="Username or email already exists")
    
    except Exception as e:
        connection.rollback()
        raise HTTPException(status_code=500, detail=f"Server error: {str(e)}")

@app.post("/auth/login")
def login_user(data: LoginRequest, response: Response, request: Request):
    try:
        ensure_connection()  # Ensure DB connection is alive
        connection.rollback()
        
        cursor.execute(
            "SELECT id, username, password_hash, role_id, status, COALESCE(is_system, false) as is_system "
            "FROM users WHERE username = %s AND is_banned = false",
            (data.username,)
        )
        row = cursor.fetchone()
        if not row:
            logging.warning(f"[LOGIN] User not found or banned: {data.username}")
            raise HTTPException(status_code=401, detail="Invalid username or password")
        
        user_id, username, password_hash, role_id, status, is_system = row
        
        if not verify_password(data.password, password_hash, username):
            logging.warning(f"[LOGIN] Invalid password for user: {username}")
            raise HTTPException(status_code=401, detail="Invalid username or password")

        if is_system:
            raise HTTPException(status_code=403, detail="System accounts cannot be used for login")
        
        if status == "inactive":
            raise HTTPException(status_code=403, detail="Account not verified. Please check your email to activate your account")
        
        if status == "blocked":
            raise HTTPException(status_code=403, detail="Account is blocked")
        
        if status != "active":
            raise HTTPException(status_code=403, detail="Account disabled")
        
        payload = {"sub": username, "uid": user_id, "role_id": role_id}
        
        access_token = create_access_token(payload)
        refresh_token = create_refresh_token(payload)

        response.set_cookie("access_token", access_token, httponly=True, secure=_cookie_secure(request), max_age=3600, samesite="Lax")
        response.set_cookie("refresh_token", refresh_token, httponly=True, secure=_cookie_secure(request), max_age=7*24*3600, samesite="Lax")

        audit_log(
            "auth_login",
            username,
            "INFO",
            request=request,
            user={"uid": user_id, "sub": username}
        )
        
        logging.info(f"[LOGIN] Successful login: {username} (ID: {user_id})")

        return {"message": "Login successful", "access_token": access_token, "user_id": user_id}
    
    except HTTPException as he:
        logging.warning(f"[LOGIN] Auth error: {he.detail}")
        raise
    except Exception as e:
        logging.error(f"[LOGIN] Unexpected error: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))

@app.api_route("/auth/refresh", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
def refresh_token(request: Request, response: Response, refresh_token: str = Cookie(None)):
    if not refresh_token:
        raise HTTPException(status_code=401, detail="Missing refresh token")

    try:
        payload = jwt.decode(refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    # Validate user status before issuing a new token
    conn, cur = get_db_cursor()
    try:
        cur.execute(
            "SELECT status, is_banned, COALESCE(is_system, false) as is_system FROM users WHERE id = %s",
            (payload["uid"],)
        )
        row = cur.fetchone()
    finally:
        cur.close()
        conn.close()

    if not row:
        clear_auth_cookies(response)
        raise HTTPException(status_code=401, detail="User not found")

    status, is_banned, is_system = row
    if is_system or is_banned or status != "active":
        clear_auth_cookies(response)
        raise HTTPException(status_code=403, detail="Account disabled")

    # translated translated access token
    new_access_token = create_access_token({
        "sub": payload["sub"],
        "uid": payload["uid"],
        "role_id": payload["role_id"]
    })

    response.set_cookie("access_token", new_access_token, httponly=True, secure=_cookie_secure(request), max_age=3600, samesite="Lax")
    return {"message": "Access token refreshed"}

# --- translated translated translated translated translated ---
@app.post("/auth/send-code")
def send_code(request: EmailRequest, http_request: Request):
    cursor.execute("SELECT id FROM users WHERE email = %s", (request.email,))
    user = cursor.fetchone()
    if not user:
        raise HTTPException(status_code=404, detail="translated translated translated email translated translated")
    user_id = user[0]

    code = generate_verification_code()
    now = datetime.utcnow()
    expires = now + timedelta(minutes=10)

    cursor.execute("""
        INSERT INTO verification_codes (user_id, code, created_at, expires_at, email)
        VALUES (%s,%s,%s,%s, %s)
    """, (user_id, code, now, expires, request.email))
    connection.commit()

    code_one = """
    <!doctype html><html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head><title>example.com</title><!--[if !mso]><!--><meta http-equiv="X-UA-Compatible" content="IE=edge"><!--<![endif]--><meta http-equiv="Content-Type" content="text/html; charset=UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style type="text/css">#outlook a { padding:0; }
          body { margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%; }
          table, td { border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt; }
          img { border:0;height:auto;line-height:100%; outline:none;text-decoration:none;-ms-interpolation-mode:bicubic; }
          p { display:block;margin:13px 0; }</style><!--[if mso]>
        <noscript>
        <xml>
        <o:OfficeDocumentSettings>
          <o:AllowPNG/>
          <o:PixelsPerInch>96</o:PixelsPerInch>
        </o:OfficeDocumentSettings>
        </xml>
        </noscript>
        <![endif]--><!--[if lte mso 11]>
        <style type="text/css">
          .mj-outlook-group-fix { width:100% !important; }
        </style>
        <![endif]--><!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet" type="text/css"><style type="text/css">@import url(https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap);</style><!--<![endif]--><style type="text/css">@media only screen and (min-width:480px) {
        .mj-column-per-100 { width:100% !important; max-width: 100%; }
      }</style><style media="screen and (min-width:480px)">.moz-text-html .mj-column-per-100 { width:100% !important; max-width: 100%; }</style><style type="text/css"></style><style type="text/css">.pulse {
        animation: pulseGlow 1.5s infinite alternate;
      }
      @keyframes pulseGlow {
        from { color: #14ffb3; }
        to   { color: white; }
      }
      a { text-decoration: none; color: #00ffc3; }
      a:hover { color: #14ffb3; }</style></head><body style="word-spacing:normal;background-color:#0a0c10;"><div style="background-color:#0a0c10;"><!-- Hero --><!--[if mso | IE]><table align="center" border="0" cellpadding="0" cellspacing="0" class="" style="width:600px;" width="600" bgcolor="#0a0c10" ><tr><td style="line-height:0px;font-size:0px;mso-line-height-rule:exactly;"><![endif]--><div style="background:#0a0c10;background-color:#0a0c10;margin:0px auto;max-width:600px;"><table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background:#0a0c10;background-color:#0a0c10;width:100%;"><tbody><tr><td style="border-bottom:1px solid #1b1e22;direction:ltr;font-size:0px;padding:40px 20px;text-align:center;"><!--[if mso | IE]><table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr><td class="" style="vertical-align:top;width:560px;" ><![endif]--><div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" style="vertical-align:top;" width="100%"><tbody><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:26px;line-height:1;text-align:center;color:#14ffb3;">example.com</div></td></tr><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:16px;line-height:1;text-align:center;color:#89ffe3;">account verification</div></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--><!-- Verification Code --><!--[if mso | IE]><table align="center" border="0" cellpadding="0" cellspacing="0" class="" style="width:600px;" width="600" bgcolor="#0a0c10" ><tr><td style="line-height:0px;font-size:0px;mso-line-height-rule:exactly;"><![endif]--><div style="background:#0a0c10;background-color:#0a0c10;margin:0px auto;max-width:600px;"><table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background:#0a0c10;background-color:#0a0c10;width:100%;"><tbody><tr><td style="direction:ltr;font-size:0px;padding:20px 20px;text-align:center;"><!--[if mso | IE]><table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr><td class="" style="vertical-align:top;width:560px;" ><![endif]--><div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tbody><tr><td style="background-color:rgba(0, 255, 195, 0.05);border:1px solid #1b1e22;border-left:3px solid #14ffb3;vertical-align:top;padding:15px;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tbody><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:13px;line-height:1;text-align:left;color:#00ffc3;">&nbsp;</div></td></tr><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:16px;line-height:1;text-align:left;color:#cafff2;">Your verification code is: <strong style="color: #14ffb3">"""
    code_two = """</strong></div></td></tr><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:13px;line-height:1;text-align:left;color:#00ffc3;">&nbsp;</div></td></tr><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:14px;line-height:1;text-align:left;color:#cafff2;">This code is valid for <strong class="pulse">10 minutes</strong> from the time it was received. After that, it will expire.</div></td></tr><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:13px;line-height:1;text-align:left;color:#00ffc3;">&nbsp;</div></td></tr></tbody></table></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--><!-- Footer --><!--[if mso | IE]><table align="center" border="0" cellpadding="0" cellspacing="0" class="" style="width:600px;" width="600" bgcolor="#0a0c10" ><tr><td style="line-height:0px;font-size:0px;mso-line-height-rule:exactly;"><![endif]--><div style="background:#0a0c10;background-color:#0a0c10;margin:0px auto;max-width:600px;"><table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background:#0a0c10;background-color:#0a0c10;width:100%;"><tbody><tr><td style="border-top:1px solid #1b1e22;direction:ltr;font-size:0px;padding:30px 20px;text-align:center;"><!--[if mso | IE]><table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr><td class="" style="vertical-align:top;width:560px;" ><![endif]--><div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" style="vertical-align:top;" width="100%"><tbody><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:14px;line-height:1;text-align:center;color:#00ffc3;"><a href="/terms">Terms of Use</a> | <a href="/privacy">Privacy Policy</a> | <a href="/data-security">Security Policy</a></div></td></tr><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:12px;line-height:1;text-align:center;color:#86ffe2;">© 2025 example.com</div></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></div></body></html>""" 

    send_email(
        request.email,
        "Your verification code",
        (code_one + code + code_two)
    )
    audit_log(
        "auth_send_code",
        request.email,
        "INFO",
        request=http_request,
        user={"uid": user_id}
    )
    return {"message": "translated translated translated translated"}

@app.post("/auth/verify-code")
def verify_code(request: SendCodeRequest, http_request: Request):
    # translated translated
    cursor.execute("SELECT id FROM verification_codes WHERE code = %s AND email = %s", (request.code, request.email,))
    code = cursor.fetchone()
    if not code:
        raise HTTPException(status_code=404, detail="translated translated translated translated translated")
    code_id = code[0]

    # translated translated translated
    cursor.execute("DELETE FROM verification_codes WHERE id = %s", (code_id,))

    # translated translated
    cursor.execute("SELECT * FROM users WHERE email = %s", (request.email,))
    user = cursor.fetchone()
    if not user:
        raise HTTPException(status_code=404, detail="translated translated translated email translated translated")
    user_id = user[0]

    # translated translated
    cursor.execute("UPDATE users SET status = %s WHERE id = %s", ("active", user_id))
    connection.commit()

    username = user[1] if isinstance(user, (list, tuple)) and len(user) > 1 else str(user_id)
    audit_log(
        "auth_verify_code",
        username,
        "INFO",
        request=http_request,
        user={"uid": user_id, "sub": username}
    )

    return {"detail": "verified successfully"}

@app.post("/auth/resend-code")
def resend_code(request: ResendCodeRequest, http_request: Request):
    cursor.execute("SELECT id FROM users WHERE email = %s", (request.email,))
    user = cursor.fetchone()
    if not user:
        raise HTTPException(status_code=404, detail="translated translated translated email translated translated")
    user_id = user[0]

    cursor.execute("""
        DELETE FROM verification_codes
        WHERE user_id = %s AND expires_at > NOW()
    """, (user_id,))
    connection.commit()

    code = generate_verification_code()
    now = datetime.utcnow()
    expires = now + timedelta(minutes=10)

    cursor.execute("""
        INSERT INTO verification_codes (user_id, code, created_at, expires_at)
        VALUES (%s,%s,%s,%s)
    """, (user_id, code, now, expires))
    connection.commit()

    code_one = """
    <!doctype html><html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head><title>example.com</title><!--[if !mso]><!--><meta http-equiv="X-UA-Compatible" content="IE=edge"><!--<![endif]--><meta http-equiv="Content-Type" content="text/html; charset=UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style type="text/css">#outlook a { padding:0; }
          body { margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%; }
          table, td { border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt; }
          img { border:0;height:auto;line-height:100%; outline:none;text-decoration:none;-ms-interpolation-mode:bicubic; }
          p { display:block;margin:13px 0; }</style><!--[if mso]>
        <noscript>
        <xml>
        <o:OfficeDocumentSettings>
          <o:AllowPNG/>
          <o:PixelsPerInch>96</o:PixelsPerInch>
        </o:OfficeDocumentSettings>
        </xml>
        </noscript>
        <![endif]--><!--[if lte mso 11]>
        <style type="text/css">
          .mj-outlook-group-fix { width:100% !important; }
        </style>
        <![endif]--><!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet" type="text/css"><style type="text/css">@import url(https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap);</style><!--<![endif]--><style type="text/css">@media only screen and (min-width:480px) {
        .mj-column-per-100 { width:100% !important; max-width: 100%; }
      }</style><style media="screen and (min-width:480px)">.moz-text-html .mj-column-per-100 { width:100% !important; max-width: 100%; }</style><style type="text/css"></style><style type="text/css">.pulse {
        animation: pulseGlow 1.5s infinite alternate;
      }
      @keyframes pulseGlow {
        from { color: #14ffb3; }
        to   { color: white; }
      }
      a { text-decoration: none; color: #00ffc3; }
      a:hover { color: #14ffb3; }</style></head><body style="word-spacing:normal;background-color:#0a0c10;"><div style="background-color:#0a0c10;"><!-- Hero --><!--[if mso | IE]><table align="center" border="0" cellpadding="0" cellspacing="0" class="" style="width:600px;" width="600" bgcolor="#0a0c10" ><tr><td style="line-height:0px;font-size:0px;mso-line-height-rule:exactly;"><![endif]--><div style="background:#0a0c10;background-color:#0a0c10;margin:0px auto;max-width:600px;"><table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background:#0a0c10;background-color:#0a0c10;width:100%;"><tbody><tr><td style="border-bottom:1px solid #1b1e22;direction:ltr;font-size:0px;padding:40px 20px;text-align:center;"><!--[if mso | IE]><table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr><td class="" style="vertical-align:top;width:560px;" ><![endif]--><div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" style="vertical-align:top;" width="100%"><tbody><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:26px;line-height:1;text-align:center;color:#14ffb3;">example.com</div></td></tr><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:16px;line-height:1;text-align:center;color:#89ffe3;">account verification</div></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--><!-- Verification Code --><!--[if mso | IE]><table align="center" border="0" cellpadding="0" cellspacing="0" class="" style="width:600px;" width="600" bgcolor="#0a0c10" ><tr><td style="line-height:0px;font-size:0px;mso-line-height-rule:exactly;"><![endif]--><div style="background:#0a0c10;background-color:#0a0c10;margin:0px auto;max-width:600px;"><table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background:#0a0c10;background-color:#0a0c10;width:100%;"><tbody><tr><td style="direction:ltr;font-size:0px;padding:20px 20px;text-align:center;"><!--[if mso | IE]><table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr><td class="" style="vertical-align:top;width:560px;" ><![endif]--><div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tbody><tr><td style="background-color:rgba(0, 255, 195, 0.05);border:1px solid #1b1e22;border-left:3px solid #14ffb3;vertical-align:top;padding:15px;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tbody><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:13px;line-height:1;text-align:left;color:#00ffc3;">&nbsp;</div></td></tr><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:16px;line-height:1;text-align:left;color:#cafff2;">Your verification code is: <strong style="color: #14ffb3">"""
    code_two = """</strong></div></td></tr><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:13px;line-height:1;text-align:left;color:#00ffc3;">&nbsp;</div></td></tr><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:14px;line-height:1;text-align:left;color:#cafff2;">This code is valid for <strong class="pulse">10 minutes</strong> from the time it was received. After that, it will expire.</div></td></tr><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:13px;line-height:1;text-align:left;color:#00ffc3;">&nbsp;</div></td></tr></tbody></table></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--><!-- Footer --><!--[if mso | IE]><table align="center" border="0" cellpadding="0" cellspacing="0" class="" style="width:600px;" width="600" bgcolor="#0a0c10" ><tr><td style="line-height:0px;font-size:0px;mso-line-height-rule:exactly;"><![endif]--><div style="background:#0a0c10;background-color:#0a0c10;margin:0px auto;max-width:600px;"><table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background:#0a0c10;background-color:#0a0c10;width:100%;"><tbody><tr><td style="border-top:1px solid #1b1e22;direction:ltr;font-size:0px;padding:30px 20px;text-align:center;"><!--[if mso | IE]><table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr><td class="" style="vertical-align:top;width:560px;" ><![endif]--><div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" style="vertical-align:top;" width="100%"><tbody><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:14px;line-height:1;text-align:center;color:#00ffc3;"><a href="/terms">Terms of Use</a> | <a href="/privacy">Privacy Policy</a> | <a href="/data-security">Security Policy</a></div></td></tr><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:12px;line-height:1;text-align:center;color:#86ffe2;">© 2025 example.com</div></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></div></body></html>""" 

    send_email(
        request.email,
        "Your verification code",
        (code_one + code + code_two)
    )

    audit_log(
        "auth_resend_code",
        request.email,
        "INFO",
        request=http_request,
        user={"uid": user_id}
    )

    return {"message": "translated translated translated translated translated"}


@app.post("/auth/logout")
def logout_user(response: Response, request: Request):
    user = None
    try:
        user = get_current_user(request, response)
    except Exception:
        user = None
    response.delete_cookie("access_token")
    response.delete_cookie("refresh_token")
    audit_log(
        "auth_logout",
        user.get("sub") if user else "unknown",
        "INFO",
        request=request,
        user=user
    )
    return {"detail": "Logged out"}

#######################################################################
#                            GET USER DATA                            #
#######################################################################
@app.get("/user")
def protected_user(user=Depends(require_permissions("auth.login"))):
    return {"user": user}

#######################################################################
#                            POSTS SYSTEM                             #
#######################################################################

@app.get("/posts")
def get_posts(category: str = Query("all")):
    try:
        categories = ["all", "news", "projects", "articles", "experiments"]
        category_ids = {
            "news": 1,
            "projects": 2,
            "articles": 3,
            "experiments": 4
        }
        if category not in categories:
            raise HTTPException(status_code=500, detail="invalid category")

        conn, cur = get_db_cursor()
        try:
            if category == "all":
                cur.execute("""
                    SELECT id, title, description, created_at, updated_at, category_id FROM posts WHERE status='published' ORDER BY id DESC LIMIT 6""")
                results = cur.fetchall()
                all_data = []
                for result in results:
                    data = {}
                    data["id"] = result[0]
                    data["title"] = result[1]
                    data["description"] = result[2]
                    data["created_at"] = result[3].strftime("%d-%m-%Y")
                    data["updated_at"] = result[4].strftime("%d-%m-%Y")
                    data["category_id"] = result[5]
                    all_data.append(data)
            else:
                cur.execute("""
                    SELECT id, title, description, created_at, updated_at, category_id FROM posts WHERE category_id=%s AND status='published'""", (category_ids[category],))
                results = cur.fetchall()
                all_data = []
                for result in results:
                    data = {}
                    data["id"] = result[0]
                    data["title"] = result[1]
                    data["description"] = result[2]
                    data["created_at"] = result[3].strftime("%d-%m-%Y")
                    data["updated_at"] = result[4].strftime("%d-%m-%Y")
                    data["category_id"] = result[5]
                    all_data.append(data)
            return {"data": all_data}
        finally:
            cur.close()
            conn.close()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")


@app.get("/posts/{pid}")
def get_content(pid: int):
    try:
        conn, cur = get_db_cursor()
        try:
            cur.execute("""SELECT title, content FROM posts WHERE id=%s AND status='published'""", (pid,))
            results = cur.fetchall()
        finally:
            cur.close()
            conn.close()
        if not results:
            raise HTTPException(status_code=404, detail="Post not found")
        data = {}
        data["title"] = list(results[0])[0]
        data["content"] = list(results[0])[1]
        return {"data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

# === DRAFT PREVIEW ENDPOINTS ===

@app.post("/posts/preview/draft")
def create_draft_preview(payload: DraftPreviewRequest, request: Request, user=Depends(require_permissions("post.create"))):
    """Create a temporary draft preview and return a token"""
    try:
        # Get category name
        conn, cur = get_db_cursor()
        try:
            cur.execute("SELECT name FROM categories WHERE id = %s", (payload.category_id,))
            result = cur.fetchone()
            category_name = result[0] if result else "Unknown"
        finally:
            cur.close()
            conn.close()

        # Generate unique token
        draft_token = generate_draft_token()
        
        # Store draft data
        draft_previews_store[draft_token] = {
            "title": payload.title,
            "slug": payload.slug,
            "description": payload.description or "",
            "content": payload.content,
            "category_id": payload.category_id,
            "category_name": category_name,
            "tags": payload.tags or [],
            "created_at": datetime.now(),
            "user_id": user["uid"]
        }
        
        return {
            "success": True,
            "draft_token": draft_token,
            "message": "Draft preview created"
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error creating draft preview: {str(e)}")

@app.get("/posts/preview/{draft_token}", response_class=HTMLResponse)
def get_draft_preview(draft_token: str):
    """Render draft preview as HTML page using main site template"""
    if draft_token not in draft_previews_store:
        raise HTTPException(status_code=404, detail="Draft preview not found or expired")
    
    draft = draft_previews_store[draft_token]
    
    # Convert markdown content to HTML
    try:
        html_content = markdown2.markdown(
            draft["content"], 
            extras=['fenced-code-blocks', 'tables', 'strike']
        )
        
        # Post-process: Convert ~~strikethrough~~ to <s> tags if not already converted
        html_content = re.sub(r'~~(.+?)~~', r'<s>\1</s>', html_content)
        
        # Post-process: Convert __underlined__ to <u> tags
        # Look for <strong>text</strong> patterns and check if original was __text__
        content_lines = draft["content"].split('\n')
        for line in content_lines:
            # Find __text__ patterns in original content
            underline_matches = re.findall(r'__(.+?)__', line)
            for match in underline_matches:
                # Replace <strong>match</strong> with <u>match</u>
                html_content = html_content.replace(f'<strong>{match}</strong>', f'<u>{match}</u>')
    
    except Exception as e:
        print(f"Markdown conversion error: {e}")
        html_content = f"<p>{html.escape(draft['content'])}</p>"
    
    # Format date
    created_date = draft["created_at"].strftime("%d.%m.%Y")
    
    # Build tags HTML
    tags_html = ""
    if draft["tags"]:
        tags_html = "".join([f'<span style="display: inline-block; background: rgba(20, 255, 179, 0.12); color: #14ffb3; padding: 4px 10px; border-radius: 16px; font-size: 0.85rem; border: 1px solid rgba(20, 255, 179, 0.3); margin-right: 8px; margin-bottom: 8px;">{html.escape(tag)}</span>' for tag in draft["tags"]])
    
    # Create HTML page with proper escaping
    title_escaped = html.escape(draft["title"])
    slug_escaped = html.escape(draft["slug"])
    description_escaped = html.escape(draft["description"]) if draft["description"] else ""
    category_escaped = html.escape(draft["category_name"])
    
    page_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{title_escaped} — Draft Preview</title>
  <link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/static/main/main_page.css">
  <link rel="stylesheet" href="/static/main/post_template.css">
  <style>
    .posts-title {{
      position: relative !important;
    }}
    
  </style>
</head>
<body>
  <header>
    <div class="nav-bar container">
      <h1 class="logo" style="font-weight: bold; cursor: pointer;">placeholder.dev</h1>
      <nav>
        <a href="/news" class="nav-btn">News</a>
        <a href="/articles" class="nav-btn">Articles</a>
        <a href="/projects" class="nav-btn">Projects</a>
        <a href="/contacts" class="nav-btn">Contacts</a>
        <a href="/about-me" class="nav-btn">About Me</a> 
        <span class="user-greeting" style="opacity: 0.6;">Draft Preview</span>
      </nav>
    </div>
  </header>

  <main class="container">
    
    <h2 class="posts-title">{title_escaped}</h2>
    
    {f'<p style="font-size: 1.1rem; font-style: italic; color: #8ea0ba; margin: 24px 0; line-height: 1.6;">{description_escaped}</p>' if description_escaped else ''}
    
    {f'<div style="margin: 24px 0; display: flex; flex-wrap: wrap; gap: 8px;">{tags_html}</div>' if tags_html else ''}
    
    <hr class="section-separator">
    
    <div id="post-container">
      {html_content}
    </div>
    
    <hr class="section-separator">
    
    <div style="background: rgba(255, 193, 7, 0.05); border: 1px solid rgba(255, 193, 7, 0.2); padding: 20px; border-radius: 8px; margin: 40px 0; text-align: center; color: #ffc107;">
      <p style="margin: 0; font-weight: 600;">⚠️ This is a draft preview</p>
      <p style="margin: 8px 0 0 0; font-size: 0.95rem; color: #8ea0ba;">Changes are not saved until you publish or save as draft in the admin panel.</p>
    </div>
  </main>

  <footer>
    <div class="footer-container">
      <ul>
        <li class="footer-links">
          <a href="/terms">Terms of Use</a>
          <a href="/privacy">Privacy Policy</a>
          <a href="/data-security">Security Policy</a>
        </li>
      </ul>
      <div class="copyright">
        © 2025 placeholder.dev — Draft Preview
      </div>
    </div>
  </footer>

  <script>
    window.api = "http://localhost:8000";
    console.log('Draft preview loaded');
  </script>
</body>
</html>"""
    
    return page_html

@app.post("/posts")
def create_post(payload: CreatePostRequest, request: Request, user=Depends(require_permissions("post.create"))):
    try:
        data = {}
        data["title"] = html.escape(payload.title, quote=True)
        data["slug"] = payload.slug or payload.title.lower().replace(' ', '-').replace('_', '-')[:64]
        data["description"] = html.escape(payload.description, quote=True)
        
        # Store original content as content_raw
        data["content_raw"] = payload.content
        
        # Convert markdown to HTML for display
        try:
            html_content = markdown2.markdown(payload.content, extras=['fenced-code-blocks', 'tables', 'strike'])
            html_content = re.sub(r'~~(.+?)~~', r'<s>\1</s>', html_content)
            content_lines = payload.content.split('\n')
            for line in content_lines:
                underline_matches = re.findall(r'__(.+?)__', line)
                for match in underline_matches:
                    html_content = html_content.replace(f'<strong>{match}</strong>', f'<u>{match}</u>')
        except Exception as e:
            print(f"Markdown conversion error: {e}")
            html_content = f"<p>{html.escape(payload.content)}</p>"
        
        data["content"] = cleaned_html = bleach.clean(replace_static_url_for(html_content), tags=allowed_tags, attributes=allowed_attrs, css_sanitizer=sanitizer, strip=False)
        data["status"] = payload.status or "published"
        data["author"] = user["uid"]
        data["category_id"] = payload.category_id
        
        # Try to insert with content_raw, fallback to old schema
        try:
            cursor.execute("""
                INSERT INTO posts (title, slug, description, content, content_raw, status, author, category_id) 
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id
            """, (data["title"], data["slug"], data["description"], data["content"], data["content_raw"], data["status"], data["author"], data["category_id"]))
        except psycopg2_errors.UndefinedColumn:
            # Fallback: content_raw column doesn't exist
            cursor.execute("""
                INSERT INTO posts (title, slug, description, content, status, author, category_id) 
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id
            """, (data["title"], data["slug"], data["description"], data["content"], data["status"], data["author"], data["category_id"]))
        
        post_id = cursor.fetchone()[0]
        connection.commit()
        
        audit_log(
            "post_create",
            data["title"],
            "INFO",
            request=request,
            user=user,
            details={"category_id": data["category_id"], "slug": data["slug"], "status": data["status"]}
        )
        return {"success": True, "post_id": post_id, "message": "Post created successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

@app.put("/posts/{post_id}")
def update_post(post_id: int, payload: CreatePostRequest, request: Request, user=Depends(require_permissions("post.create"))):
    """Update an existing post"""
    try:
        user_id = user["uid"]
        
        # Check if post exists and user has permission to edit
        cursor.execute("""
            SELECT id, author FROM posts WHERE id = %s
        """, (post_id,))
        result = cursor.fetchone()
        
        if not result:
            raise HTTPException(status_code=404, detail="Post not found")
        
        post_author = result[1]
        
        # Check permission - user must be author or have edit all posts permission
        if (user_id != post_author and not has_permission(user, "post.edit.any")):
            raise HTTPException(status_code=403, detail="You don't have permission to edit this post")
        
        # Prepare update data
        data = {}
        data["title"] = html.escape(payload.title, quote=True)
        data["slug"] = payload.slug or payload.title.lower().replace(' ', '-').replace('_', '-')[:64]
        data["description"] = html.escape(payload.description, quote=True)
        
        # Store original content as content_raw
        data["content_raw"] = payload.content
        
        # Convert markdown to HTML for display
        try:
            html_content = markdown2.markdown(payload.content, extras=['fenced-code-blocks', 'tables', 'strike'])
            html_content = re.sub(r'~~(.+?)~~', r'<s>\1</s>', html_content)
            content_lines = payload.content.split('\n')
            for line in content_lines:
                underline_matches = re.findall(r'__(.+?)__', line)
                for match in underline_matches:
                    html_content = html_content.replace(f'<strong>{match}</strong>', f'<u>{match}</u>')
        except Exception as e:
            print(f"Markdown conversion error: {e}")
            html_content = f"<p>{html.escape(payload.content)}</p>"
        
        data["content"] = cleaned_html = bleach.clean(replace_static_url_for(html_content), tags=allowed_tags, attributes=allowed_attrs, css_sanitizer=sanitizer, strip=False)
        data["status"] = payload.status or "published"
        data["category_id"] = payload.category_id
        
        # Try to update with content_raw, fallback to old schema
        try:
            cursor.execute("""
                UPDATE posts 
                SET title = %s, slug = %s, description = %s, content = %s, content_raw = %s, status = %s, category_id = %s
                WHERE id = %s
            """, (data["title"], data["slug"], data["description"], data["content"], data["content_raw"], data["status"], data["category_id"], post_id))
        except psycopg2_errors.UndefinedColumn:
            # Fallback: content_raw column doesn't exist
            cursor.execute("""
                UPDATE posts 
                SET title = %s, slug = %s, description = %s, content = %s, status = %s, category_id = %s
                WHERE id = %s
            """, (data["title"], data["slug"], data["description"], data["content"], data["status"], data["category_id"], post_id))
        
        connection.commit()
        
        audit_log(
            "post_update",
            data["title"],
            "INFO",
            request=request,
            user=user,
            details={"post_id": post_id, "category_id": data["category_id"], "slug": data["slug"], "status": data["status"]}
        )
        
        return {"success": True, "post_id": post_id, "message": "Post updated successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

@app.get("/admin/posts/detail/{post_id}")
def get_admin_post(post_id: int, user=Depends(require_permissions("admin.content.manage"))):
    """Get full post data for editing"""
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        
        # Try to get content_raw, fallback to old schema if column doesn't exist
        try:
            cur.execute("""
                SELECT id, title, slug, description, content, content_raw, status, category_id, author, created_at
                FROM posts 
                WHERE id = %s
            """, (post_id,))
            result = cur.fetchone()
            has_content_raw = True
        except psycopg2_errors.UndefinedColumn:
            # Fallback: content_raw column doesn't exist yet
            cur.execute("""
                SELECT id, title, slug, description, content, NULL, status, category_id, author, created_at
                FROM posts 
                WHERE id = %s
            """, (post_id,))
            result = cur.fetchone()
            has_content_raw = False
        
        if not result:
            raise HTTPException(status_code=404, detail="Post not found")
        
        # TODO: Get tags if you have a tags table/column
        # For now, return empty array
        tags = []
        
        # Return content_raw for editing if available, otherwise fallback to HTML content
        # This allows editing even if migration hasn't been run yet
        editable_content = result[5] if (result[5] and has_content_raw) else result[4]
        
        data = {
            "id": result[0],
            "title": result[1],
            "slug": result[2],
            "description": result[3],
            "content": editable_content,
            "status": result[6],
            "category_id": result[7],
            "author": result[8],
            "created_at": result[9].isoformat() if result[9] else None,
            "tags": tags
        }
        
        return {"data": data}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching post: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass

@app.delete("/posts/delete-post")
def delete_post_legacy(payload: DeletePostRequest, request: Request, user=Depends(require_permissions(["post.delete.own", "post.delete.any"], require_all=False))):
    return delete_post(payload.post_id, request, user)

@app.delete("/posts/{post_id}")
def delete_post(post_id: int, request: Request, user=Depends(require_permissions(["post.delete.own", "post.delete.any"], require_all=False))):
    try:
        user_id = user["uid"]

        cursor.execute("""
            SELECT * FROM posts
            WHERE id = %s
        """, (post_id,))
        result = cursor.fetchone()

        if not result:
            raise HTTPException(status_code=404, detail="Post not found")

        post_owner = result[2]  # translated, translated translated 2 — translated user_id translated translated

        if (user_id == post_owner and has_permission(user, "post.delete.own")) or has_permission(user, "post.delete.any"):
            cursor.execute("""
                DELETE FROM posts
                WHERE id = %s
            """, (result[0],))
            connection.commit()
            audit_log(
                "post_delete",
                str(post_id),
                "INFO",
                request=request,
                user=user
            )
        else:
            raise HTTPException(status_code=403, detail="Insufficient rights")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

#######################################################################
#                          COMMENTS SYSTEM                            #
#######################################################################

@app.get("/posts/{post_id}/comments")
def get_comments(post_id: int):
    global cursor
    utc_plus_3 = timezone(timedelta(hours=3))
    now = datetime.now(utc_plus_3)

    try:
        # translated translated translated translated translated
        cursor.execute("""
            SELECT * FROM comments
            WHERE post_id = %s AND is_deleted = false
            ORDER BY created_at DESC
        """, (post_id,))
        comments = cursor.fetchall()
        results = []

        for comment in comments:
            cursor.execute("""
                SELECT role_id FROM users
                WHERE id = %s
            """, (comment[2],))
            user_role = cursor.fetchone()[0]
            comment_id = comment[0]
            user_id = comment[2]
            content = comment[3]
            created_at = (comment[4] or now).replace(tzinfo=utc_plus_3)
            updated_at = (comment[5] or created_at).replace(tzinfo=utc_plus_3)
            parent_id = comment[6]
            is_edited = comment[7]

            # translated username translated user_id
            cursor.execute("SELECT username FROM users WHERE id = %s", (user_id,))
            user_row = cursor.fetchone()
            username = user_row[0] if user_row else "Unknown"

            def format_diff(ts):
                diff = now - ts
                seconds = int(diff.total_seconds())
                minutes = seconds // 60
                hours = minutes // 60
                days = diff.days

                if seconds < 60:
                    return "just now"
                elif minutes < 60:
                    return f"{minutes} minute{'s' if minutes != 1 else ''} ago"
                elif hours < 24:
                    return f"{hours} hour{'s' if hours != 1 else ''} ago"
                elif days < 7:
                    return f"{days} day{'s' if days != 1 else ''} ago"
                else:
                    return ts.strftime("%d-%m-%Y")

            data = {
                "comment_id": comment_id,
                "user_id": user_id,
                "user_role": user_role,
                "username": username,
                "content": content,
                "parent_id": parent_id,
                "is_edited": is_edited,
                "time": format_diff(created_at),
                "updated": format_diff(updated_at)
            }

            results.append({"data": data})

        return {"messages": results}

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

@app.post("/posts/{post_id}/comments")
def send_comment(post_id: int, payload: CommentRequest, request: Request, user=Depends(require_permissions("comment.create"))):
    try:
        user_id = user["uid"]
        is_muted = mute_checker(user_id)
        if is_muted != True:
            now = datetime.now()
            content = payload.content
            if payload.post_id is not None and payload.post_id != post_id:
                raise HTTPException(status_code=400, detail="post_id mismatch")
            parent_id = payload.parent_id
            cursor.execute("""
                INSERT INTO comments (post_id, user_id, content, parent_id)
                VALUES (%s, %s, %s, %s);""", (post_id, user_id, content, parent_id))
            connection.commit()
            audit_log(
                "comment_create",
                str(post_id),
                "INFO",
                request=request,
                user=user
            )
            return {"message": "sent successfully"}
        else:
            raise HTTPException(status_code=500, detail="error executing query: user is muted")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

@app.delete("/comments/{comment_id}")
def delete_comment(comment_id: int, request: Request, user=Depends(require_permissions(["comment.delete.own", "comment.delete.any"], require_all=False))):
    try:
        user_id = user["uid"]

        cursor.execute("SELECT id FROM comments WHERE user_id = %s AND id = %s", (user_id, comment_id))
        is_owner = cursor.fetchone() is not None

        if (is_owner and has_permission(user, "comment.delete.own")) or has_permission(user, "comment.delete.any"):
            cursor.execute("UPDATE comments SET is_deleted = true WHERE id = %s", (comment_id,))
            connection.commit()
            audit_log(
                "comment_delete",
                str(comment_id),
                "INFO",
                request=request,
                user=user
            )
            return {"detail": "Comment successfully deleted"}
        else:
            raise HTTPException(status_code=403, detail="Insufficient rights")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error executing query: {str(e)}")

@app.patch("/comments/{comment_id}")
def modify_comment(comment_id: int, payload: ModifyCommentRequest, request: Request, user=Depends(require_permissions(["comment.edit.own", "comment.edit.any"], require_all=False))):
    try:
        now = datetime.now()
        user_id = user["uid"]
        is_muted = mute_checker(user_id)
        if is_muted != True:
            content = payload.content

            cursor.execute(
                "SELECT user_id FROM comments WHERE id = %s",
                (comment_id,)
            )
            owner_row = cursor.fetchone()

            if not owner_row:
                raise HTTPException(status_code=404, detail="Comment not found")

            is_owner = owner_row[0] == user_id

            if (is_owner and has_permission(user, "comment.edit.own")) or has_permission(user, "comment.edit.any"):
                cursor.execute("""
                    UPDATE comments
                    SET content = %s,
                        is_edited = TRUE,
                        updated_at = %s
                    WHERE id = %s""", (content, now, comment_id))
                connection.commit()
                audit_log(
                    "comment_edit",
                    str(comment_id),
                    "INFO",
                    request=request,
                    user=user
                )
                return {"message": "updated successfully"}
            else:
                raise HTTPException(status_code=403, detail="Permission denied")
        else:
            raise HTTPException(status_code=500, detail="error executing query: user is muted")

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"request execution error: {str(e)}")

@app.post("/comments/{comment_id}/report")
def report_comment(comment_id: int, payload: ReportRequest, request: Request, user=Depends(require_permissions("comment.report"))):
    try:
        reasons_list = {
            0:"Spam",
            1:"Offensive language",
            2:"Violates Community Guidelines",
            3:"Harassment and Bullying",
            4:"False Information",
            5:"Personal Data Exposure"
        }
        if payload.type in [0, 1, 2, 3, 4, 5]:
            reason = reasons_list[payload.type]
        elif payload.type == 6:
            reason = payload.reason
        if payload.comment_id is not None and payload.comment_id != comment_id:
            raise HTTPException(status_code=400, detail="comment_id mismatch")
        cursor.execute("""
            SELECT user_id FROM comments WHERE id=%s""", (comment_id,))
        uid = cursor.fetchone()
        details = json.dumps({"comment_id": comment_id})
        cursor.execute("""
            INSERT INTO requests (user_id, requested_by, min_role_to_review, reason, type, details)
            VALUES (%s, %s, %s, %s, %s, %s)""", (uid[0], user["uid"], 0, reason, "report", details))
        audit_log(
            "comment_report",
            str(comment_id),
            "INFO",
            request=request,
            user=user
        )
        return {"message": "reported successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"request execution error: {str(e)}")

#######################################################################
#                               MODERATION                            #
#######################################################################

@app.post("/moderation/mute")
def mute(request: MuteRequest, http_request: Request, user=Depends(require_permissions("user.mute"))):
    try:
        user_id = request.user_id
        mod_id = user["uid"]
        is_muted = mute_checker(user_id)
        data = cursor.fetchone()
        if is_muted == False:
            now = datetime.now()
            reason = f"{request.reason} | comment #{request.comment_id} content: {request.comment_content}"
            duration = request.duration  # translated translated "1d 2h"
            expires = now + parse_duration(duration)

            cursor.execute("""
                INSERT INTO mutes (user_id, moderator_id, reason, muted_at, expires_at)
                VALUES (%s, %s, %s, %s, %s);
            """, (user_id, mod_id, reason, now, expires))

            connection.commit()
            audit_log(
                "user_mute",
                str(user_id),
                "INFO",
                request=http_request,
                user=user,
                details={"duration": request.duration}
            )
            return {"message": "User muted successfully"}
        else:
            raise HTTPException(status_code=400, detail="User is already muted")
    except HTTPException:
        raise
    except Exception as e:
        print(f"[ERROR] Mute endpoint error: {e}")
        raise HTTPException(status_code=500, detail=f"Request execution error: {str(e)}")

@app.post("/moderation/unmute")
def unmute(request: UnmuteRequest, http_request: Request, user=Depends(require_permissions("user.unmute"))):
    try:
        user_id = request.user_id
        mod_id = user["uid"]

        # translated, translated translated translated translated translated translated
        cursor.execute("SELECT * FROM mutes WHERE user_id = %s AND active = True", (user_id,))
        mute_record = cursor.fetchone()
        if not mute_record:
            raise HTTPException(status_code=400, detail="User is not muted")

        # translated translated translated, translated translated translated translated
        cursor.execute("SELECT role_id FROM users WHERE id = %s", (user_id,))
        data = cursor.fetchone()
        if not data:
            raise HTTPException(status_code=404, detail="User not found")

        # translated translated, translated translated
        cursor.execute("""
            UPDATE mutes
            SET active = False, unmuted_at = NOW(), unmuted_by = %s
            WHERE user_id = %s AND active = True
        """, (mod_id, user_id))
        connection.commit()

        audit_log(
            "user_unmute",
            str(user_id),
            "INFO",
            request=http_request,
            user=user
        )

        return {"detail": "User unmuted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        print(f"[ERROR] Unmute endpoint error: {e}")
        raise HTTPException(status_code=500, detail=f"Request execution error: {str(e)}")

def reject_requests(user_id: int, type: str):
    if type in ["ban", "unban"]:
        cursor.execute("""
            UPDATE requests SET status = 'closed', reviewed_at = NOW(), reviewed_by = 0 WHERE user_id = %s and type = %s""", (user_id, type))
        connection.commit()

@app.post("/moderation/ban")
def ban(request: BanRequest, http_request: Request, user=Depends(require_permissions("user.ban"))):
    try:
        mod_id = user["uid"]
        user_id = request.user_id
        if mod_id == user_id:
            raise HTTPException(status_code=400, detail="You can't ban yourself")
        cursor.execute("""
            SELECT role_id FROM users WHERE id = %s""", (user_id,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        cursor.execute("""
            SELECT 1 FROM users WHERE id = %s AND is_banned = true""", (user_id,))
        is_banned = cursor.fetchone()
        if is_banned:
            raise HTTPException(status_code=400, detail=f"request execution error: banned already")
        else:
            if has_permission(user, "moderation.requests.handle"):
                cursor.execute("""
                    UPDATE users SET is_banned = true WHERE id = %s""", (user_id,))
                connection.commit()
                audit_log(
                    "user_ban",
                    str(user_id),
                    "INFO",
                    request=http_request,
                    user=user
                )
                try:
                    reject_requests(user_id, "ban")
                except Exception as e:
                    print(f"[WARN] Failed to reject requests for banned user {user_id}: {e}")
                return {"message":"User banned successfully!"}
            else:
                reason = request.reason
                cursor.execute("""
                    INSERT INTO requests (user_id, requested_by, min_role_to_review, reason, type) VALUES (%s, %s, %s, %s, %s)""", (user_id, mod_id, 0, reason, "ban"))
                connection.commit()
                audit_log(
                    "user_ban_request",
                    str(user_id),
                    "INFO",
                    request=http_request,
                    user=user
                )
                return {"message":"request"}
    except HTTPException:
        raise
    except Exception as e:
        print(f"[ERROR] Ban endpoint error: {e}")
        raise HTTPException(status_code=500, detail=f"request execution error: {str(e)}")

@app.post("/moderation/unban")
def unban(request: BanRequest, http_request: Request, user=Depends(require_permissions("user.unban"))):
    try:
        mod_id = user["uid"]
        user_id = request.user_id
        if mod_id == user_id:
            raise HTTPException(status_code=400, detail="You can't unban yourself")
        cursor.execute("""
            SELECT role_id FROM users WHERE id = %s""", (user_id,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        cursor.execute("""
            SELECT 1 FROM users WHERE id = %s AND is_banned = false""", (user_id,))
        is_banned = cursor.fetchone()
        if is_banned:
            raise HTTPException(status_code=400, detail=f"request execution error: not banned")
        else:
            if has_permission(user, "moderation.requests.handle"):
                cursor.execute("""
                    UPDATE users SET is_banned = false WHERE id = %s""", (user_id,))
                connection.commit()
                audit_log(
                    "user_unban",
                    str(user_id),
                    "INFO",
                    request=http_request,
                    user=user
                )
                try:
                    reject_requests(user_id, "unban")
                except Exception as e:
                    print(f"[WARN] Failed to reject requests for unbanned user {user_id}: {e}")
                return {"message":"User unbanned successfully!"}
            else:
                reason = request.reason
                cursor.execute("""
                    INSERT INTO requests (user_id, requested_by, min_role_to_review, reason, type) VALUES (%s, %s, %s, %s, %s)""", (user_id, mod_id, 0, reason, "unban"))
                connection.commit()
                audit_log(
                    "user_unban_request",
                    str(user_id),
                    "INFO",
                    request=http_request,
                    user=user
                )
                return {"message":"request"}
    except HTTPException:
        raise
    except Exception as e:
        print(f"[ERROR] Unban endpoint error: {e}")
        raise HTTPException(status_code=500, detail=f"request execution error: {str(e)}")

@app.get("/moderation/get-requests")
def get_requests(
    status: Optional[str] = Query(None, pattern="^(pending|approved|rejected|closed)$"),
    type: Optional[str] = Query(None, pattern="^(ban|unban|report)$"),
    user_id: Optional[int] = Query(None),
    reviewed_by: Optional[int] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    offset: int = Query(0, ge=0),
    user=Depends(require_permissions("moderation.requests.view"))):
    limit = 50
    try:
        def normalize_dt(value: Optional[datetime]) -> Optional[datetime]:
            if value is None:
                return None
            if isinstance(value, datetime):
                return value
            return datetime.fromisoformat(str(value))

        def format_relative(dt: datetime, now: datetime) -> str:
            diff = now - dt
            seconds = int(diff.total_seconds())
            minutes = seconds // 60
            hours = minutes // 60
            days = diff.days

            if seconds < 60:
                return "just now"
            if minutes < 60:
                return f"{minutes} minute{'s' if minutes != 1 else ''} ago" + dt.strftime(" at %H:%M:%S")
            if hours < 24:
                return f"{hours} hour{'s' if hours != 1 else ''} ago" + dt.strftime(" at %H:%M:%S")
            if days < 7:
                return f"{days} day{'s' if days != 1 else ''} ago" + dt.strftime(" at %H:%M:%S")
            return dt.strftime("%d-%m-%Y at %H:%M:%S")

        query = """
            SELECT
                r.id, r.user_id, r.requested_by, r.min_role_to_review, r.status,
                r.created_at, r.reviewed_at, r.reviewed_by, r.reason, r.type, r.details,
                u_target.username, u_target.email,
                u_requester.username, u_requester.email, u_requester.role_id
            FROM requests r
            LEFT JOIN users u_target ON u_target.id = r.user_id
            LEFT JOIN users u_requester ON u_requester.id = r.requested_by
            WHERE TRUE
        """
        params = []

        if status:
            query += "AND r.status = %s "
            params.append(status)
        if type:
            query += "AND r.type = %s "
            params.append(type)
        if user_id:
            query += "AND r.user_id = %s "
            params.append(user_id)
        if reviewed_by:
            query += "AND r.reviewed_by = %s "
            params.append(reviewed_by)
        if date_from:
            query += "AND r.created_at >= %s "
            params.append(date_from)
        if date_to:
            query += "AND r.created_at <= %s "
            params.append(date_to)

        query += "ORDER BY r.created_at DESC LIMIT %s OFFSET %s "
        params.extend([limit, offset])

        cursor.execute(query, tuple(params))
        data = cursor.fetchall()
        correct_data = []
        for row in data:
            utc_plus_3 = timezone(timedelta(hours=3))
            now = datetime.now(utc_plus_3)
            requested_at = normalize_dt(row[5])
            reviewed_at = normalize_dt(row[6])

            if requested_at and requested_at.tzinfo is None:
                requested_at = requested_at.replace(tzinfo=utc_plus_3)
            if reviewed_at and reviewed_at.tzinfo is None:
                reviewed_at = reviewed_at.replace(tzinfo=utc_plus_3)

            requested_at_str = format_relative(requested_at, now) if requested_at else None
            reviewed_at_str = format_relative(reviewed_at, now) if reviewed_at else "not reviewed"

            can_be_reviewed = has_permission(user, "moderation.requests.handle") and row[4] == "pending"

            requester_role_id = row[15] if row[15] is not None else 0
            source = "admin" if requester_role_id >= 4 else "user"

            req_type = row[9] or "unknown"
            title = f"{req_type.upper()} request"

            reported_by = row[13] or f"User #{row[2]}"
            reported_user = row[11] or f"User #{row[1]}"

            details_value = row[10]
            details_payload = {}
            if isinstance(details_value, dict):
                details_payload = details_value
            else:
                try:
                    details_payload = json.loads(details_value) if details_value else {}
                except Exception:
                    details_payload = {}

            correct_data.append({
                "id": row[0],
                "user_id": row[1],
                "requested_by": row[2],
                "can_be_reviewed": can_be_reviewed,
                "status": row[4],
                "requested_at": requested_at_str,
                "reviewed_at": reviewed_at_str,
                "reviewed_by": row[7],
                "details": details_payload,
                "type": req_type,
                "title": title,
                "source": source,
                "priority": details_payload.get("priority", "medium"),
                "reported_by": reported_by,
                "reported_user": reported_user,
                "created_at": requested_at.isoformat() if requested_at else None,
                "reason": row[8],
                "content": row[8]
            })
        return {"requests": correct_data}
    except Exception as e:

        raise HTTPException(status_code=500, detail=f"request execution error: {str(e)}")

def send_report_mail(requested_by_uname: list, reviewed_by_uname: list, action: str) -> str:
    part_one = """
            <!doctype html><html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head><title>example.com</title><!--[if !mso]><!--><meta http-equiv="X-UA-Compatible" content="IE=edge"><!--<![endif]--><meta http-equiv="Content-Type" content="text/html; charset=UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style type="text/css">#outlook a { padding:0; }
              body { margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%; }
              table, td { border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt; }
              img { border:0;height:auto;line-height:100%; outline:none;text-decoration:none;-ms-interpolation-mode:bicubic; }
              p { display:block;margin:13px 0; }</style><!--[if mso]>
            <noscript>
            <xml>
            <o:OfficeDocumentSettings>
              <o:AllowPNG/>
              <o:PixelsPerInch>96</o:PixelsPerInch>
            </o:OfficeDocumentSettings>
            </xml>
            </noscript>
            <![endif]--><!--[if lte mso 11]>
            <style type="text/css">
              .mj-outlook-group-fix { width:100% !important; }
            </style>
            <![endif]--><!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet" type="text/css"><style type="text/css">@import url(https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap);</style><!--<![endif]--><style type="text/css">@media only screen and (min-width:480px) {
            .mj-column-per-100 { width:100% !important; max-width: 100%; }
          }</style><style media="screen and (min-width:480px)">.moz-text-html .mj-column-per-100 { width:100% !important; max-width: 100%; }</style><style type="text/css"></style><style type="text/css">.pulse {
            animation: pulseGlow 1.5s infinite alternate;
          }
          @keyframes pulseGlow {
            from { color: #14ffb3; }
            to   { color: white; }
          }
          a { text-decoration: none; color: #00ffc3; }
          a:hover { color: #14ffb3; }</style></head><body style="word-spacing:normal;background-color:#0a0c10;"><div style="background-color:#0a0c10;"><!-- Hero --><!--[if mso | IE]><table align="center" border="0" cellpadding="0" cellspacing="0" class="" style="width:600px;" width="600" bgcolor="#0a0c10" ><tr><td style="line-height:0px;font-size:0px;mso-line-height-rule:exactly;"><![endif]--><div style="background:#0a0c10;background-color:#0a0c10;margin:0px auto;max-width:600px;"><table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background:#0a0c10;background-color:#0a0c10;width:100%;"><tbody><tr><td style="border-bottom:1px solid #1b1e22;direction:ltr;font-size:0px;padding:40px 20px;text-align:center;"><!--[if mso | IE]><table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr><td class="" style="vertical-align:top;width:560px;" ><![endif]--><div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" style="vertical-align:top;" width="100%"><tbody><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:26px;line-height:1;text-align:center;color:#14ffb3;">example.com</div></td></tr><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:16px;line-height:1;text-align:center;color:#89ffe3;">Thank You for Your Report</div></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--><!-- Verification Code --><!--[if mso | IE]><table align="center" border="0" cellpadding="0" cellspacing="0" class="" style="width:600px;" width="600" bgcolor="#0a0c10" ><tr><td style="line-height:0px;font-size:0px;mso-line-height-rule:exactly;"><![endif]--><div style="background:#0a0c10;background-color:#0a0c10;margin:0px auto;max-width:600px;"><table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background:#0a0c10;background-color:#0a0c10;width:100%;"><tbody><tr><td style="direction:ltr;font-size:0px;padding:20px 20px;text-align:center;"><!--[if mso | IE]><table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr><td class="" style="vertical-align:top;width:560px;" ><![endif]--><div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tbody><tr><td style="background-color:rgba(0, 255, 195, 0.05);border:1px solid #1b1e22;border-left:3px solid #14ffb3;vertical-align:top;padding:15px;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tbody><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:13px;line-height:1;text-align:left;color:#00ffc3;">&nbsp;</div></td></tr><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:16px;line-height:1;text-align:left;color:#cafff2;">Hello <strong style="color: #14ffb3">"""
    part_approved = """</strong>,<br><br>Thank you for submitting your report. We have reviewed the situation and taken appropriate action. The user you reported has been restricted.<br><br>We truly appreciate your vigilance and contribution in keeping our community safe and respectful.<br><br>Best regards,<br><strong style="color: #14ffb3">"""
    part_rejected = """</strong>,<br><br>Thank you for submitting your report. We have reviewed the situation, but no action was deemed necessary at this time.<br><br>We still highly value your effort in helping us maintain a safe and respectful community, and we encourage you to continue reporting any issues you encounter.<br><br>Best regards,<br><strong style="color: #14ffb3">"""
    part_three = """
    </strong> from example.com Team</div></td></tr><tr><td align="left" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:13px;line-height:1;text-align:left;color:#00ffc3;">&nbsp;</div></td></tr></tbody></table></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--><!-- Footer --><!--[if mso | IE]><table align="center" border="0" cellpadding="0" cellspacing="0" class="" style="width:600px;" width="600" bgcolor="#0a0c10" ><tr><td style="line-height:0px;font-size:0px;mso-line-height-rule:exactly;"><![endif]--><div style="background:#0a0c10;background-color:#0a0c10;margin:0px auto;max-width:600px;"><table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background:#0a0c10;background-color:#0a0c10;width:100%;"><tbody><tr><td style="border-top:1px solid #1b1e22;direction:ltr;font-size:0px;padding:30px 20px;text-align:center;"><!--[if mso | IE]><table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr><td class="" style="vertical-align:top;width:560px;" ><![endif]--><div class="mj-column-per-100 mj-outlook-group-fix" style="font-size:0px;text-align:left;direction:ltr;display:inline-block;vertical-align:top;width:100%;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" style="vertical-align:top;" width="100%"><tbody><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:14px;line-height:1;text-align:center;color:#00ffc3;"><a href="/terms">Terms of Use</a> | <a href="/privacy">Privacy Policy</a> | <a href="/data-security">Security Policy</a></div></td></tr><tr><td align="center" style="font-size:0px;padding:10px 25px;word-break:break-word;"><div style="font-family:'Share Tech Mono', monospace;font-size:12px;line-height:1;text-align:center;color:#86ffe2;">© 2025 example.com</div></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></td></tr></tbody></table></div><!--[if mso | IE]></td></tr></table><![endif]--></div></body></html>"""

    if action == "approve":
        rep_message = (
            part_one + str(requested_by_uname[0].rstrip())
            + part_approved + str(reviewed_by_uname[0].rstrip())
            + part_three
        )
    elif action == "reject":
        rep_message = (
            part_one + str(requested_by_uname[0].rstrip())
            + part_rejected + str(reviewed_by_uname[0].rstrip())
            + part_three
        )
    else:
        raise ValueError("Unknown action for send_report_mail")

    # requested_by_uname: [username, email]
    send_email(
        str(requested_by_uname[1]),
        "Thank You for Your Report",
        rep_message
    )
    return rep_message


@app.post("/moderation/request-action")
def request_action(request: RequestActionRequest, http_request: Request, user=Depends(require_permissions("moderation.requests.handle"))):
    try:
        r_id = request.id

        cursor.execute("""
            SELECT * FROM requests
            WHERE id = %s AND status = 'pending' AND requested_by != %s
        """, (r_id, user["uid"]))
        result = cursor.fetchone()

        if not result:
            return {"detail": "request not found"}

        # ---- translated translated translated translated translated (translated translated translated)
        # result[1] -> target user_id (translated translated translated translated)
        # result[2] -> requested_by (translated translated translated/translated)
        # result[3] -> min_role
        # result[7] -> reviewed_by (translated translated translated None/0, translated translated translated)
        # result[8] -> reason (translated mute/ban)
        # result[9] -> type ("ban" | "unban" | "report")
        target_user_id = result[1]
        requested_by_id = result[2]
        reason = result[8]
        req_type = result[9]

        if request.action == "approve" and not has_permission(user, "moderation.requests.approve"):
            raise HTTPException(status_code=403, detail="Insufficient rights")
        if request.action == "reject" and not has_permission(user, "moderation.requests.reject"):
            raise HTTPException(status_code=403, detail="Insufficient rights")

        # -------------------- APPROVE --------------------
        if request.action == "approve":
            # (1) translated ban/unban translated translated translated translated
            if req_type in ["ban", "unban"] or (req_type == "report" and request.restriction_type == "ban"):
                ban_user = None
                if req_type == "ban" or request.restriction_type == "ban":
                    ban_user = True
                elif req_type == "unban":
                    ban_user = False

                if ban_user is None:
                    raise HTTPException(status_code=400, detail="Missing ban/unban decision")

                # translated translated translated
                cursor.execute("""
                    UPDATE users
                    SET is_banned = %s
                    WHERE id = %s
                """, (ban_user, target_user_id))

                # translated translated translated
                cursor.execute("""
                    UPDATE requests
                    SET status='approved', reviewed_by=%s, reviewed_at=NOW()
                    WHERE id=%s
                """, (user["uid"], r_id))

                # translated translated pending ban/unban translated translated translated
                cursor.execute("""
                    UPDATE requests
                    SET status='closed', reviewed_by=0, reviewed_at=NOW()
                    WHERE user_id = %s AND type IN ('ban','unban') AND status='pending'
                """, (target_user_id,))

                # translated translated translated translated translated → translated translated "approved"
                if req_type == "report":
                    cursor.execute("SELECT username, email FROM users WHERE id=%s", (requested_by_id,))
                    requested_by_uname = cursor.fetchone()
                    cursor.execute("SELECT username FROM users WHERE id=%s", (user["uid"],))
                    reviewed_by_uname = cursor.fetchone()
                    if requested_by_uname and reviewed_by_uname:
                        send_report_mail(requested_by_uname, reviewed_by_uname, "approve")

                connection.commit()
                audit_log(
                    "request_action",
                    str(r_id),
                    "INFO",
                    request=http_request,
                    user=user,
                    details={"action": "approve", "type": req_type}
                )
                return {"message": f"{req_type} approved successfully"}

            # (2) translated translated mute
            if req_type == "report" and request.restriction_type == "mute" and request.restriction_duration:
                # translated expires_at
                now = datetime.utcnow()
                if not getattr(request, "restriction_duration", None):
                    raise HTTPException(status_code=400, detail="restriction_duration is required for mute")

                expires_at = now + parse_duration(request.restriction_duration)

                cursor.execute("""
                    INSERT INTO mutes (user_id, moderator_id, reason, expires_at)
                    VALUES (%s, %s, %s, %s)
                """, (target_user_id, user["uid"], reason, expires_at))

                cursor.execute("""
                    UPDATE requests
                    SET status='approved', reviewed_by=%s, reviewed_at=NOW()
                    WHERE id=%s
                """, (user["uid"], r_id))

                # (translated) translated translated translated ban/unban translated translated translated — translated translated translated translated
                cursor.execute("""
                    UPDATE requests
                    SET status='closed', reviewed_by=0, reviewed_at=NOW()
                    WHERE user_id = %s AND type IN ('ban','unban') AND status='pending'
                """, (target_user_id,))

                # translated "approved"
                cursor.execute("SELECT username, email FROM users WHERE id=%s", (requested_by_id,))
                requested_by_uname = cursor.fetchone()
                cursor.execute("SELECT username FROM users WHERE id=%s", (user["uid"],))
                reviewed_by_uname = cursor.fetchone()
                if requested_by_uname and reviewed_by_uname:
                    send_report_mail(requested_by_uname, reviewed_by_uname, "approve")

                connection.commit()
                audit_log(
                    "request_action",
                    str(r_id),
                    "INFO",
                    request=http_request,
                    user=user,
                    details={"action": "approve", "type": "report_mute"}
                )
                return {"message": "report (mute) approved successfully"}

            if req_type == "report" and not request.restriction_type:
                cursor.execute("""
                    UPDATE requests
                    SET status='approved', reviewed_by=%s, reviewed_at=NOW()
                    WHERE id=%s
                """, (user["uid"], r_id))

                cursor.execute("SELECT username, email FROM users WHERE id=%s", (requested_by_id,))
                requested_by_uname = cursor.fetchone()
                cursor.execute("SELECT username FROM users WHERE id=%s", (user["uid"],))
                reviewed_by_uname = cursor.fetchone()
                if requested_by_uname and reviewed_by_uname:
                    send_report_mail(requested_by_uname, reviewed_by_uname, "approve")

                connection.commit()
                audit_log(
                    "request_action",
                    str(r_id),
                    "INFO",
                    request=http_request,
                    user=user,
                    details={"action": "approve", "type": "report"}
                )
                return {"message": "report approved successfully"}

            # translated translated translated — translated translated translated
            raise HTTPException(status_code=400, detail="Unsupported approve combination")

        # -------------------- REJECT --------------------
        elif request.action == "reject":
            cursor.execute("""
                UPDATE requests
                SET status='rejected', reviewed_by=%s, reviewed_at=NOW()
                WHERE id=%s
            """, (user["uid"], r_id))

            # translated translated translated — translated "rejected"
            if req_type == "report":
                cursor.execute("SELECT username, email FROM users WHERE id=%s", (requested_by_id,))
                requested_by_uname = cursor.fetchone()
                cursor.execute("SELECT username FROM users WHERE id=%s", (user["uid"],))
                reviewed_by_uname = cursor.fetchone()
                if requested_by_uname and reviewed_by_uname:
                    send_report_mail(requested_by_uname, reviewed_by_uname, "reject")

            connection.commit()
            audit_log(
                "request_action",
                str(r_id),
                "INFO",
                request=http_request,
                user=user,
                details={"action": "reject", "type": req_type}
            )
            return {"message": f"{req_type} rejected successfully"}

        else:
            raise HTTPException(status_code=400, detail="Unknown action")

    except HTTPException:
        raise
    except Exception as e:
        # translated: connection.rollback()
        raise HTTPException(status_code=500, detail=f"request execution error: {str(e)}")

#######################################################################
#                             ADMIN PANEL                             #
#######################################################################
@app.get("/admin/check-rights")
async def check_right(request: Request, response: Response):
    try:
        user = get_current_user(request, response)
        user = ensure_user_permissions(user)
        if not has_permission(user, "admin.access"):
            return {"redirect": "/auth", "has_access": False}
    except HTTPException:
        return {"redirect": "/auth", "has_access": False}

    return {
        "has_access": True,
        "uid": user.get("uid"),
        "role_id": user.get("role_id"),
        "permissions": sorted(list(user.get("permissions", [])))
    }

@app.get("/admin/get-pages")
async def get_pages(user=Depends(require_permissions("admin.access"))):
    required_rights = {
        "Dashboard": ["admin.dashboard"],
        "Users": ["admin.users.manage"],
        "Content": ["admin.content.manage"],
        "Analytics": ["admin.analytics.view"],
        "Settings": ["admin.settings.view"],
        "Audit": ["admin.audit.view"],
        "Admins": ["admin.admins.view"],
        "Requests": ["moderation.requests.view"],
    }

    allowed_pages = [
        page_name
        for page_name, rights in required_rights.items()
        if has_any_permission(user, rights)
    ]

    return {"data": allowed_pages}

@app.get("/admin/getpage/{page_name}", response_class=HTMLResponse)
async def get_page(page_name: str, user=Depends(require_permissions("admin.access"))): #, allowed: bool = Depends(require_admin)
    allowed_pages = {
        "dashboard": "static/admin/html/dashboard.html",
        "users": "static/admin/html/users.html",
        "content": "static/admin/html/content.html",
        "analytics": "static/admin/html/analytics.html",
        "settings": "static/admin/html/settings.html",
        "audit": "static/admin/html/audit.html",
        "admins": "static/admin/html/admins.html",
        "requests": "static/admin/html/requests.html"
    }

    required_rights = {
        "dashboard": ["admin.dashboard"],
        "users": ["admin.users.manage"],
        "content": ["admin.content.manage"],
        "analytics": ["admin.analytics.view"],
        "settings": ["admin.settings.view"],
        "audit": ["admin.audit.view"],
        "admins": ["admin.admins.view"],
        "requests": ["moderation.requests.view"],
    }

    path = allowed_pages.get(page_name.lower())
    if not path or not Path(path).exists():
        raise HTTPException(status_code=404, detail="Page not found")

    if has_any_permission(user, required_rights[page_name.lower()]):
        return Path(path).read_text(encoding="utf-8")    
    else:
        raise HTTPException(status_code=403, detail="Insufficient rights")

@app.get("/admin/dashboard/stats")
def users_count(user=Depends(require_permissions("admin.dashboard"))):
    global cursor
    data = {}
    try:
        # translated SQL translated
        cursor.execute("SELECT COUNT(*) FROM users WHERE is_delete = false;")
        users_count = cursor.fetchone()[0]  # translated translated translated (translated)
        data["users"] = users_count

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

    try:
        # translated SQL translated
        cursor.execute("SELECT COUNT(*) FROM users WHERE status = 'active' AND is_delete = false;")
        users_count = cursor.fetchone()[0]  # translated translated translated (translated)
        data["active_users"] = users_count

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

    try:
        # translated SQL translated
        cursor.execute("SELECT COUNT(*) FROM posts;")
        pages_count = cursor.fetchone()[0]  # translated translated translated (translated)
        data["posts"] = pages_count

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

    try:
        # translated SQL translated
        cursor.execute("""
            SELECT COUNT(*)
            FROM users
            WHERE created_at >= CURRENT_DATE
            AND created_at < CURRENT_DATE + INTERVAL '1 day'
        """)
        users_count = cursor.fetchone()[0]  # translated translated translated (translated)
        data["new_users"] = users_count
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

    return {"data": data, **data}

@app.get("/admin/dashboard/activities")
def activities(user=Depends(require_permissions("admin.audit.view"))):
    utc_plus_3 = timezone(timedelta(hours=3))
    now = datetime.now(utc_plus_3)
    conn = None
    cur = None
    actions_format = {
        "user_login": "User logged in",
        "user_logout": "User logged out",
        "user_register": "User registered",
        "password_change": "Password changed",
        "profile_update": "Profile updated",
        "post_create": "Post created",
        "post_update": "Post updated",
        "post_delete": "Post deleted",
        "comment_create": "Comment created",
        "comment_delete": "Comment deleted",
        "report_create": "Report created",
        "request_create": "Moderation request created",
        "request_approve": "Moderation request approved",
        "request_reject": "Moderation request rejected",
        "admin_login": "Admin logged in",
        "admin_logout": "Admin logged out",
        "settings_update": "Settings updated",
        "permissions_update": "Permissions updated",
        "role_update": "Role updated",
        "user_ban": "User banned",
        "user_unban": "User unbanned",
        "user_mute": "User muted",
        "user_unmute": "User unmuted",
        "api_request": "API request to",
    }
    try:
        conn, cur = get_db_cursor()
        cur.execute("SELECT * FROM admin_activity_view LIMIT 5")
        if cur.description is None:
            activities = []
        else:
            activities = cur.fetchall()
        results = [
            {
                "activity_id": row[0],
                "username": row[1],
                "ip_address": anonimize_ip(row[2]),
                "action": actions_format[row[3]] if row[3] in actions_format else row[3],
                "resource": row[4],
                "time": format_time(row[5]) if row[5] else "unknown",
                "timestamp": row[5].isoformat() if row[5] else None
            }
            for row in activities
        ]

        return {"data": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.get("/admin/dashboard/charts")
def dashboard_charts(user=Depends(require_permissions("admin.dashboard"))):
    conn = None
    cur = None
    try:
        today = datetime.utcnow().date()
        start_date = today - timedelta(days=29)
        end_date = today + timedelta(days=1)

        user_growth_labels = [
            (start_date + timedelta(days=i)).strftime("%Y-%m-%d")
            for i in range(30)
        ]

        activity_start_date = today - timedelta(days=6)
        activity_end_date = today + timedelta(days=1)
        activity_labels = [
            (activity_start_date + timedelta(days=i)).strftime("%Y-%m-%d")
            for i in range(7)
        ]

        conn, cur = get_db_cursor()

        cur.execute(
            """
            SELECT COUNT(*)
            FROM users
            WHERE created_at < %s
              AND (is_delete = false OR updated_at >= %s)
            """,
            (start_date, start_date)
        )
        baseline = cur.fetchone()[0] or 0

        cur.execute(
            """
            SELECT DATE(created_at) AS day, COUNT(*)
            FROM users
            WHERE created_at >= %s AND created_at < %s
            GROUP BY day
            """,
            (start_date, end_date)
        )
        created_map = {row[0].strftime("%Y-%m-%d"): row[1] for row in cur.fetchall()}

        cur.execute(
            """
            SELECT DATE(updated_at) AS day, COUNT(*)
            FROM users
            WHERE is_delete = true
              AND updated_at >= %s AND updated_at < %s
            GROUP BY day
            """,
            (start_date, end_date)
        )
        deleted_map = {row[0].strftime("%Y-%m-%d"): row[1] for row in cur.fetchall()}

        series = []
        current = baseline
        for label in user_growth_labels:
            current += created_map.get(label, 0)
            current -= deleted_map.get(label, 0)
            series.append(current)

        cur.execute(
            """
            SELECT category_id, COUNT(*)
            FROM posts
            GROUP BY category_id
            """
        )
        category_counts = {row[0]: row[1] for row in cur.fetchall()}
        posts_by_category = [
            category_counts.get(1, 0),
            category_counts.get(2, 0),
            category_counts.get(3, 0),
            category_counts.get(4, 0)
        ]

        cur.execute(
                """
                SELECT DATE(created_at) AS day, COUNT(*)
                FROM comments
                WHERE is_deleted = false
                    AND created_at >= %s AND created_at < %s
                GROUP BY day
                """,
                (activity_start_date, activity_end_date)
        )
        comment_map = {row[0].strftime("%Y-%m-%d"): row[1] for row in cur.fetchall()}
        comment_activity = [comment_map.get(label, 0) for label in activity_labels]

        return {
            "data": {
                "user_growth": {"labels": user_growth_labels, "data": series},
                "posts_by_category": {"labels": ["news", "projects", "articles", "experiments"], "data": posts_by_category},
                "activity_heatmap": {"labels": activity_labels, "data": comment_activity}
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.get("/admin/dashboard/system-health")
def dashboard_system_health(user=Depends(require_permissions("admin.settings.view"))):
    return {
        "data": {
            "db_status": "ok",
            "api_response_ms": 0,
            "disk_usage": "-",
            "memory_usage": "-"
        }
    }

@app.get("/admin/dashboard/activities/{activity_id}")
def get_activity(activity_id: int, user=Depends(require_permissions("admin.audit.view"))):
    global cursor
    data = {}
    try:
        activity_id = int(activity_id)
        cursor.execute("""
            SELECT * FROM user_activity_logs
            WHERE id = %s
        """, (activity_id,))

        activity = cursor.fetchall()

        if len(activity) >= 2:
            raise HTTPException(status_code=500, detail="error executing query: Data Base Error, please contact support")
        elif len(activity) == 0:
            raise HTTPException(status_code=404, detail="No Data Found")
        else:
            activity = list(activity[0])
            data["activity_id"] = activity[0]
            data["user_id"] = activity[1]
            data["request_type"] = activity[2]
            data["request_name"] = activity[3]
            data["request_method"] = activity[4]
            data["user_ip"] = activity[5]
            data["user_agent"] = activity[6]
            data["request_path"] = activity[7]
            data["request_time"] = activity[8]
            data["message"] = activity[9]
            return {"data": data}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

#######################################################################
#                          ADMIN DATA APIS                            #
#######################################################################

@app.get("/admin/users/list")
def admin_users_list(
    limit: int = Query(20, ge=1, le=200),
    offset: int = Query(0, ge=0),
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    role: Optional[int] = Query(None),
    user=Depends(require_permissions("admin.users.manage"))
):
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        where = ["1=1", "u.is_delete = false"]
        params = []

        if search:
            where.append("(u.username ILIKE %s OR u.email ILIKE %s)")
            like = f"%{search}%"
            params.extend([like, like])

        if status:
            if status == "banned":
                where.append("u.is_banned = true")
            elif status == "active":
                where.append("u.status = 'active' AND u.is_banned = false")
            else:
                where.append("u.status = %s")
                params.append(status)

        if role is not None:
            where.append("u.role_id = %s")
            params.append(role)

        where_sql = " AND ".join(where)

        cur.execute(
            f"""
            SELECT
                u.id, u.username, u.email, u.role_id, u.status, u.created_at, u.is_banned,
                COALESCE(u.is_system, false) AS is_system,
                EXISTS (
                    SELECT 1 FROM mutes m
                    WHERE m.user_id = u.id
                      AND m.active = true
                      AND (m.expires_at IS NULL OR m.expires_at > NOW())
                ) AS is_muted
            FROM users u
            WHERE {where_sql}
            ORDER BY u.id DESC
            LIMIT %s OFFSET %s
            """,
            tuple(params + [limit, offset])
        )
        rows = cur.fetchall()

        cur.execute(f"SELECT COUNT(*) FROM users u WHERE {where_sql}", tuple(params))
        total = cur.fetchone()[0]

        data = [
            {
                "id": r[0],
                "username": r[1],
                "email": r[2],
                "role_id": r[3],
                "status": r[4],
                "created_at": r[5].isoformat() if r[5] else None,
                "is_banned": bool(r[6]),
                "is_system": bool(r[7]),
                "is_muted": bool(r[8])
            }
            for r in rows
        ]
        return {"data": data, "total": total}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.get("/admin/users/{user_id}/profile")
def admin_user_profile(user_id: int, user=Depends(require_permissions("admin.users.manage"))):
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        cur.execute(
            """
            SELECT id, username, email, role_id, status, is_banned, COALESCE(is_system, false), created_at
            FROM users
            WHERE id = %s
            """,
            (user_id,)
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")

        user_data = {
            "id": row[0],
            "username": row[1],
            "email": row[2],
            "role_id": row[3],
            "status": row[4],
            "is_banned": bool(row[5]),
            "is_system": bool(row[6]),
            "created_at": row[7].isoformat() if row[7] else None
        }

        cur.execute(
            """
            SELECT id, title, status, category_id, created_at
            FROM posts
            WHERE author = %s
            ORDER BY created_at DESC
            LIMIT 10
            """,
            (user_id,)
        )
        posts = [
            {
                "id": r[0],
                "title": r[1],
                "status": r[2],
                "category_id": r[3],
                "created_at": r[4].isoformat() if r[4] else None
            }
            for r in cur.fetchall()
        ]

        cur.execute(
            """
            SELECT id, post_id, content, created_at
            FROM comments
            WHERE user_id = %s AND is_deleted = false
            ORDER BY created_at DESC
            LIMIT 10
            """,
            (user_id,)
        )
        comments = [
            {
                "id": r[0],
                "post_id": r[1],
                "content": r[2],
                "created_at": r[3].isoformat() if r[3] else None
            }
            for r in cur.fetchall()
        ]

        cur.execute(
            """
            SELECT id, action_type, action_target, created_at
            FROM user_activity_logs
            WHERE user_id = %s
            ORDER BY created_at DESC
            LIMIT 10
            """,
            (user_id,)
        )
        logs = [
            {
                "id": r[0],
                "action": r[1],
                "resource": r[2],
                "created_at": r[3].isoformat() if r[3] else None
            }
            for r in cur.fetchall()
        ]

        cur.execute("SELECT COUNT(*) FROM posts WHERE author = %s", (user_id,))
        posts_count = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM comments WHERE user_id = %s AND is_deleted = false", (user_id,))
        comments_count = cur.fetchone()[0]

        return {
            "user": user_data,
            "stats": {
                "posts": posts_count,
                "comments": comments_count
            },
            "posts": posts,
            "comments": comments,
            "logs": logs
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.post("/admin/users/{user_id}/delete")
def admin_user_delete(user_id: int, http_request: Request, user=Depends(require_permissions("admin.users.manage"))):
    try:
        cursor.execute("SELECT COALESCE(is_system, false) FROM users WHERE id = %s", (user_id,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        if row[0]:
            raise HTTPException(status_code=403, detail="System accounts cannot be deleted")

        cursor.execute(
            "UPDATE users SET is_delete = true, updated_at = NOW() WHERE id = %s",
            (user_id,)
        )
        connection.commit()

        audit_log(
            "user_soft_delete",
            str(user_id),
            "INFO",
            request=http_request,
            user=user
        )

        return {"message": "User deleted"}
    except HTTPException:
        raise
    except Exception as e:
        connection.rollback()
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")


@app.get("/admin/users/stats")
def admin_users_stats(user=Depends(require_permissions("admin.users.manage"))):
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        cur.execute("SELECT COUNT(*) FROM users WHERE is_delete = false")
        total = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM users WHERE status = 'active' AND is_banned = false AND is_delete = false")
        active = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM users WHERE is_banned = true AND is_delete = false")
        banned = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM users WHERE role_id >= 4 AND is_delete = false")
        moderators = cur.fetchone()[0]
        return {"data": {"total": total, "active": active, "banned": banned, "moderators": moderators}}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.get("/admin/users/bans")
def admin_users_bans(user=Depends(require_permissions("admin.users.manage"))):
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        cur.execute("""
            SELECT u.id, u.username, u.is_banned
            FROM users u
            WHERE u.is_banned = true
            ORDER BY u.id DESC
        """)
        rows = cur.fetchall()
        data = [
            {
                "id": r[0],
                "username": r[1],
                "is_banned": bool(r[2])
            }
            for r in rows
        ]
        return {"data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.get("/admin/users/mutes")
def admin_users_mutes(user=Depends(require_permissions("admin.users.manage"))):
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        cur.execute("""
            SELECT m.id, u.id, u.username, m.reason, m.expires_at
            FROM mutes m
            JOIN users u ON m.user_id = u.id
            WHERE m.active = true
            ORDER BY m.expires_at DESC
        """)
        rows = cur.fetchall()
        data = [
            {
                "id": r[0],
                "user_id": r[1],
                "username": r[2],
                "reason": r[3],
                "expires_at": r[4].isoformat() if r[4] else None
            }
            for r in rows
        ]
        return {"data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.get("/admin/admins/list")
def admin_admins_list(user=Depends(require_permissions("admin.admins.view"))):
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        cur.execute("""
            SELECT id, username, email, role_id, status, last_activity
            FROM users
            WHERE role_id >= 4
            ORDER BY id DESC
        """)
        rows = cur.fetchall()
        data = [
            {
                "id": r[0],
                "username": r[1],
                "email": r[2],
                "role": r[3],
                "role_id": r[3],
                "status": r[4],
                "last_login": r[5].isoformat() if r[5] else None,
                "twofa_enabled": False
            }
            for r in rows
        ]
        return {"data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.get("/admin/users/non-admin")
def admin_get_non_admin_users(user=Depends(require_permissions("admin.admins.manage"))):
    """translated translated translated, translated translated translated translated (translated translated translated)"""
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        cur.execute("""
            SELECT id, username, email, role_id, status
            FROM users
            WHERE is_delete = false
            ORDER BY username ASC
        """)
        rows = cur.fetchall()
        data = [
            {
                "id": r[0],
                "username": r[1],
                "email": r[2],
                "role_id": r[3],
                "status": r[4]
            }
            for r in rows
        ]
        return {"data": data}
    except Exception as e:
        logging.error(f"Error fetching non-admin users: {str(e)}")
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.get("/admin/roles/list")
def admin_get_roles(user=Depends(require_permissions("admin.admins.manage"))):
    """translated translated translated translated translated (translated role_id > 1)"""
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        cur.execute("""
            SELECT id, role_name, description
            FROM roles
            WHERE id > 1
            ORDER BY id ASC
        """)
        rows = cur.fetchall()
        data = [
            {
                "id": r[0],
                "name": r[1],
                "description": r[2] if r[2] else ""
            }
            for r in rows
        ]
        return {"data": data}
    except Exception as e:
        logging.error(f"Error fetching roles: {str(e)}")
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.post("/admin/users/assign-role")
def admin_assign_role(request: Request, user=Depends(require_permissions("admin.admins.manage"))):
    """translated translated translated"""
    try:
        payload = request.json
        user_id = payload.get("user_id")
        role_id = payload.get("role_id")
        
        if not user_id or not role_id:
            raise HTTPException(status_code=400, detail="user_id and role_id are required")
        
        conn, cur = get_db_cursor()
        
        # translated translated translated translated
        cur.execute("SELECT id FROM users WHERE id = %s AND is_delete = false", (user_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="User not found")
        
        # translated translated translated translated translated id > 1
        cur.execute("SELECT id FROM roles WHERE id = %s AND id > 1", (role_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=400, detail="Invalid role")
        
        # translated translated
        cur.execute("""
            UPDATE users 
            SET role_id = %s, updated_at = CURRENT_TIMESTAMP
            WHERE id = %s
        """, (role_id, user_id))
        
        connection.commit()
        
        # translated translated
        cur.execute("""
            INSERT INTO audit_logs (user, action, resource, details, ip_address, status)
            VALUES (%s, %s, %s, %s, %s, %s)
        """, (
            user.username,
            "role_assignment",
            f"/users/{user_id}",
            json.dumps({"role_id": role_id}),
            request.client.host if request.client else "unknown",
            "success"
        ))
        
        connection.commit()
        
        return {"message": f"Role {role_id} assigned to user {user_id}"}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error assigning role: {str(e)}")
        raise HTTPException(status_code=500, detail=f"error: {str(e)}")


@app.post("/admin/admins/create")
def admin_admins_create(payload: AdminCreateRequest, request: Request, user=Depends(require_permissions("admin.admins.manage"))):
    try:
        cursor.execute("SELECT id FROM users WHERE email = %s OR username = %s", (payload.email, payload.username))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="Username or email already exists")

        now = datetime.utcnow()
        hashed_password = hash_password(payload.password)
        client_ip = request.client.host if request.client else None

        cursor.execute("""
            INSERT INTO users (username, email, password_hash, first_name, last_name, role_id, status, created_at, updated_at, created_ip, last_ip)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id
        """, (
            payload.username, payload.email, hashed_password, None, None,
            payload.role_id, payload.status or "active", now, now, client_ip, client_ip
        ))
        admin_id = cursor.fetchone()[0]
        connection.commit()

        audit_log("admin_create", payload.username, "INFO", request=request, user=user)
        return {"data": {"id": admin_id, "username": payload.username, "email": payload.email}}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")


@app.patch("/admin/admins/{admin_id}")
def admin_admins_update(admin_id: int, payload: AdminUpdateRequest, request: Request, user=Depends(require_permissions("admin.admins.manage"))):
    try:
        updates = []
        params = []
        if payload.email is not None:
            updates.append("email = %s")
            params.append(payload.email)
        if payload.role_id is not None:
            updates.append("role_id = %s")
            params.append(payload.role_id)
        if payload.status is not None:
            updates.append("status = %s")
            params.append(payload.status)

        if not updates:
            return {"message": "No changes"}

        params.append(admin_id)
        cursor.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = %s", tuple(params))
        connection.commit()
        audit_log("admin_update", str(admin_id), "INFO", request=request, user=user)
        return {"message": "Admin updated successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")


@app.delete("/admin/admins/{admin_id}")
def admin_admins_delete(admin_id: int, request: Request, user=Depends(require_permissions("admin.admins.manage"))):
    try:
        cursor.execute("DELETE FROM users WHERE id = %s", (admin_id,))
        connection.commit()
        audit_log("admin_delete", str(admin_id), "INFO", request=request, user=user)
        return {"message": "Admin deleted successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")


@app.get("/admin/posts/list")
def admin_posts_list(
    status: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    limit: int = Query(20, ge=1, le=200),
    offset: int = Query(0, ge=0),
    user=Depends(require_permissions("admin.content.manage"))
):
    conn = None
    cur = None
    try:
        category_ids = {
            "news": 1,
            "projects": 2,
            "articles": 3,
            "experiments": 4
        }
        where = ["1=1"]
        params = []

        if search:
            where.append("(p.title ILIKE %s OR p.description ILIKE %s)")
            like = f"%{search}%"
            params.extend([like, like])

        if category and category in category_ids:
            where.append("p.category_id = %s")
            params.append(category_ids[category])

        if status:
            where.append("p.status = %s")
            params.append(status)

        where_sql = " AND ".join(where)

        conn, cur = get_db_cursor()
        cur.execute(
            f"""
            SELECT p.id, p.title, p.created_at, p.category_id, p.author, u.username, p.status
            FROM posts p
            LEFT JOIN users u ON u.id = p.author
            WHERE {where_sql}
            ORDER BY p.id DESC
            LIMIT %s OFFSET %s
            """,
            tuple(params + [limit, offset])
        )
        rows = cur.fetchall()

        cur.execute(f"SELECT COUNT(*) FROM posts p WHERE {where_sql}", tuple(params))
        total = cur.fetchone()[0]

        reverse_category = {v: k for k, v in category_ids.items()}
        data = [
            {
                "id": r[0],
                "title": r[1],
                "status": r[6] or "published",  # Get status from database (index 6)
                "author": r[5] or "Unknown",
                "category": reverse_category.get(r[3], "unknown"),
                "category_id": r[3],
                "views": 0,
                "created_at": r[2].isoformat() if r[2] else None
            }
            for r in rows
        ]
        return {"data": data, "total": total}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.patch("/admin/posts/transfer/{post_id}")
def admin_transfer_post(
    post_id: int,
    payload: TransferPostRequest,
    request: Request,
    user=Depends(require_permissions("admin.content.manage"))
):
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()

        cur.execute("SELECT id FROM posts WHERE id = %s", (post_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Post not found")

        updates = []
        params = []

        if payload.author_id is not None:
            cur.execute("SELECT id FROM users WHERE id = %s AND is_delete = false", (payload.author_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="Author not found")
            updates.append("author = %s")
            params.append(payload.author_id)

        if payload.category_id is not None:
            allowed_categories = {1, 2, 3, 4}
            if payload.category_id not in allowed_categories:
                raise HTTPException(status_code=400, detail="Invalid category_id")
            updates.append("category_id = %s")
            params.append(payload.category_id)

        if not updates:
            raise HTTPException(status_code=400, detail="No changes provided")

        params.append(post_id)
        cur.execute(f"UPDATE posts SET {', '.join(updates)} WHERE id = %s", tuple(params))
        conn.commit()

        audit_log(
            "post_transfer",
            str(post_id),
            "INFO",
            request=request,
            user=user,
            details={"author_id": payload.author_id, "category_id": payload.category_id}
        )

        return {"success": True}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.get("/admin/categories/list")
def admin_categories_list(user=Depends(require_permissions("admin.content.manage"))):
    conn = None
    cur = None
    try:
        categories = {
            1: "news",
            2: "projects",
            3: "articles",
            4: "experiments"
        }
        conn, cur = get_db_cursor()
        cur.execute("SELECT category_id, COUNT(*) FROM posts GROUP BY category_id")
        rows = cur.fetchall()
        counts = {r[0]: r[1] for r in rows}
        data = [
            {"id": cid, "name": name, "count": counts.get(cid, 0)}
            for cid, name in categories.items()
        ]
        return {"data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.post("/admin/categories/create")
def admin_categories_create(payload: dict = Body(...), user=Depends(require_permissions("admin.content.manage"))):
    name = payload.get("name")
    if not name:
        raise HTTPException(status_code=400, detail="Missing category name")
    return {"success": True, "data": {"id": 0, "name": name}}


@app.get("/admin/audit-logs")
def admin_audit_logs(
    limit: int = Query(20, ge=1, le=200),
    offset: int = Query(0, ge=0),
    action: Optional[str] = Query(None),
    user_name: Optional[str] = Query(None, alias="user"),
    resource: Optional[str] = Query(None),
    ip: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    user=Depends(require_permissions("admin.audit.view"))
):
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        where = ["1=1"]
        params = []

        if action:
            where.append("l.action_type ILIKE %s")
            params.append(f"%{action}%")
        if user_name:
            where.append("u.username ILIKE %s")
            params.append(f"%{user_name}%")
        if resource:
            where.append("l.action_target ILIKE %s")
            params.append(f"%{resource}%")
        if ip:
            where.append("CAST(l.ip_address AS TEXT) ILIKE %s")
            params.append(f"%{ip}%")
        if date_from:
            where.append("l.created_at >= %s")
            params.append(date_from)
        if date_to:
            where.append("l.created_at <= %s")
            params.append(date_to)

        where_sql = " AND ".join(where)

        cur.execute(
            f"""
            SELECT l.id, u.username, l.action_type, l.action_target, l.created_at,
                   l.ip_address, l.additional_data
            FROM user_activity_logs l
            JOIN users u ON u.id = l.user_id
            WHERE {where_sql}
            ORDER BY l.created_at DESC
            LIMIT %s OFFSET %s
            """,
            tuple(params + [limit, offset])
        )
        rows = cur.fetchall()

        cur.execute(
            f"""SELECT COUNT(*) FROM user_activity_logs l JOIN users u ON u.id = l.user_id WHERE {where_sql}""",
            tuple(params)
        )
        total = cur.fetchone()[0]

        data = []
        for r in rows:
            details = r[6]
            if isinstance(details, dict):
                details_json = details
            else:
                try:
                    details_json = json.loads(details) if details else {}
                except Exception:
                    details_json = {}

            level = details_json.get("level", "INFO")
            status = "success"
            if level == "ERROR":
                status = "error"
            elif level == "WARNING":
                status = "warning"

            data.append({
                "id": r[0],
                "timestamp": r[4].isoformat() if r[4] else None,
                "user": r[1],
                "action": r[2],
                "resource": r[3],
                "details": json.dumps(details_json) if details_json else "",
                "ip_address": str(r[5]) if r[5] else None,
                "status": status
            })

        return {"data": data, "total": total}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass


@app.post("/admin/audit-logs/export")
def admin_audit_logs_export(filters: dict = Body(default={}), user=Depends(require_permissions("admin.audit.view"))):
    return {"message": "export not implemented", "filters": filters}


@app.get("/admin/analytics/traffic")
def admin_analytics_traffic(period: Optional[str] = Query("7d"), user=Depends(require_permissions("admin.analytics.view"))):
    labels = []
    data = []
    for i in range(7):
        day = (datetime.utcnow() - timedelta(days=6 - i)).strftime("%Y-%m-%d")
        labels.append(day)
        data.append(0)

    return {"data": {"total_views": 0, "unique_visitors": 0, "labels": labels, "data": data}}


@app.get("/admin/analytics/users")
def admin_analytics_users(period: Optional[str] = Query("30d"), user=Depends(require_permissions("admin.analytics.view"))):
    conn = None
    cur = None
    try:
        conn, cur = get_db_cursor()
        cur.execute("SELECT COUNT(*) FROM users WHERE is_delete = false")
        total = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM users WHERE status = 'active' AND is_banned = false AND is_delete = false")
        active = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM users WHERE created_at >= NOW() - INTERVAL '7 days' AND is_delete = false")
        new_week = cur.fetchone()[0]
    except Exception:
        total = 0
        active = 0
        new_week = 0
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass

    growth_labels = []
    growth_data = []
    for i in range(7):
        day = (datetime.utcnow() - timedelta(days=6 - i)).strftime("%Y-%m-%d")
        growth_labels.append(day)
        growth_data.append(0)

    return {
        "data": {
            "total": total,
            "active": active,
            "new_week": new_week,
            "churn_rate": 0.0,
            "growth_labels": growth_labels,
            "growth_data": growth_data
        }
    }


@app.get("/admin/analytics/content")
def admin_analytics_content(period: Optional[str] = Query("30d"), user=Depends(require_permissions("admin.analytics.view"))):
    conn = None
    cur = None
    top_posts = []
    most_commented = []
    categories = {"labels": [], "data": []}
    try:
        conn, cur = get_db_cursor()
        cur.execute("""
            SELECT p.id, p.title, COUNT(c.id) AS comments
            FROM posts p
            LEFT JOIN comments c ON c.post_id = p.id AND c.is_deleted = false
            GROUP BY p.id
            ORDER BY comments DESC
            LIMIT 5
        """)
        for r in cur.fetchall():
            most_commented.append({"id": r[0], "title": r[1], "comments": r[2]})

        cur.execute("SELECT id, title FROM posts ORDER BY id DESC LIMIT 5")
        for r in cur.fetchall():
            top_posts.append({"id": r[0], "title": r[1], "views": 0})

        cur.execute("SELECT category_id, COUNT(*) FROM posts GROUP BY category_id")
        rows = cur.fetchall()
        category_ids = {1: "news", 2: "projects", 3: "articles", 4: "experiments"}
        for r in rows:
            categories["labels"].append(category_ids.get(r[0], "unknown"))
            categories["data"].append(r[1])
    except Exception:
        pass
    finally:
        if cur:
            try:
                cur.close()
            except Exception:
                pass
        if conn:
            try:
                conn.close()
            except Exception:
                pass

    return {"data": {"top_posts": top_posts, "most_commented": most_commented, "categories": categories}}


@app.get("/admin/settings")
def admin_settings_get(user=Depends(require_permissions("admin.settings.view"))):
    try:
        with open('config.json', 'r', encoding='utf-8') as f:
            config = json.load(f)
    except Exception:
        config = {}

    db_settings = get_site_settings_from_db() or {}

    admin_settings = config.get("admin_settings", {})
    site_settings = admin_settings.get("site", {})
    api_settings = admin_settings.get("api", {})

    if "name" not in site_settings:
        site_settings["name"] = db_settings.get("site_name") or config.get("site_name")
    if "tagline" not in site_settings:
        site_settings["tagline"] = db_settings.get("site_tagline") or config.get("site_tagline")
    if "description" not in site_settings:
        site_settings["description"] = db_settings.get("site_description") or config.get("site_description")
    if "logo" not in site_settings:
        site_settings["logo"] = db_settings.get("site_logo") or config.get("site_logo")
    if "favicon" not in site_settings:
        site_settings["favicon"] = db_settings.get("site_favicon") or config.get("site_favicon")
    if "theme" not in site_settings:
        site_settings["theme"] = db_settings.get("theme") or config.get("theme")
    if "primaryColor" not in site_settings:
        site_settings["primaryColor"] = db_settings.get("primary_color") or config.get("primary_color")
    if "apiUrl" not in site_settings:
        site_settings["apiUrl"] = db_settings.get("api_link") or config.get("api_link")
    if "siteUrl" not in site_settings:
        site_settings["siteUrl"] = db_settings.get("site_url") or config.get("site_url")
    if "contactEmail" not in site_settings:
        site_settings["contactEmail"] = db_settings.get("contact_email") or config.get("contact_email")
    if "apiUrl" not in api_settings:
        api_settings["apiUrl"] = db_settings.get("api_link") or config.get("api_link")

    return {
        "data": {
            "site": site_settings,
            "email": admin_settings.get("email", {}),
            "moderation": admin_settings.get("moderation", {}),
            "security": admin_settings.get("security", {}),
            "notifications": admin_settings.get("notifications", {}),
            "api": api_settings,
            "backup": admin_settings.get("backup", {}),
            "advanced": admin_settings.get("advanced", {}),
            "appearance": admin_settings.get("appearance", {}),
            "seo": admin_settings.get("seo", {}),
            "storage": admin_settings.get("storage", {}),
            "localization": admin_settings.get("localization", {})
        }
    }


@app.put("/admin/settings/{section}")
async def admin_settings_update(section: str, request: Request, user=Depends(require_permissions("admin.settings.edit"))):
    payload = await request.json()
    try:
        with open('config.json', 'r', encoding='utf-8') as f:
            config = json.load(f)
    except Exception:
        config = {}

    admin_settings = config.get("admin_settings", {})
    admin_settings[section] = payload
    config["admin_settings"] = admin_settings

    if section == "site":
        db_values = {
            "site_name": payload.get("name"),
            "site_tagline": payload.get("tagline"),
            "site_description": payload.get("description"),
            "site_logo": payload.get("logo"),
            "site_favicon": payload.get("favicon"),
            "theme": payload.get("theme"),
            "primary_color": payload.get("primaryColor"),
            "api_link": payload.get("apiUrl"),
            "site_url": payload.get("siteUrl"),
            "contact_email": payload.get("contactEmail")
        }
        if not upsert_site_settings(db_values):
            raise HTTPException(status_code=500, detail="Failed to update site settings")

    if section == "api" and payload.get("apiUrl"):
        if not upsert_site_settings({"api_link": payload.get("apiUrl"), "api_url": payload.get("apiUrl")}):
            raise HTTPException(status_code=500, detail="Failed to update API settings")

    try:
        with open('config.json', 'w', encoding='utf-8') as f:
            json.dump(config, f, ensure_ascii=False, indent=2)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to save settings: {str(exc)}")

    audit_log("admin_settings_update", section, "INFO", request=request, user=user, details=payload)
    return {"success": True, "section": section}


@app.post("/admin/settings/email/test")
def admin_settings_email_test(request: Request, user=Depends(require_permissions("admin.settings.edit"))):
    audit_log("admin_settings_email_test", "email", "INFO", request=request, user=user)
    return {"success": True}


@app.post("/admin/settings/api/regenerate-key")
def admin_settings_api_regenerate(request: Request, user=Depends(require_permissions("admin.settings.edit"))):
    new_key = secrets.token_urlsafe(24)
    audit_log("admin_settings_api_key", "regenerate", "INFO", request=request, user=user)
    return {"apiKey": new_key}


@app.post("/admin/backup/create")
def admin_backup_create(request: Request, user=Depends(require_permissions("admin.settings.edit"))):
    audit_log("admin_backup", "create", "INFO", request=request, user=user)
    return {"success": True}


@app.post("/admin/cache/clear")
def admin_cache_clear(request: Request, user=Depends(require_permissions("admin.settings.edit"))):
    audit_log("admin_cache", "clear", "INFO", request=request, user=user)
    return {"success": True}

#######################################################################
#                                DEBUG                                #
#######################################################################

@app.get("/debug/db-data")
def debug(user=Depends(require_permissions("admin.settings.edit"))):
    global cursor
    try:
        # translated SQL translated
        cursor.execute("SELECT current_database(), current_user;")
        result = cursor.fetchone()  # translated translated translated (translated)
        return {"debug_data": result}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"error executing query: {str(e)}")

# translated translated translated translated translated
@app.get("/debug/create-test-user/")
async def create_test_user(request: Request, user=Depends(require_permissions("admin.settings.edit"))):
    global connection, cursor

    # translated translated translated
    username = fake.user_name()
    email = fake.email()
    raw_password = fake.password()
    password_hash = bcrypt.hash(raw_password)  # translated translated

    first_name = fake.first_name()
    last_name = fake.last_name()
    role_id = 1
    status = "active"
    created_at = fake.date_this_year()
    updated_at = created_at

    client_ip = request.client.host
    user_agent = request.headers.get("user-agent")
    method = request.method
    path = request.url.path

    try:
        cursor.execute("""
            INSERT INTO users (username, email, password_hash, first_name, last_name, role_id, status, created_at, updated_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (username, email, password_hash, first_name, last_name, role_id, status, created_at, updated_at))

        audit_log(
            "api_request",
            "create-test-user",
            "INFO",
            request=request,
            user=user,
            details={"created_user": username}
        )
        connection.commit()

        return {
            "message": "Test user created successfully",
            "username": username,
            "raw_password": raw_password  # translated translated translated, translated translated translated translated
        }

    except Exception as e:
        return {"error": f"An error occurred: {str(e)}"}

#######################################################################
#                                 DOCS                                #
#######################################################################

@app.get("/docs", include_in_schema=False)
def custom_docs(user=Depends(require_permissions("admin.access"))):
    return get_swagger_ui_html(openapi_url="/openapi.json", title="Project Docs - Swagger UI")


@app.get("/openapi.json", include_in_schema=False)
def get_open_api_endpoint(user=Depends(require_permissions("admin.access"))):
    return JSONResponse(get_openapi(title="API", version="1.0.0", routes=app.routes))

#######################################################################
#                               SETTINGS                              #
#######################################################################

@app.get("/ping")
def get_api():
    return {"message": "pong"}

@app.post("/admin/settings/set-api")
def set_api(payload: SetApiRequest, request: Request, user=Depends(require_permissions("admin.settings.edit"))):
    url_pattern = re.compile(
        r'^(https?:\/\/)'
        r'([a-zA-Z0-9-]+\.)*'
        r'([a-zA-Z0-9-]+\.[a-zA-Z]{2,})'
        r'(\/[^\s\/][^\s]*)?$'
    )

    if not url_pattern.match(payload.api_link):
        return {"error": "Link not found"}

    existing = get_site_settings_from_db() or {}
    if payload.api_link == existing.get("api_link"):
        return {"error": "Same link"}

    if not upsert_site_settings({"api_link": payload.api_link, "api_url": payload.api_link}):
        raise HTTPException(status_code=500, detail="Failed to update API link")

    audit_log(
        "admin_set_api",
        payload.api_link,
        "INFO",
        request=request,
        user=user
    )

    return {"success": True}


