"""Modèles de présentation (source unique : l'API les expose au frontend)."""

TEMPLATES = [
    {"id": "corporate", "name": "Corporate Edge", "cat": "Business", "bg": "#FFFFFF", "solid": "FFFFFF",
     "fg": "#2B1F2E", "mu": "#7A7470", "ac": "#7BBDE9", "ac2": "#DCE862", "font": "jakarta", "deco": "corner",
     "desc": "Crisp, data-friendly layout for business reviews, reports and client updates."},
    {"id": "aurora", "name": "Aurora AI", "cat": "Creative",
     "bg": "radial-gradient(120% 120% at 100% 0%,#5A2E3F 0%,#2B1F2E 45%,#15121C 100%)", "solid": "2B1F2E",
     "fg": "#FCFCFC", "mu": "#F3C7A8", "ac": "#E88A4E", "ac2": "#DC8DB5", "font": "jakarta", "deco": "blobs",
     "desc": "Glowing gradients and deep tones for tech launches and AI topics."},
    {"id": "minimal", "name": "Minimal Pro", "cat": "Professional", "bg": "#FCFCFC", "solid": "FCFCFC",
     "fg": "#2B1F2E", "mu": "#7A7470", "ac": "#D0703A", "ac2": "#E88A4E", "font": "inter", "deco": "line",
     "desc": "Lots of white space and sharp typography. Lets your content speak."},
    {"id": "academia", "name": "Academia", "cat": "Academic", "bg": "#FBF8F1", "solid": "FBF8F1",
     "fg": "#2B2118", "mu": "#7C6A58", "ac": "#9B2C2C", "ac2": "#C08457", "font": "serif", "deco": "frame",
     "desc": "Elegant serif style for lectures, theses and research defenses."},
    {"id": "sunset", "name": "Sunset Studio", "cat": "Creative",
     "bg": "linear-gradient(135deg,#E88A4E 0%,#DC8DB5 100%)", "solid": "E88A4E", "fg": "#2B1F2E",
     "mu": "#5A2E3F", "ac": "#2B1F2E", "ac2": "#FCFCFC", "font": "jakarta", "deco": "blobs",
     "desc": "Bold, warm and energetic. Perfect for pitches and creative workshops."},
    {"id": "ocean", "name": "Ocean Data", "cat": "Business", "bg": "linear-gradient(160deg,#2A2433 0%,#3A3345 100%)",
     "solid": "2A2433", "fg": "#FCFCFC", "mu": "#DCC9BF", "ac": "#DCE862", "ac2": "#7BBDE9", "font": "inter",
     "deco": "grid", "desc": "Dark dashboard look for analytics, KPIs and data stories."},
    {"id": "research", "name": "Research Lab", "cat": "Academic", "bg": "#FCFCFC", "solid": "FCFCFC",
     "fg": "#2B1F2E", "mu": "#7A7470", "ac": "#3A9E6A", "ac2": "#3F8FC4", "font": "inter", "deco": "grid",
     "desc": "Clean scientific style for papers, lab results and conferences."},
    {"id": "executive", "name": "Executive Night", "cat": "Professional",
     "bg": "linear-gradient(160deg,#15121C,#2A2433)", "solid": "15121C", "fg": "#FCFCFC", "mu": "#B5ADA6",
     "ac": "#F0A86B", "ac2": "#E88A4E", "font": "jakarta", "deco": "line",
     "desc": "Premium dark theme with warm accents for board meetings."},
]


def get_template(template_id: str | None) -> dict:
    for t in TEMPLATES:
        if t["id"] == template_id:
            return t
    return TEMPLATES[0]
