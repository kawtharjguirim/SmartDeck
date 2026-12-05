"""Générateur de contenu (simulation d'IA) : plan, slides et notes du présentateur.

Déterministe par graine, comme le prototype. Remplaçable par un vrai LLM : seule la
fonction generate_deck doit renvoyer une liste de slides au même format.
"""
import random
import uuid

YEARS = ["2022", "2023", "2024", "2025", "2026"]

EN = {
    "agenda": "Agenda", "takeaways": "Key Takeaways", "thanks": "Thank You",
    "questions": "Questions & Discussion", "insight": "A Guiding Insight", "untitled": "Untitled Presentation",
    "sections": ["Context & Background", "The Current Landscape", "Key Challenges", "Strategic Opportunities",
                 "Our Approach", "Methodology", "Data Insights", "Results & Impact", "Case Study",
                 "Implementation Roadmap", "Risks & Mitigation", "Best Practices", "Budget & Resources",
                 "Success Metrics", "Future Outlook", "Recommendations"],
    "bullets": lambda t: [
        f"{t} is reshaping how organizations create value",
        "Clear priorities help teams focus on measurable outcomes",
        "Data-driven decisions reduce risk and accelerate delivery",
        "Early adopters report 30–40% productivity improvements",
        "Cross-functional collaboration is a key success factor",
        "Automation frees experts to focus on high-impact work",
        "A phased rollout keeps investment and risk under control",
        "Continuous feedback loops improve quality over time",
        "Stakeholder alignment must happen before scaling",
        "Training and change management drive adoption",
        "Governance ensures ethical, secure and compliant use",
        "Quick wins build momentum for long-term transformation",
        "Benchmarks show strong ROI within the first 12 months",
        "User experience determines long-term engagement",
        "Scalable infrastructure supports future growth",
        "Transparent reporting builds trust with leadership",
    ],
    "insights": ["Steady growth across every period", "Strongest acceleration in the latest year",
                 "Trend confirms the strategic direction", "Momentum expected to continue next year"],
    "two": [["Challenges", "Solutions"], ["Before", "After"], ["Strengths", "Opportunities"]],
    "steps": ["Discover", "Analyze", "Design", "Build", "Launch", "Measure"],
    "step_desc": ["Understand needs and goals", "Study data and constraints", "Shape the solution",
                  "Develop and iterate", "Roll out to users", "Track KPIs and improve"],
    "stats": ["Productivity gain", "Cost reduction", "User satisfaction", "Time saved", "Adoption rate", "Error reduction"],
    "quotes": [["The best way to predict the future is to create it.", "Peter Drucker"],
               ["Simplicity is the ultimate sophistication.", "Leonardo da Vinci"],
               ["Quality is not an act, it is a habit.", "Aristotle"]],
    "sub": lambda t, a: f"A clear, structured overview for {a.lower()}",
    "based": lambda f: f"Based on {f}",
    "notes": lambda s, t, a: (f'Introduce "{s}" and connect it to {t}. Highlight the two most important points, '
                              f"give a concrete example relevant to {a.lower()}, then pause for questions. "
                              "Suggested time: 1–2 minutes."),
}

