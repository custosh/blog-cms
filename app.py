from flask import Flask, render_template, request, redirect, url_for, make_response, jsonify, abort, Response, send_from_directory
from functools import wraps
import requests
from jose import JWTError, jwt
import random
import json
from dotenv import load_dotenv
import os
import psycopg2
import logging
import re
import time
from threading import Lock
from urllib.parse import quote

load_dotenv()
logging.basicConfig(level=logging.DEBUG)

def _require_env(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value

app = Flask(__name__)

SECRET_KEY = _require_env("SECRET_KEY")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
app.secret_key = SECRET_KEY

# Database configuration
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = _require_env("DB_NAME")
DB_USER = _require_env("DB_USER")
DB_PASSWORD = _require_env("DB_PASSWORD")

# Config cache with TTL (60 seconds)
_config_cache = None
_config_cache_time = 0
_config_cache_ttl = 60  # seconds
_config_lock = Lock()

def get_db_connection():
    return psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD
    )

def load_config_from_db():
    """Load site_settings from database. Returns dict or None."""
    conn = None
    cur = None
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("""
            SELECT api_link, site_name, site_tagline, site_description, site_logo,
                   site_favicon, theme, primary_color, api_url, site_url, contact_email
            FROM site_settings
            ORDER BY id DESC
            LIMIT 1
        """)
        row = cur.fetchone()
        if row:
            return {
                "api_link": row[0],
                "site_name": row[1],
                "site_tagline": row[2],
                "site_description": row[3],
                "site_logo": row[4],
                "site_favicon": row[5],
                "theme": row[6],
                "primary_color": row[7],
                "api_url": row[8],
                "site_url": row[9],
                "contact_email": row[10]
            }
        return None
    except Exception as exc:
        logging.warning(f"Failed to load site_settings from DB: {exc}")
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

def load_config():
    """Get site config with caching. Checks DB first, falls back to config.json, then env vars."""
    global _config_cache, _config_cache_time
    
    current_time = time.time()
    
    # Return cached config if still valid
    with _config_lock:
        if _config_cache and (current_time - _config_cache_time) < _config_cache_ttl:
            return _config_cache
    
    # Load from DB, fallback to config.json, then environment variable
    config = load_config_from_db()
    
    if not config:
        try:
            with open('config.json', 'r', encoding='utf-8') as f:
                config = json.load(f)
        except Exception:
            config = {}
    
    # Ensure URLs are always set with proper fallbacks
    if "api_link" not in config or not config["api_link"]:
        config["api_link"] = os.getenv("API_LINK", "http://localhost:8000")
    
    if "api_url" not in config or not config["api_url"]:
        config["api_url"] = config.get("api_link", "http://localhost:8000")
    
    if "site_url" not in config or not config["site_url"]:
        config["site_url"] = os.getenv("SITE_URL", "https://example.com")
    
    # Cache the result
    with _config_lock:
        _config_cache = config
        _config_cache_time = current_time
    
    return config

def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.cookies.get('access_token')  # translated cookie

        if not token:
            return redirect(url_for('admin_login'))

        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        except jwt.ExpiredSignatureError:
            return redirect(url_for('admin_login'))
        except JWTError:
            return redirect(url_for('admin_login'))

        return f(*args, **kwargs)
    return decorated

def get_current_user():
    token = request.cookies.get("access_token")
    if not token:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        return payload  # translated {"user_id": 1, "role_id": 2}
    except jwt.PyJWTError:
        return None

def role_required(min_role):
    def decorator(view_func):
        def wrapper(*args, **kwargs):
            user = get_current_user()
            if not user or user["role_id"] < min_role:
                return render_template("403.html")
            return view_func(*args, **kwargs)
        wrapper.__name__ = view_func.__name__
        return wrapper
    return decorator

@app.errorhandler(401)
def unauthorized(e):
    config = load_config()
    api = config['api_link']
    return render_template("401.html", api=api), 401

# @app.errorhandler(403)
# def forbidden(e):
#     return render_template("403.html"), 403

@app.errorhandler(404)
def page_not_found(e):
    config = load_config()
    api = config['api_link']
    result = random.choices(
        [1, 2],
        weights=[999, 1],  # translated [1, 3] — translated translated, translated translated translated
        k=1
    )[0]

    if result == 1:
        return render_template("404-egg.html", api=api), 404
    elif result == 2:
        return render_template("404-egg.html", api=api), 404

@app.errorhandler(500)
def server_error(e):
    config = load_config()
    api = config['api_link']
    return render_template("500.html", api=api), 500

