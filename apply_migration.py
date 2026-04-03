import psycopg2
import os
from dotenv import load_dotenv

# translated translated translated .env translated
load_dotenv()

# Database connection settings from environment
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = os.getenv("DB_NAME")
DB_USER = os.getenv("DB_USER")
DB_PASSWORD = os.getenv("DB_PASSWORD")

if not all([DB_NAME, DB_USER, DB_PASSWORD]):
    print("❌ translated: translated translated DB_NAME, DB_USER translated DB_PASSWORD translated .env translated")
    print("translated .env translated translated translated translated:")
    print("DB_HOST=localhost")
    print("DB_PORT=5432")
    print("DB_NAME=your_database")
    print("DB_USER=your_user")
    print("DB_PASSWORD=your_password")
    exit(1)

try:
    # translated translated translated translated
    print(f"translated translated {DB_NAME}@{DB_HOST}:{DB_PORT}...")
    conn = psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        database=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD
    )
    cur = conn.cursor()
    
    print("translated translated translated translated...")
    
    # translated translated translated translated content_raw
    cur.execute("""
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name='posts' AND column_name='content_raw';
    """)
    
    if cur.fetchone():
        print("✓ translated content_raw translated translated")
    else:
        print("translated translated content_raw...")
        cur.execute("ALTER TABLE posts ADD COLUMN content_raw TEXT;")
        print("✓ translated content_raw translated")
    
    # translated translated content_raw
    cur.execute("ALTER TABLE posts ADD COLUMN content_raw TEXT;")
    print("✓ translated content_raw translated")
    
    # translated translated content translated content_raw translated translated translated
    # translated translated translated NULL, translated translated translated translated HTML
    # translated translated translated translated translated markdown translated
    print("✓ translated translated translated translated content_raw (translated HTML translated translated)")
    
    conn.commit()
    print("\n✅ translated translated translated!")
    
except Exception as e:
    print(f"\n❌ translated: {e}")
    if conn:
        conn.rollback()
finally:
    if cur:
        cur.close()
    if conn:
        conn.close()
    print("translated translated")