FR = {
    "agenda": "Sommaire", "takeaways": "Points clés à retenir", "thanks": "Merci",
    "questions": "Questions & échanges", "insight": "Une idée directrice", "untitled": "Présentation sans titre",
    "sections": ["Contexte et enjeux", "État des lieux", "Principaux défis", "Opportunités stratégiques",
                 "Notre approche", "Méthodologie", "Analyse des données", "Résultats et impact", "Étude de cas",
                 "Feuille de route", "Risques et mesures", "Bonnes pratiques", "Budget et ressources",
                 "Indicateurs de succès", "Perspectives", "Recommandations"],
    "bullets": lambda t: [
        f"{t} transforme la manière de créer de la valeur",
        "Des priorités claires orientent les équipes vers des résultats mesurables",
        "Les décisions fondées sur les données réduisent les risques",
        "Les pionniers constatent 30 à 40 % de gains de productivité",
        "La collaboration transverse est un facteur clé de succès",
        "L’automatisation libère les experts pour les tâches à forte valeur",
        "Un déploiement progressif maîtrise les coûts et les risques",
        "Des boucles de retour continues améliorent la qualité",
        "L’alignement des parties prenantes précède le passage à l’échelle",
        "La formation et la conduite du changement favorisent l’adoption",
        "La gouvernance garantit un usage éthique et sécurisé",
        "Les succès rapides créent une dynamique durable",
        "Un retour sur investissement visible dès 12 mois",
        "L’expérience utilisateur conditionne l’engagement",
        "Une infrastructure évolutive soutient la croissance",
        "Un reporting transparent renforce la confiance",
    ],
    "insights": ["Croissance régulière sur chaque période", "Accélération la plus forte sur la dernière année",
                 "La tendance confirme l’orientation stratégique", "Dynamique attendue pour l’année prochaine"],
    "two": [["Défis", "Solutions"], ["Avant", "Après"], ["Forces", "Opportunités"]],
    "steps": ["Explorer", "Analyser", "Concevoir", "Construire", "Lancer", "Mesurer"],
    "step_desc": ["Comprendre besoins et objectifs", "Étudier données et contraintes", "Imaginer la solution",
                  "Développer et itérer", "Déployer auprès des utilisateurs", "Suivre les KPI et améliorer"],
    "stats": ["Gain de productivité", "Réduction des coûts", "Satisfaction client", "Temps gagné",
              "Taux d’adoption", "Erreurs en moins"],
    "quotes": [["La meilleure façon de prédire l’avenir, c’est de le créer.", "Peter Drucker"],
               ["La simplicité est la sophistication suprême.", "Léonard de Vinci"],
               ["La qualité n’est pas un acte, c’est une habitude.", "Aristote"]],
    "sub": lambda t, a: f"Une vue d’ensemble claire et structurée pour {a}",
    "based": lambda f: f"D’après {f}",
    "notes": lambda s, t, a: (f"Présentez « {s} » en le reliant à {t}. Insistez sur les deux points essentiels, "
                              f"donnez un exemple concret adapté à votre public ({a}), puis laissez place aux "
                              "questions. Durée conseillée : 1 à 2 minutes."),
}

AR = {
    "agenda": "جدول الأعمال", "takeaways": "أهم الاستنتاجات", "thanks": "شكراً لكم",
    "questions": "أسئلة ونقاش", "insight": "فكرة محورية", "untitled": "عرض بدون عنوان",
    "sections": ["السياق والخلفية", "الوضع الحالي", "التحديات الرئيسية", "الفرص الاستراتيجية", "منهجيتنا",
                 "المنهجية", "تحليل البيانات", "النتائج والأثر", "دراسة حالة", "خارطة طريق التنفيذ",
                 "المخاطر وسبل الحد منها", "أفضل الممارسات", "الموارد والميزانية", "مؤشرات النجاح",
                 "آفاق المستقبل", "التوصيات"],
    "bullets": lambda t: [
        f"{t} يعيد تشكيل طريقة خلق القيمة",
        "الأولويات الواضحة تساعد الفرق على تحقيق نتائج قابلة للقياس",
        "القرارات المبنية على البيانات تقلل المخاطر وتسرّع التنفيذ",
        "يحقق المتبنون الأوائل تحسناً في الإنتاجية بنسبة 30 إلى 40٪",
        "التعاون بين الفرق عامل أساسي للنجاح",
        "الأتمتة تتيح للخبراء التركيز على المهام ذات الأثر الكبير",
        "التنفيذ على مراحل يبقي الاستثمار والمخاطر تحت السيطرة",
        "التغذية الراجعة المستمرة تحسّن الجودة مع الوقت",
        "توافق الأطراف المعنية ضروري قبل التوسع",
        "التدريب وإدارة التغيير يعززان التبني",
        "الحوكمة تضمن استخداماً آمناً وأخلاقياً",
        "المكاسب السريعة تبني الزخم للتحول طويل المدى",
        "عائد استثمار واضح خلال الأشهر الاثني عشر الأولى",
        "تجربة المستخدم تحدد مدى التفاعل",
        "البنية التحتية المرنة تدعم النمو المستقبلي",
        "التقارير الشفافة تعزز الثقة",
    ],
    "insights": ["نمو مستمر في كل الفترات", "أقوى تسارع في السنة الأخيرة",
                 "الاتجاه يؤكد التوجه الاستراتيجي", "يُتوقع استمرار الزخم العام المقبل"],
    "two": [["التحديات", "الحلول"], ["قبل", "بعد"], ["نقاط القوة", "الفرص"]],
    "steps": ["الاستكشاف", "التحليل", "التصميم", "البناء", "الإطلاق", "القياس"],
    "step_desc": ["فهم الاحتياجات والأهداف", "دراسة البيانات والقيود", "تصميم الحل",
                  "التطوير والتحسين", "الإطلاق للمستخدمين", "متابعة المؤشرات والتحسين"],
    "stats": ["زيادة الإنتاجية", "خفض التكاليف", "رضا المستخدمين", "الوقت الموفّر", "معدل التبني", "تقليل الأخطاء"],
    "quotes": [["أفضل طريقة للتنبؤ بالمستقبل هي أن تصنعه.", "بيتر دراكر"],
               ["البساطة هي قمة التطور.", "ليوناردو دا فينشي"]],
    "sub": lambda t, a: f"نظرة شاملة وواضحة موجّهة إلى {a}",
    "based": lambda f: f"استناداً إلى {f}",
    "notes": lambda s, t, a: (f"قدّم شريحة «{s}» واربطها بموضوع {t}. ركّز على أهم نقطتين، وقدّم مثالاً عملياً "
                              f"يناسب الجمهور ({a})، ثم اترك مجالاً للأسئلة. المدة المقترحة: دقيقة إلى دقيقتين."),
}