@app.route("/", methods=["GET"])
def index():
    config = load_config()
    print(config)
    api = config['api_link']
    return render_template("main/main_page.html", api=api)

@app.route("/auth", methods=["GET", "POST"])
def auth():
    config = load_config()
    api = config['api_link']
    return render_template("main/auth/index.html", api=api)

@app.route("/admin/login", methods=["GET", "POST"])
def admin_login():
    config = load_config()
    api = config['api_link']
    if request.method == "POST":
        username = request.form["username"]
        password = request.form["password"]

        # translated FastAPI /auth/login
        api_url = config.get('api_url') or config.get('api_link', 'http://localhost:8000')
        resp = requests.post(
            f"{api_url}/auth/login",
            json={"username": username, "password": password}
        )
        if resp.status_code != 200:
            error = resp.json().get("detail", "Login failed")
            return render_template("admin_login.html", error=error)

        token = resp.json()["access_token"]
        # translated translated translated HTTP-only cookie
        response = make_response(redirect(url_for("admin")))
        response.set_cookie(
            "access_token",
            token,
            httponly=True,
            samesite="Lax"       # translated "Strict"
        )
        return response

    return render_template("admin_login.html", api=api)

@app.route("/admin", methods=["GET"])
def admin():
    config = load_config()
    api = config['api_link']
    return render_template("admin.html", api=api)

@app.route("/about-me", methods=["GET"])
def about_me():
    config = load_config()
    api = config['api_link']
    return render_template("main/about_me.html", api=api)

@app.route("/contacts", methods=["GET"])
def contacts():
    config = load_config()
    api = config['api_link']
    return render_template("main/contacts.html", api=api)

@app.route("/projects", methods=["GET"])
def projects():
    config = load_config()
    api = config['api_link']
    return render_template("main/projects.html", api=api)

@app.route("/articles", methods=["GET"])
def articles():
    config = load_config()
    api = config['api_link']
    return render_template("main/articles.html", api=api)

@app.route("/news", methods=["GET"])
def news():
    config = load_config()
    api = config['api_link']
    return render_template("main/news.html", api=api)

@app.route("/admin/post-editor", methods=["GET"])
def editor():
    config = load_config()
    api = config['api_link']
    return render_template("editor/index.html", api=api)

@app.route("/admin/post-preview", methods=["GET"])
def preview():
    config = load_config()
    api = config['api_link']
    return render_template("editor/preview.html", api=api)

@app.route("/terms")
def terms():
    config = load_config()
    api = config['api_link']
    return render_template("404.html", api=api)

@app.route("/privacy")
def privacy():
    config = load_config()
    api = config['api_link']
    return render_template("404.html", api=api)

@app.route("/posts/<int:id>", methods=["GET"])
def project_1(id):
    config = load_config()
    api = config['api_link']
    base_url = config.get('site_url', 'https://example.com').rstrip('/')
    
    # Fetch post data for meta tags
    post_data = {
        'title': 'Post',
        'description': 'Read this interesting post',
        'image': None,
        'url': f'{base_url}/posts/{id}',
        'author': 'placeholder.dev'
    }
    
    try:
        connection = get_db_connection()
        cursor = connection.cursor()
        
        cursor.execute("""
            SELECT id, title, description, content, created_at, author_name, image_url
            FROM posts 
            WHERE id=%s AND status='published' AND is_delete=false
        """, (id,))
        
        result = cursor.fetchone()
        cursor.close()
        connection.close()
        
        if result:
            post_id, title, db_description, content, created_at, author_name, image_url = result
            
            # Use DB description if available, otherwise extract first 160 chars from content
            if db_description and db_description.strip():
                description = db_description[:160]
            elif content:
                # Strip HTML tags and get first 160 chars
                clean_content = re.sub('<[^<]+?>', '', str(content))
                description = clean_content[:160].strip()
            else:
                description = 'Read this interesting post on placeholder.dev'
            
            post_data = {
                'title': title or 'Post',
                'description': description,
                'image': image_url,
                'url': f'{base_url}/posts/{id}',
                'author': author_name or 'placeholder.dev',
                'published_date': created_at.isoformat() if created_at else None
            }
    except Exception as e:
        logging.error(f'Error fetching post {id}: {str(e)}')
    
    return render_template("main/blog_pages/id1_projects.html", 
                         api=api, 
                         post=post_data)

@app.route("/data-security")
def datasec():
    config = load_config()
    api = config['api_link']
    return render_template("404.html", api=api)

# ============================================================================
#                            SEO / SITEMAP ROUTES                           
# ============================================================================

