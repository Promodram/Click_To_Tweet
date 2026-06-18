import os
import re
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Fallback mock data for Platform Updates
CLAUDE_PLATFORM_MOCK_DATA = [
    {
        "id": "claude_platform_opus_4_7",
        "title": "Introducing Claude Opus 4.7",
        "date": "April 16, 2026",
        "updated": "Thu, 16 Apr 2026 12:00:00 GMT",
        "link": "https://www.anthropic.com/news/claude-opus-4-7",
        "type": "Feature",
        "body_html": "<div><img src=\"https://cdn.sanity.io/images/4zrzovbb/website/96ea2509a90e527642c822303e56296a07bcfce4-1920x1080.png\" style=\"width: 100%; max-width: 100%; height: auto; border-radius: 8px; margin-bottom: 1rem;\" /><div>Our latest model, Claude Opus 4.7, is now generally available. Opus 4.7 is a notable improvement on Opus 4.6 in advanced software engineering, with particular gains on the most difficult tasks.</div></div>",
        "body_text": "Our latest model, Claude Opus 4.7, is now generally available. Opus 4.7 is a notable improvement on Opus 4.6 in advanced software engineering, with particular gains on the most difficult tasks."
    },
    {
        "id": "claude_platform_sonnet_4_6",
        "title": "Introducing Sonnet 4.6",
        "date": "February 17, 2026",
        "updated": "Tue, 17 Feb 2026 12:00:00 GMT",
        "link": "https://www.anthropic.com/news/claude-sonnet-4-6",
        "type": "Feature",
        "body_html": "<div><img src=\"https://www.anthropic.com/api/opengraph-illustration?name=Node-Head-Constellation&backgroundColor=clay\" style=\"width: 100%; max-width: 100%; height: auto; border-radius: 8px; margin-bottom: 1rem;\" /><div>Claude Sonnet 4.6 is a full upgrade of the model’s skills across coding, computer use, long-reasoning, agent planning, knowledge work, and design.</div></div>",
        "body_text": "Claude Sonnet 4.6 is a full upgrade of the model’s skills across coding, computer use, long-reasoning, agent planning, knowledge work, and design."
    }
]

# Fallback mock data for Model Updates
CLAUDE_MODELS_MOCK_DATA = [
    {
        "id": "claude_model_fable_mythos_5",
        "title": "Introducing Claude Fable 5 and Claude Mythos 5",
        "date": "June 09, 2026",
        "updated": "Tue, 09 Jun 2026 12:00:00 GMT",
        "link": "https://platform.claude.com/docs/en/about-claude/models/introducing-claude-fable-5-and-claude-mythos-5",
        "type": "Feature",
        "body_html": "<div><img src=\"https://platform.claude.com/docs/og?locale=en&path=about-claude/models/introducing-claude-fable-5-and-claude-mythos-5\" style=\"width: 100%; max-width: 100%; height: auto; border-radius: 8px; margin-bottom: 1rem;\" /><div>Claude Fable 5 and Claude Mythos 5 capabilities, API changes, and availability.</div></div>",
        "body_text": "Claude Fable 5 and Claude Mythos 5 capabilities, API changes, and availability."
    },
    {
        "id": "claude_model_deprecations",
        "title": "Model deprecations",
        "date": "April 19, 2026",
        "updated": "Sun, 19 Apr 2026 14:56:51 GMT",
        "link": "https://platform.claude.com/docs/en/about-claude/model-deprecations",
        "type": "Deprecation",
        "body_html": "<div><img src=\"https://platform.claude.com/docs/og?locale=en&path=about-claude/model-deprecations\" style=\"width: 100%; max-width: 100%; height: auto; border-radius: 8px; margin-bottom: 1rem;\" /><div>Claude API Documentation</div></div>",
        "body_text": "Claude API Documentation"
    }
]

def clean_and_parse_description(html_content):
    """
    Cleans description and generates HTML and plain-text versions.
    """
    if not html_content:
        default_html = "<p>Updates and release notes from the Claude Developer Platform. Click below to view the full details.</p>"
        default_text = "Updates and release notes from the Claude Developer Platform."
        return default_html, default_text
        
    # Standardize image styles inside HTML description to scale down nicely
    html_content = re.sub(
        r'<img([^>]+)style="[^"]+"', 
        r'<img\1style="width: 100%; max-width: 100%; height: auto; border-radius: 8px; margin-bottom: 1rem;"', 
        html_content
    )
    
    # Generate plain text version for Tweeting (strip HTML tags)
    plain_text = re.sub(r'<[^>]+>', '', html_content)
    plain_text = re.sub(r'\s+', ' ', plain_text).strip()
    
    return html_content, plain_text