LANGS = {"en": EN, "fr": FR, "ar": AR}
AUDIENCE_FR = {"Executives": "des dirigeants", "Students": "des étudiants", "Clients": "des clients",
               "Investors": "des investisseurs", "Researchers": "des chercheurs",
               "General public": "le grand public", "Team members": "l’équipe"}
AUDIENCE_AR = {"Executives": "المديرين التنفيذيين", "Students": "الطلاب", "Clients": "العملاء",
               "Investors": "المستثمرين", "Researchers": "الباحثين", "General public": "الجمهور العام",
               "Team members": "أعضاء الفريق"}


def audience_label(lang: str, audience: str) -> str:
    table = {"fr": AUDIENCE_FR, "ar": AUDIENCE_AR}.get(lang, {})
    return table.get(audience, audience)


def uid() -> str:
    return uuid.uuid4().hex[:10]


def _growth(r: random.Random) -> list[int]:
    v = 20 + r.randrange(25)
    out = []
    for _ in YEARS:
        v = round(v * (1.08 + r.random() * 0.32))
        out.append(v)
    return out


def make_slide(kind: str, ctx: dict) -> dict:
    r, D, topic, aud = ctx["r"], ctx["D"], ctx["topic"], ctx["aud"]
    bullets = D["bullets"](topic)
    s = {"id": uid(), "type": kind, "title": ctx.get("title") or r.choice(D["sections"])}
    if kind == "title":
        s["title"] = ctx.get("deck_title") or topic
        s["kicker"] = ctx.get("kicker") or ""
        s["subtitle"] = ctx.get("subtitle") or D["sub"](topic, aud)
    elif kind == "agenda":
        s["title"] = D["agenda"]
        items = ctx.get("agenda_items") or r.sample(D["sections"], 6)
        s["bullets"] = items[:6]
    elif kind == "bullets":
        s["bullets"] = r.sample(bullets, 4)
    elif kind == "chart":
        s["chart"] = {"labels": list(YEARS), "values": _growth(r)}
        s["bullets"] = r.sample(D["insights"], 2)
    elif kind == "twocol":
        pair = r.choice(D["two"])
        six = r.sample(bullets, 6)
        s["left"] = {"h": pair[0], "items": six[:3]}
        s["right"] = {"h": pair[1], "items": six[3:]}
    elif kind == "process":
        o = r.randrange(3)
        s["steps"] = [{"t": D["steps"][o + i], "d": D["step_desc"][o + i]} for i in range(4)]
    elif kind == "stats":
        stats = []
        for label in r.sample(D["stats"], 3):
            value = f"{1.5 + r.random() * 2.5:.1f}x" if r.random() < 0.25 else f"{15 + r.randrange(70)}%"
            stats.append({"v": value, "l": label})
        s["stats"] = stats
    elif kind == "quote":
        quote = r.choice(D["quotes"])
        s["title"] = D["insight"]
        s["quote"], s["author"] = quote[0], quote[1]
    elif kind == "closing":
        s["title"] = D["thanks"]
        s["subtitle"] = D["questions"]
    s["notes"] = "" if ctx.get("no_notes") else D["notes"](s["title"], topic, aud)
    return s


