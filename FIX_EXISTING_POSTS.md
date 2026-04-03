# Fix Existing Posts (Legacy Markdown Migration)

## Problem

After introducing the `content_raw` column, some older posts still contain HTML in `content_raw` instead of Markdown.

## Why it happened

1. Earlier migration steps copied HTML content into `content_raw`.
2. Some posts were edited before the editor/storage fix was applied.

## Recommended fix

Run a cleanup script for legacy records:

```bash
python fix_existing_posts.py
```

Expected behavior:
- Clears `content_raw` for affected old posts only
- Leaves newer posts unchanged
- Prints a list of updated post IDs

## After cleanup

### New posts
The editor should keep Markdown in `content_raw` and render HTML for preview/display.

### Legacy posts
Open and resave old posts in the editor to store clean Markdown.

## Optional bulk conversion

If needed, convert old HTML to Markdown in bulk:

```bash
pip install markdownify
python convert_html_to_markdown.py
```

## Verification SQL

```sql
-- Posts where content_raw looks like markdown
SELECT id, title, LEFT(content_raw, 80) AS raw_preview
FROM posts
WHERE content_raw IS NOT NULL AND content_raw NOT LIKE '<p>%';

-- Posts with missing content_raw (likely legacy)
SELECT id, title
FROM posts
WHERE content_raw IS NULL;
```