def categorize_item(title, body_text):
    """
    Categorizes the release update based on title strings.
    """
    title_lower = title.lower()
    if any(keyword in title_lower for keyword in ["introducing", "announce", "launch", "presents", "workspaces", "overview"]):
        return "Feature"
    elif any(keyword in title_lower for keyword in ["deprecated", "deprecation", "removed", "retire"]):
        return "Deprecation"
    elif any(keyword in title_lower for keyword in ["fix", "issue", "bug", "error", "restored", "resolve"]):
        return "Issue"
    else:
        return "Announcement"

def fetch_rss_feed(url):
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ReleasePulse/1.0'}
    )
    with urllib.request.urlopen(req, timeout=10) as response:
        xml_data = response.read()
        
    root = ET.fromstring(xml_data)
    channel = root.find('channel')
    if channel is None:
        raise ValueError("Invalid RSS structure: missing <channel>")
        
    entries = []
    for item in channel.findall('item'):
        title_el = item.find('title')
        link_el = item.find('link')
        pubdate_el = item.find('pubDate')
        desc_el = item.find('description')
        guid_el = item.find('guid')
        
        title_val = title_el.text.strip() if title_el is not None and title_el.text else "Claude Update"
        link_val = link_el.text.strip() if link_el is not None and link_el.text else "https://platform.claude.com"
        pubdate_val = pubdate_el.text.strip() if pubdate_el is not None and pubdate_el.text else ""
        html_content = desc_el.text if desc_el is not None and desc_el.text else ""
        guid_val = guid_el.text.strip() if guid_el is not None and guid_el.text else title_val
        
        # Clean title (e.g. trailing/leading spaces or brackets)
        title_val = re.sub(r'\s+', ' ', title_val).strip()
        
        # Format date from pubDate
        date_str = pubdate_val
        if pubdate_val:
            try:
                parts = pubdate_val.split(' ')
                if len(parts) >= 4:
                    day = parts[1]
                    month_str = parts[2]
                    year = parts[3]
                    
                    months = {
                        'Jan': 'January', 'Feb': 'February', 'Mar': 'March', 'Apr': 'April',
                        'May': 'May', 'Jun': 'June', 'Jul': 'July', 'Aug': 'August',
                        'Sep': 'September', 'Oct': 'October', 'Nov': 'November', 'Dec': 'December'
                    }
                    month = months.get(month_str, month_str)
                    date_str = f"{month} {day}, {year}"
            except Exception as e:
                print(f"Error parsing date string: {e}")
        else:
            # Fallback date if pubDate element is empty or missing
            date_str = "Release Update"
                
        body_html, body_text = clean_and_parse_description(html_content)
        item_type = categorize_item(title_val, body_text)
        
        entries.append({
            'id': guid_val,
            'title': title_val,
            'date': date_str,
            'updated': pubdate_val,
            'link': link_val,
            'type': item_type,
            'body_html': body_html,
            'body_text': body_text
        })
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def releases():
    source = request.args.get('source', 'platform')
    is_fallback = False
    data = []
    
    if source == 'models':
        url = "https://rss.app/feeds/EX33Jod2PaDdF22O.xml"
        try:
            data = fetch_rss_feed(url)
        except Exception as e:
            print(f"Error fetching live Claude Models updates: {e}")
            data = CLAUDE_MODELS_MOCK_DATA
            is_fallback = True
    else:
        url = "https://rss.app/feeds/xcRqA4z5AWJ4gQtv.xml"
        try:
            data = fetch_rss_feed(url)
        except Exception as e:
            print(f"Error fetching live Claude Platform updates: {e}")
            data = CLAUDE_PLATFORM_MOCK_DATA
            is_fallback = True
            
    return jsonify({
        "status": "success",
        "source": source,
        "is_fallback": is_fallback,
        "count": len(data),
        "data": data
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
