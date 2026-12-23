import hashlib, hmac, json, os, secrets, smtplib, ssl, time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path
from urllib.parse import urlencode

from fastapi import BackgroundTasks, FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import (Boolean, Column, Float, ForeignKey, Integer, MetaData, String, Table,
                        UniqueConstraint, create_engine, delete, insert, select, update)
from sqlalchemy.exc import IntegrityError

env = os.environ.get
TRIAL_OPEN = env("TRIAL_OPEN", "true").lower() == "true"
PLANS = {"mensual": (int(env("PRICE_MONTHLY_CENTS", "1490000")), 30),
         "anual": (int(env("PRICE_YEARLY_CENTS", "11990000")), 365)}
WEB = Path(env("WEB_DIR", str(Path(__file__).resolve().parent.parent)))
PUBLIC = {"index.html", "app.js", "cloud.js", "sw.js", "mano.js", "noche.js", "suerte.js", "control.js", "resultados.json", "chances.json", "manifest.json", "icon.png", "privacidad.html", "tendencias.html", "tendencias.js", "terminos.html", "inicio.html"}
MIN_GROUP = 10

engine = create_engine(env("DATABASE_URL", "sqlite:///pulso.db"), pool_pre_ping=True)
md = MetaData()
users = Table("users", md, Column("id", Integer, primary_key=True), Column("email", String(254), unique=True),
    Column("pwd", String(200)), Column("created", Float), Column("accepted", Float), Column("research", Boolean),
    Column("sex", String(1)), Column("birth_year", Integer), Column("premium_until", Float, default=0),
    Column("ref_code", String(8), unique=True), Column("referred_by", Integer),
    Column("country", String(2)), Column("life_path", Integer), Column("birth_month", Integer))
# Referidos de un solo nivel: solo sobre pagos reales de referidos directos
TIERS = ((50, 20), (10, 15), (1, 10))  # (referidos que han pagado, % de comisión)
HOLD_DAYS = int(env("REF_HOLD_DAYS", "30"))
commissions = Table("commissions", md, Column("order_ref", String(64), primary_key=True),
    Column("referrer_id", Integer), Column("buyer_id", Integer), Column("cents", Integer),
    Column("created", Float), Column("status", String(10)))