def escape_xml(text):
    """Properly escape XML special characters"""
    if not text:
        return ''
    text = str(text)
    text = text.replace('&', '&amp;')
    text = text.replace('<', '&lt;')
    text = text.replace('>', '&gt;')
    text = text.replace('"', '&quot;')
    text = text.replace("'", '&apos;')
    return text

@app.route("/sitemap.xml", methods=["GET"])
def sitemap():
    """Generate sitemap.xml for search engine indexing"""
    try:
        connection = get_db_connection()
        cursor = connection.cursor()
        
        # Fetch all published posts with their metadata
        cursor.execute("""
            SELECT id, title, created_at, updated_at 
            FROM posts 
            WHERE status='published'
            ORDER BY created_at DESC
        """)
        posts = cursor.fetchall()
        cursor.close()
        connection.close()
        
        # Get site URL from config (not API URL)
        config = load_config()
        base_url = config.get('site_url', 'https://example.com').rstrip('/')
        
        # Ensure base_url is valid
        if not base_url.startswith('http'):
            base_url = 'https://example.com'
        
        # Build XML sitemap with proper validation
        xml_parts = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        ]
        
        # Add homepage
        xml_parts.append('<url>')
        xml_parts.append(f'<loc>{escape_xml(base_url)}/</loc>')
        xml_parts.append('<changefreq>daily</changefreq>')
        xml_parts.append('<priority>1.0</priority>')
        xml_parts.append('</url>')
        
        # Add main pages
        for page in ['news', 'projects', 'articles', 'contacts']:
            xml_parts.append('<url>')
            xml_parts.append(f'<loc>{escape_xml(base_url)}/{page}</loc>')
            xml_parts.append('<changefreq>weekly</changefreq>')
            xml_parts.append('<priority>0.9</priority>')
            xml_parts.append('</url>')
        
        # Add all posts
        for post_id, title, created_at, updated_at in posts:
            if not post_id:  # Skip if post_id is None
                continue
            
            xml_parts.append('<url>')
            xml_parts.append(f'<loc>{escape_xml(base_url)}/posts/{post_id}</loc>')
            
            # Use updated_at if available, otherwise created_at
            last_mod = (updated_at or created_at).strftime('%Y-%m-%d') if (updated_at or created_at) else ''
            if last_mod:
                xml_parts.append(f'<lastmod>{last_mod}</lastmod>')
            
            xml_parts.append('<changefreq>monthly</changefreq>')
            xml_parts.append('<priority>0.8</priority>')
            xml_parts.append('</url>')
        
        xml_parts.append('</urlset>')
        
        xml_content = '\n'.join(xml_parts)
        
        # Log for debugging
        logging.info(f"Sitemap generated: {len(posts)} posts, size: {len(xml_content)} bytes")
        
        return Response(xml_content, mimetype='application/xml; charset=utf-8')
        
    except Exception as e:
        logging.error(f"Sitemap generation error: {str(e)}")
        empty_sitemap = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'
        return Response(empty_sitemap, mimetype='application/xml; charset=utf-8')


@app.route("/robots.txt", methods=["GET"])
def robots_txt():
    """Provide robots.txt for search engine crawlers"""
    try:
        config = load_config()
        base_url = config.get('site_url', 'https://example.com').rstrip('/')
        
        robots_content = f"""User-agent: *
Allow: /
Allow: /posts/
Allow: /news
Allow: /projects
Allow: /articles
Allow: /contacts

Disallow: /admin/
Disallow: /api/admin/
Disallow: /login
Disallow: /auth/

# Sitemap location
Sitemap: {base_url}/sitemap.xml

# Crawl delay for polite crawling
Crawl-delay: 1
"""
        return Response(robots_content, mimetype='text/plain; charset=utf-8')
        
    except Exception as e:
        logging.error(f"Robots.txt generation error: {str(e)}")
        robots_content = """User-agent: *
Allow: /

Disallow: /admin/
Disallow: /api/admin/
Disallow: /login
"""
        return Response(robots_content, mimetype='text/plain; charset=utf-8')

@app.route("/favicon.ico")
def favicon():
    """Serve favicon"""
    try:
        return send_from_directory(os.path.join(app.root_path, 'static'), 'favicon.ico', mimetype='image/x-icon')
    except Exception:
        # Return empty response if favicon doesn't exist
        return '', 204

# @app.route("/admin/setup", methods=["GET"])
# def admin_setup():
#     return "/admin/setup"

if __name__ == "__main__":
    app.run(port=8001, debug=True)