def generate_deck(cfg: dict, seed: str | None = None) -> list[dict]:
    """Renvoie la liste des slides d'une présentation selon la configuration."""
    rnd = random.Random(seed if seed is not None else f"{cfg.get('title', '')}{uuid.uuid4()}")
    lang = cfg.get("lang", "en")
    D = LANGS[lang]
    topic = (cfg.get("title") or "").strip() or D["untitled"]
    n = max(5, min(30, int(cfg.get("slides", 10))))
    extra = 1 if n >= 8 else 0
    mid = n - 3 - extra
    seq = ["bullets", "chart", "twocol", "process", "stats", "bullets", "quote",
           "chart", "bullets", "twocol", "stats", "process", "bullets"]
    types = []
    for i in range(mid):
        t = seq[i % len(seq)]
        if not cfg.get("charts", True) and t in ("chart", "process", "stats"):
            t = "bullets"
        types.append(t)
    pool = rnd.sample(D["sections"], len(D["sections"]))
    titles = [pool[i] if i < len(pool) else f"{pool[i % len(pool)]} ({i // len(pool) + 1})"
              for i in range(len(types))]
    aud = audience_label(lang, cfg.get("audience") or "Executives")
    base = {"r": rnd, "D": D, "topic": topic, "aud": aud, "no_notes": not cfg.get("notes", True)}
    files = cfg.get("files") or []
    kicker = f"{cfg.get('style') or 'Professional'} · {cfg.get('objective') or 'Inform'}"
    subtitle = D["based"](files[0]) if files else D["sub"](topic, aud)
    slides = [
        make_slide("title", {**base, "deck_title": topic, "kicker": kicker, "subtitle": subtitle}),
        make_slide("agenda", {**base, "agenda_items": [t for t, k in zip(titles, types) if k != "quote"]}),
    ]
    for kind, title in zip(types, titles):
        slides.append(make_slide(kind, {**base, "title": None if kind == "quote" else title}))
    if extra:
        slides.append(make_slide("bullets", {**base, "title": D["takeaways"]}))
    slides.append(make_slide("closing", base))
    return slides


def regenerate_slide(deck: dict, index: int) -> dict:
    """Nouvelle version d'une slide : même type et même identifiant, contenu renouvelé."""
    old = deck["slides"][index]
    lang = deck.get("lang", "en")
    D = LANGS[lang]
    rnd = random.Random(uuid.uuid4().int)
    base = {"r": rnd, "D": D, "topic": deck["title"],
            "aud": audience_label(lang, deck.get("audience") or "Executives"), "no_notes": False}
    items = None
    if old["type"] == "agenda":
        items = [s["title"] for s in deck["slides"] if s["type"] not in ("title", "agenda", "closing", "quote")]
    keep_title = old["type"] not in ("title", "closing", "agenda", "quote")
    new = make_slide(old["type"], {
        **base, "title": old.get("title") if keep_title else None,
        "deck_title": deck["title"], "kicker": old.get("kicker"), "agenda_items": items,
    })
    if old["type"] == "title" and old.get("subtitle"):
        new["subtitle"] = old["subtitle"]
    new["id"] = old["id"]
    return new
