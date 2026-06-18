An interactive web application that tracks release notes and changelogs for the Anthropic Claude developer platform and model releases. It aggregates live RSS feeds, organizes updates by categories, and features an integrated Twitter/X compiler with dynamic formatting to quickly share key updates.

Tech Stack & Architecture Rationale

1. Backend: Python Flask

Why Flask? Flask is a micro-framework that is lightweight, fast, and has extremely low overhead.
*   RSS Parsing & CORS Handling:Browsers block requests to external XML feeds (like `rss.app` or Google Cloud/Anthropic XML feeds) due to CORS (Cross-Origin Resource Sharing) restrictions.
*   Flask acts as an intermediary backend gateway, fetching and parsing the RSS feeds server-side and exposing them through a clean, internal API endpoint (`/api/releases`).
*   Robust Fallback: If the external RSS feed is down or rate-limited, the Flask backend seamlessly falls back to pre-cached offline datasets, ensuring zero downtime for the user.

2. Frontend: Semantic HTML5
 Why HTML5? Standard semantic tags (`<header>`, `<main>`, `<section>`, `<article>`) are used to construct the vertical single-column layout. This provides clean accessibility and SEO.

3. Styling: Vanilla CSS3 (Custom Design System)
Why Vanilla CSS?Standard vanilla CSS was selected over bulky utility libraries (like Tailwind) to keep the frontend bundle size near zero.

4. Client Interactivity: Vanilla JS (ES6+)
Why Vanilla JS? Simplifies application state management without importing a heavy JavaScript runtime library (like React or Vue).
* Dynamic Tabs: Swaps between the "Platform Updates" and "Model Releases" API states instantly.

5.Production Web Server: Gunicorn
Why Gunicorn? Flask’s built-in server is designed for local development only. Gunicorn is a production-ready WSGI HTTP server that handles concurrent worker processes, enhancing security and reliability under load.

6. Cloud Deployment: Vercel Serverless (using `@vercel/python`)
Why Vercel?Deployment is fully automated. Vercel compiles the Flask backend as serverless functions, removing server administration, scaling automatically,


---

## Project Structure

```
bigquery-viewer/
│
├── app.py              # Main Flask application logic (feed fetching & API routes)
├── wsgi.py             # Production entry point for Gunicorn
├── requirements.txt    # Python dependencies (Flask, Gunicorn)
├── vercel.json         # Deployment configuration for Vercel Serverless
├── Procfile            # Deployment configuration for Render/Heroku
├── Dockerfile          # Multi-stage Docker image script
├── .gitignore          # Excludes temporary files from Git
├── README.md           # Documentation (this file)
│
├── static/             # Client-side static assets
│   ├── css/
│   │   └── style.css   # Cyberpunk design system & custom scrollbars
│   └── js/
│       └── main.js     # Tab switching, search filtering, and Twitter dialogs
│
└── templates/          # Jinja2 HTML templates
    └── index.html      # Single-page vertical application structure
```

---

#####How to Run Locally

1. navigate to the directory:
    ```bash
    cd D:\Kaggle_Project\agy-cli-projects\bigquery-viewer
    ```
2.  Create a virtual environment (optional but recommended):
    ```bash
    python -m venv venv
    source venv/bin/activate  # On Windows: venv\Scripts\activate
    ```
3.  Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
4.  Run the dev server:
    ```bash
    python app.py
    ```
5.  Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your web browser.