sessions = Table("sessions", md, Column("token", String(64), primary_key=True),
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE")), Column("expires", Float))
records = Table("records", md, Column("id", Integer, primary_key=True),
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE")), Column("ts", String(32)), Column("data", String(2000)),
    UniqueConstraint("user_id", "ts"))
orders = Table("orders", md, Column("ref", String(64), primary_key=True), Column("user_id", Integer),
    Column("plan", String(10)), Column("cents", Integer), Column("status", String(20)), Column("created", Float))
resets = Table("resets", md, Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("code", String(64)), Column("expires", Float), Column("tries", Integer))
draws = Table("draws", md, Column("key", String(64), primary_key=True), Column("data", String(300)))
md.create_all(engine)
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
hits = defaultdict(deque)

def throttle(key, n, secs=300):
    if len(hits) > 50000: hits.clear()
    q, now = hits[key], time.time()
    while q and q[0] < now - secs: q.popleft()
    if len(q) >= n: raise HTTPException(429, "Demasiados intentos, espera unos minutos")
    q.append(now)

def limit(req: Request): throttle("ip:" + req.client.host, 20)

CSP = ("default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; "
       "connect-src 'self' https://services.swpc.noaa.gov; object-src 'none'; base-uri 'none'; "
       "form-action 'self'; frame-ancestors 'none'")
HEADERS = {"Content-Security-Policy": CSP, "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY",
           "Referrer-Policy": "no-referrer", "Strict-Transport-Security": "max-age=31536000",
           "Permissions-Policy": "microphone=(self), accelerometer=(self), camera=(self), geolocation=()"}

@app.middleware("http")
async def harden(req: Request, call_next):
    if req.method in ("POST", "PUT"):
        size = req.headers.get("content-length")
        if not size or not size.isdigit() or int(size) > 700_000:
            return JSONResponse({"detail": "Solicitud demasiado grande o inválida"}, 413, headers=HEADERS)
    res = await call_next(req)
    res.headers.update(HEADERS)
    if req.url.path.startswith("/api/"): res.headers["Cache-Control"] = "no-store"
    return res

def hash_pwd(p, salt=None):
    salt = salt or secrets.token_bytes(16)
    return salt.hex() + ":" + hashlib.scrypt(p.encode(), salt=salt, n=2**14, r=8, p=1).hex()

sha = lambda s: hashlib.sha256(s.encode()).hexdigest()

def current(auth):
    token = (auth or "").removeprefix("Bearer ")
    with engine.connect() as c:
        u = c.execute(select(users).join(sessions).where(sessions.c.token == sha(token),
                      sessions.c.expires > time.time())).mappings().first()
    if not u: raise HTTPException(401, "Inicia sesión")
    return u

def premium(u): return TRIAL_OPEN or (u["premium_until"] or 0) > time.time()

def new_session(c, uid):
    token = secrets.token_urlsafe(32)
    c.execute(insert(sessions).values(token=sha(token), user_id=uid, expires=time.time() + 30 * 86400))
    return {"token": token}

class Login(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=254)
    password: str = Field(min_length=10, max_length=128)

class Register(Login):
    accept: bool
    adult: bool
    research: bool = False
    sex: str | None = Field(None, pattern="^[FMN]$")
    birth_year: int | None = Field(None, ge=1900, le=2015)
    ref: str | None = Field(None, max_length=8)
    country: str | None = Field(None, pattern="^[A-Z]{2}$")
    life_path: int | None = Field(None, ge=1, le=33)
    birth_month: int | None = Field(None, ge=1, le=12)

class Record(BaseModel):
    ts: str = Field(max_length=32, pattern=r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$")
    type: str = Field(pattern="^(captura|prueba|mano|noche)$")
    noche: dict[str, float] | None = Field(None, max_length=10)
    mano: dict[str, float] | None = Field(None, max_length=20)
    num: int | None = None
    kp: float | None = None
    hz: float | None = None
    db: float | None = None
    rms: float | None = None
    vhz: float | None = None
    calm: int | None = Field(None, ge=1, le=10)
    before: int | None = Field(None, ge=1, le=10)
    delta: int | None = None
    tuning: str | None = Field(None, max_length=40)

class Batch(BaseModel):
    records: list[Record] = Field(max_length=2000)

class Consent(BaseModel):
    research: bool

class Checkout(BaseModel):
    plan: str

@app.get("/api/health")
def health():
    return {"ok": True, "trial": TRIAL_OPEN, "payments": bool(env("WOMPI_PUBLIC_KEY")),
            "plans": {k: v[0] // 100 for k, v in PLANS.items()}}

@app.post("/api/register")
def register(d: Register, req: Request):
    limit(req)
    if not (d.accept and d.adult): raise HTTPException(400, "Debes ser mayor de edad y aceptar el tratamiento de datos")
    try:
        with engine.begin() as c:
            boss = c.execute(select(users.c.id).where(users.c.ref_code == d.ref.lower())).scalar() if d.ref else None
            uid = c.execute(insert(users).values(ref_code=secrets.token_hex(4), referred_by=boss,
                country=d.country if d.research else None, life_path=d.life_path if d.research else None,
                birth_month=d.birth_month if d.research else None,email=d.email.lower(), pwd=hash_pwd(d.password), created=time.time(),
                accepted=time.time(), research=d.research, sex=d.sex if d.research else None,
                birth_year=d.birth_year if d.research else None, premium_until=0)).inserted_primary_key[0]
            return new_session(c, uid)
    except IntegrityError:
        raise HTTPException(409, "No se pudo registrar ese correo")

@app.post("/api/login")
def login(d: Login, req: Request):
    limit(req)
    throttle("login:" + d.email.lower(), 10, 900)
    with engine.begin() as c:
        u = c.execute(select(users).where(users.c.email == d.email.lower())).mappings().first()
        stored = u["pwd"] if u else hash_pwd("x" * 10)
        if not hmac.compare_digest(hash_pwd(d.password, bytes.fromhex(stored.split(":")[0])), stored) or not u:
            raise HTTPException(401, "Correo o contraseña incorrectos")
        return new_session(c, u["id"])

def rate(n): return next((pct for least, pct in TIERS if n >= least), TIERS[-1][1])

def referral(u):
    with engine.connect() as c:
        rows = c.execute(select(commissions).where(commissions.c.referrer_id == u["id"],
                         commissions.c.status != "VOID")).mappings().all()
    buyers = len({r["buyer_id"] for r in rows})
    ready = time.time() - HOLD_DAYS * 86400
    total = lambda f: sum(r["cents"] for r in rows if f(r)) // 100
    return {"code": u["ref_code"], "buyers": buyers, "percent": rate(buyers),
            "held": total(lambda r: r["status"] == "DUE" and r["created"] > ready),
            "available": total(lambda r: r["status"] == "DUE" and r["created"] <= ready),
            "paid": total(lambda r: r["status"] == "PAID"), "hold_days": HOLD_DAYS}

@app.get("/api/me")
def me(authorization: str | None = Header(None)):
    u = current(authorization)
    return {"id": u["id"], "email": u["email"], "premium": premium(u), "research": u["research"],
            "until": u["premium_until"], "referral": referral(u)}

@app.post("/api/logout")
def logout(authorization: str | None = Header(None)):
    with engine.begin() as c:
        c.execute(delete(sessions).where(sessions.c.token == sha((authorization or "").removeprefix("Bearer "))))
    return {"ok": True}

@app.put("/api/consent")
def consent(d: Consent, authorization: str | None = Header(None)):
    u = current(authorization)
    with engine.begin() as c:
        c.execute(update(users).where(users.c.id == u["id"]).values(research=d.research))
    return {"ok": True}

@app.delete("/api/me")
def erase(authorization: str | None = Header(None)):
    u = current(authorization)
    with engine.begin() as c:
        for t in (records, sessions, resets):
            c.execute(delete(t).where(t.c.user_id == u["id"]))
        c.execute(update(orders).where(orders.c.user_id == u["id"]).values(user_id=None))
        c.execute(delete(commissions).where(commissions.c.referrer_id == u["id"]))
        c.execute(update(users).where(users.c.referred_by == u["id"]).values(referred_by=None))
        c.execute(delete(users).where(users.c.id == u["id"]))
    return {"ok": True}

@app.post("/api/sync")
def sync(b: Batch, authorization: str | None = Header(None)):
    u = current(authorization)
    if not premium(u): raise HTTPException(402, "Requiere plan premium")
    with engine.begin() as c:
        have = set(c.execute(select(records.c.ts).where(records.c.user_id == u["id"])).scalars())
        for r in b.records:
            if r.ts not in have:
                if len(have) >= 5000: break
                c.execute(insert(records).values(user_id=u["id"], ts=r.ts, data=r.model_dump_json(exclude_none=True)))
                have.add(r.ts)
        rows = c.execute(select(records.c.data).where(records.c.user_id == u["id"]).order_by(records.c.ts)).scalars()
        return {"records": [json.loads(x) for x in rows]}

@app.post("/api/checkout")
def checkout(d: Checkout, req: Request, authorization: str | None = Header(None)):
    u = current(authorization)
    key, secret = env("WOMPI_PUBLIC_KEY"), env("WOMPI_INTEGRITY_SECRET")
    if not (key and secret): raise HTTPException(503, "Pagos aún no configurados")
    if d.plan not in PLANS: raise HTTPException(400, "Plan inválido")
    cents, ref = PLANS[d.plan][0], "p432-" + secrets.token_hex(12)
    with engine.begin() as c:
        c.execute(insert(orders).values(ref=ref, user_id=u["id"], plan=d.plan, cents=cents, status="PENDING", created=time.time()))
    q = {"public-key": key, "currency": "COP", "amount-in-cents": cents, "reference": ref,
         "signature:integrity": sha(f"{ref}{cents}COP{secret}")}
    if env("PUBLIC_URL"): q["redirect-url"] = env("PUBLIC_URL")
    return {"url": "https://checkout.wompi.co/p/?" + urlencode(q)}

@app.post("/api/wompi")
async def wompi(req: Request):
    secret = env("WOMPI_EVENTS_SECRET")
    if not secret: raise HTTPException(503)
    try:
        ev = await req.json()
        raw = ""
        for path in ev["signature"]["properties"]:
            v = ev["data"]
            for k in path.split("."): v = v[k]
            raw += str(v)
        ok = hmac.compare_digest(sha(f"{raw}{ev['timestamp']}{secret}"), str(ev["signature"]["checksum"]).lower())
        tx = ev["data"]["transaction"]
        ref, status, cents, cur = tx["reference"], tx["status"], tx["amount_in_cents"], tx["currency"]
    except (KeyError, TypeError, ValueError):
        raise HTTPException(400)
    if not ok: raise HTTPException(401)
    with engine.begin() as c:
        o = c.execute(select(orders).where(orders.c.ref == ref).with_for_update()).mappings().first()
        if o and status == "APPROVED" and o["status"] != "APPROVED" and cents == o["cents"] and cur == "COP":
            c.execute(update(orders).where(orders.c.ref == ref).values(status="APPROVED"))
            u = c.execute(select(users).where(users.c.id == o["user_id"]).with_for_update()).mappings().first()
            if u:
                start = max(time.time(), u["premium_until"] or 0)
                c.execute(update(users).where(users.c.id == u["id"]).values(premium_until=start + PLANS[o["plan"]][1] * 86400))
                boss = u["referred_by"]
                if boss and c.execute(select(users.c.id).where(users.c.id == boss)).scalar():
                    buyers = set(c.execute(select(commissions.c.buyer_id).where(commissions.c.referrer_id == boss,
                                 commissions.c.status != "VOID")).scalars()) | {u["id"]}
                    c.execute(insert(commissions).values(order_ref=ref, referrer_id=boss, buyer_id=u["id"],
                              cents=cents * rate(len(buyers)) // 100, created=time.time(), status="DUE"))
        elif o and status == "VOIDED" and o["status"] == "APPROVED":
            c.execute(update(orders).where(orders.c.ref == ref).values(status="VOIDED"))
            c.execute(update(commissions).where(commissions.c.order_ref == ref, commissions.c.status == "DUE").values(status="VOID"))
            u = c.execute(select(users).where(users.c.id == o["user_id"]).with_for_update()).mappings().first()
            if u:
                c.execute(update(users).where(users.c.id == u["id"]).values(
                          premium_until=max(0, (u["premium_until"] or 0) - PLANS[o["plan"]][1] * 86400)))
    return {"ok": True}

class Email(BaseModel):
    email: str = Field(max_length=254)

class Reset(Login):
    code: str = Field(max_length=40)

def send_mail(to, text):
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = env("SMTP_FROM"), to, "Pulso 432: recuperar contraseña"
    msg.set_content(text)
    with smtplib.SMTP(env("SMTP_HOST"), int(env("SMTP_PORT", "587")), timeout=20) as s:
        s.starttls(context=ssl.create_default_context())
        s.login(env("SMTP_USER"), env("SMTP_PASSWORD"))
        s.send_message(msg)

@app.post("/api/forgot")
def forgot(d: Email, req: Request, bg: BackgroundTasks):
    limit(req)
    if not env("SMTP_HOST"): raise HTTPException(503, "Recuperación no disponible; escribe a soporte")
    email = d.email.strip().lower()
    throttle("forgot:" + email, 3, 3600)
    with engine.begin() as c:
        uid = c.execute(select(users.c.id).where(users.c.email == email)).scalar()
        if uid:
            code = secrets.token_urlsafe(9)
            c.execute(delete(resets).where(resets.c.user_id == uid))
            c.execute(insert(resets).values(user_id=uid, code=sha(code), expires=time.time() + 900, tries=0))
            bg.add_task(send_mail, email, f"Tu código (vence en 15 minutos): {code}")
    return {"ok": True}

@app.post("/api/reset")
def reset(d: Reset, req: Request):
    limit(req)
    ok = False
    with engine.begin() as c:
        row = c.execute(select(resets).join(users).where(users.c.email == d.email.lower())).mappings().first()
        if row and row["expires"] > time.time() and row["tries"] < 5:
            ok = hmac.compare_digest(sha(d.code.strip()), row["code"])
            if ok:
                c.execute(update(users).where(users.c.id == row["user_id"]).values(pwd=hash_pwd(d.password)))
                for t in (sessions, resets):
                    c.execute(delete(t).where(t.c.user_id == row["user_id"]))
            else:
                c.execute(update(resets).where(resets.c.user_id == row["user_id"]).values(tries=row["tries"] + 1))
    if not ok: raise HTTPException(400, "Código inválido o vencido")
    return {"ok": True}

@app.get("/api/research")
def research(x_admin_token: str | None = Header(None)):
    admin = env("ADMIN_TOKEN")
    if not admin or not hmac.compare_digest((x_admin_token or "").encode(), admin.encode()): raise HTTPException(401)
    groups = defaultdict(lambda: defaultdict(list))
    with engine.connect() as c:
        rows = c.execute(select(records.c.user_id, records.c.data, users.c.sex, users.c.birth_year,
                         users.c.country, users.c.life_path, users.c.birth_month)
                         .join(users).where(users.c.research.is_(True))).all()
    elements = {}
    for uid, data, *_ in sorted(rows, key=lambda x: x[1]):
        r = json.loads(data)
        if r["type"] == "mano" and r.get("mano"): elements[uid] = int(r["mano"].get("elemento", 0))
    for uid, data, sex, year, country, path, month in rows:
        r = json.loads(data)
        if r["type"] != "captura" or r.get("calm") is None: continue
        hour = (datetime.fromisoformat(r["ts"].replace("Z", "+00:00")) - timedelta(hours=5)).hour
        for dim, key in (("numero_del_dia", r.get("num")), ("hora", hour), ("sexo", sex), ("decada", year and year // 10 * 10),
                         ("pais", country), ("elemento_mano", elements.get(uid)), ("camino_de_vida", path), ("mes_nacimiento", month)):
            if key is not None: groups[(dim, key)][uid].append((r["calm"], r.get("rms"), r.get("hz")))
    def avg(people, i, nd):  # promedio por persona, luego del grupo
        means = [sum(x) / len(x) for x in ([v[i] for v in rs if v[i] is not None] for rs in people.values()) if x]
        return round(sum(means) / len(means), nd) if len(means) >= MIN_GROUP else None
    return [{"dimension": d, "valor": k, "personas": len(p), "calma": avg(p, 0, 2), "vibracion": avg(p, 1, 4), "hz": avg(p, 2, 1)}
            for (d, k), p in sorted(groups.items(), key=lambda g: (g[0][0], str(g[0][1]))) if len(p) >= MIN_GROUP]

def require_admin(token):
    admin = env("ADMIN_TOKEN")
    if not admin or not hmac.compare_digest((token or "").encode(), admin.encode()): raise HTTPException(401)

@app.get("/api/dataset")
def dataset(x_admin_token: str | None = Header(None)):
    """Filas numéricas seudónimas para modelar. Uso interno: no publicar ni compartir."""
    require_admin(x_admin_token)
    with engine.connect() as c:
        rows = c.execute(select(records.c.user_id, records.c.data, users.c.sex, users.c.birth_year, users.c.birth_month,
                         users.c.life_path, users.c.country).join(users).where(users.c.research.is_(True))
                         .order_by(records.c.ts)).all()
    people = {}
    for uid, data, sex, year, month, path, country in rows:
        p = people.setdefault(uid, {"base": {"sexo": sex, "anio": year, "mes": month, "camino": path, "pais": country},
                                    "caps": [], "mano": {}})
        r = json.loads(data)
        if r["type"] == "captura": p["caps"].append(r)
        if r["type"] == "mano": p["mano"] = r.get("mano") or {}
    if len(people) < MIN_GROUP: return []
    def mean(caps, k):
        v = [c[k] for c in caps if c.get(k) is not None]
        return round(sum(v) / len(v), 4) if v else None
    out = [{**p["base"], "capturas": len(p["caps"]), **{k: mean(p["caps"], k) for k in ("calm", "rms", "hz", "kp")},
            **{"mano_" + k: v for k, v in p["mano"].items()}} for p in people.values()]
    secrets.SystemRandom().shuffle(out)
    return out

@app.get("/api/payouts")
def payouts(x_admin_token: str | None = Header(None)):
    require_admin(x_admin_token)
    ready = time.time() - HOLD_DAYS * 86400
    with engine.connect() as c:
        rows = c.execute(select(commissions.c.order_ref, commissions.c.cents, users.c.email)
               .join(users, users.c.id == commissions.c.referrer_id)
               .where(commissions.c.status == "DUE", commissions.c.created <= ready)).all()
    return [{"order": o, "cop": v // 100, "email": e} for o, v, e in rows]

class Paid(BaseModel):
    orders: list[str] = Field(max_length=500)

@app.post("/api/payouts")
def mark_paid(d: Paid, x_admin_token: str | None = Header(None)):
    require_admin(x_admin_token)
    with engine.begin() as c:
        n = c.execute(update(commissions).where(commissions.c.order_ref.in_(d.orders),
                      commissions.c.status == "DUE").values(status="PAID")).rowcount
    return {"marcados": n}

class Draw(BaseModel):
    pais: str = Field(pattern="^[A-Z]{2}$")
    juego: str = Field(min_length=3, max_length=40)
    fecha: str = Field(pattern=r"^\d{4}-\d\d-\d\d$")
    nums: list[int] | None = Field(None, min_length=5, max_length=6)
    sb: int | None = Field(None, ge=0, le=26)
    numero: str | None = Field(None, pattern=r"^\d{4}$")

@app.get("/api/results")
def results():
    with engine.connect() as c:
        return [json.loads(d) for d, in c.execute(select(draws.c.data).order_by(draws.c.key.desc()).limit(200))]

@app.post("/api/results")
def add_result(d: Draw, x_admin_token: str | None = Header(None)):
    require_admin(x_admin_token)
    balls = d.nums is not None and len(set(d.nums)) == len(d.nums) and all(0 <= n <= 70 for n in d.nums)
    if not balls and d.numero is None: raise HTTPException(422)
    key, data = f"{d.fecha}|{d.pais}|{d.juego}", d.model_dump_json(exclude_none=True)
    with engine.begin() as c:
        c.execute(delete(draws).where(draws.c.key == key))
        c.execute(insert(draws).values(key=key, data=data))
    return {"ok": True}

@app.get("/")
def home(): return FileResponse(WEB / "index.html")

@app.get("/vendor/hands/{name}")
def vendor(name: str):
    folder = WEB / "vendor" / "hands"
    if not folder.is_dir() or name not in {p.name for p in folder.iterdir()}: raise HTTPException(404)
    return FileResponse(folder / name, media_type="application/wasm" if name.endswith(".wasm") else None)

@app.get("/{name}")
def static(name: str):
    if name not in PUBLIC: raise HTTPException(404)
    return FileResponse(WEB / name)
