"""Convert the design's .dc.html boards into React pages.

Usage: python3 scripts/convert-design.py [design-dir] [assets-dir]   (defaults: design/ design/assets/)
Writes src/pages/*.tsx, src/routes.ts and copies images to public/blob/.
"""
import json, os, re, shutil, sys
from html.parser import HTMLParser
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jsx_tree import split_sidebar, strip_network_frame, strip_owner_frame

ROOT0 = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT0, "design")
BLOBS = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT0, "design/assets")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOID = {"img", "input", "br", "hr", "meta", "link", "source", "area", "col", "wbr"}
SVG = {"svg", "path", "rect", "circle", "g", "line", "polyline", "polygon", "ellipse", "defs", "text", "lineargradient", "radialgradient", "stop", "clippath", "mask", "pattern", "use", "tspan", "filter"}
SVG_TAGS = {"lineargradient": "linearGradient", "radialgradient": "radialGradient", "clippath": "clipPath", "feGaussianBlur": "feGaussianBlur"}
ATTR = {"class": "className", "for": "htmlFor", "tabindex": "tabIndex", "readonly": "readOnly", "maxlength": "maxLength",
        "viewbox": "viewBox", "preserveaspectratio": "preserveAspectRatio", "gradientunits": "gradientUnits",
        "gradienttransform": "gradientTransform", "autocomplete": "autoComplete", "colspan": "colSpan", "rowspan": "rowSpan",
        "xlink:href": "xlinkHref", "xml:space": "xmlSpace", "srcset": "srcSet", "crossorigin": "crossOrigin",
        "spellcheck": "spellCheck", "contenteditable": "contentEditable", "autofocus": "autoFocus",
        "value": "defaultValue", "checked": "defaultChecked", "enterkeyhint": "enterKeyHint", "inputmode": "inputMode"}
BOOL = {"disabled", "readonly", "checked", "selected", "multiple", "required", "autofocus", "hidden", "open"}

def camel(s):
    return re.sub(r"[-:]([a-z])", lambda m: m.group(1).upper(), s)

def kebab(s):
    return re.sub(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])", "-", s).lower()

# Server-owner dashboard pages, under /owner, rendered inside the shared OwnerLayout (sidebar).
OWNER = {"PlaymnDash": "/owner", "PlaymnOwnerStats": "/owner/stats", "PlaymnOwnerAch": "/owner/stats/achievements",
         "PlaymnOwnerSeasons": "/owner/seasons", "PlaymnEventSetup": "/owner/events", "PlaymnEventTypes": "/owner/events/new",
         "PlaymnOwnerChat": "/owner/chat", "PlaymnOwnerDiscord": "/owner/discord", "PlaymnNetSettings": "/owner/network",
         "PlaymnHostRanked": "/owner/ranked", "PlaymnMatchLog": "/owner/ranked/matches", "PlaymnOwnerSafety": "/owner/safety",
         "PlaymnBilling": "/owner/billing", "PlaymnDomains": "/owner/domains", "PlaymnTeam": "/owner/team"}

ROUTE_OVERRIDES = {
    "ForumPost": "/s/cubiq/forum/post", "Checkout": "/s/cubiq/store/checkout",
    "CheckoutPay": "/s/cubiq/store/checkout/pay", "CheckoutDone": "/s/cubiq/store/checkout/done",
    "PlaymnSAAddGame": "/admin/games/new", "PlaymnModeration": "/admin/moderation",
}

def route_for(name):
    if name in ROUTE_OVERRIDES: return ROUTE_OVERRIDES[name]
    if name.startswith("Admin"):  # Cubiq server admin panel
        rest = name[5:]
        return "/s/cubiq/admin" + ("" if rest == "Dashboard" else "/" + kebab(rest))
    if name in OWNER: return OWNER[name]
    if name == "PlaymnPlugin": return "/owner/connect"
    # Spec sheets showing several states of one UI; the app assembles them elsewhere.
    if name in ("PlaymnComposer", "PlaymnLogins"): return "/design/" + kebab(name[6:])
    if name == "PlaymnServers": return "/"          # players land on the server list
    if name == "PlaymnHome": return "/for-owners"    # the pitch for server owners
    if name == "Main": return "/s/cubiq"
    if name == "Classic": return "/s/classic"
    if name.startswith("PlaymnSA"): return "/admin/" + kebab(name[8:])
    if name == "PlaymnAdmin": return "/admin"
    if name.startswith("Playmn"): return "/" + kebab(name[6:])
    if name.startswith("Classic"): return "/s/classic/" + kebab(name[7:])
    if name in {"Forum", "Rules", "Bans", "Vote", "Store", "Join", "Profile", "ForumPost", "Auth", "Checkout", "CheckoutPay", "CheckoutDone"} or name.startswith("Admin"):
        return "/s/cubiq/" + kebab(name)
    return "/design/" + kebab(name)

def split_style(s):
    out, depth, quote, cur = [], 0, None, ""
    for ch in s:
        if quote:
            cur += ch
            if ch == quote: quote = None
            continue
        if ch in "'\"": quote = ch
        elif ch == "(": depth += 1
        elif ch == ")": depth -= 1
        elif ch == ";" and depth == 0:
            out.append(cur); cur = ""; continue
        cur += ch
    out.append(cur)
    return out

def style_obj(s):
    d = {}
    for decl in split_style(s):
        if ":" not in decl: continue
        k, v = decl.split(":", 1)
        k, v = k.strip(), v.strip()
        if not k or not v: continue
        if not k.startswith("--"):
            k = k.lower()
            if k.startswith("-ms-"): k = "ms-" + k[4:]
            elif k.startswith("-"): k = k[1:].capitalize()
            k = camel(k)
        d[k] = v
    return "{{" + ", ".join(f"{json.dumps(k) if not re.fullmatch(r'[A-Za-z]\w*', k) else k}: {json.dumps(v, ensure_ascii=False)}" for k, v in d.items()) + "}}"

class Node:
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.parent, self.kids = tag, attrs, parent, []

class Parser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root", [], None); self.cur = self.root
        self.helmet_css, self.in_xdc, self.in_helmet, self.in_style = [], False, False, False
    def handle_starttag(self, tag, attrs):
        if tag == "x-dc": self.in_xdc = True; return
        if tag == "helmet": self.in_helmet = True; return
        if tag == "style" and self.in_helmet: self.in_style = True; return
        if not self.in_xdc or self.in_helmet: return
        n = Node(tag, attrs, self.cur); self.cur.kids.append(n)
        if tag not in VOID: self.cur = n
    def handle_startendtag(self, tag, attrs):
        if self.in_xdc and not self.in_helmet:
            self.cur.kids.append(Node(tag, attrs, self.cur))
    def handle_endtag(self, tag):
        if tag == "x-dc": self.in_xdc = False; return
        if tag == "helmet": self.in_helmet = False; return
        if tag == "style" and self.in_style: self.in_style = False; return
        if not self.in_xdc or self.in_helmet or tag in VOID: return
        n = self.cur
        while n is not self.root and n.tag != tag: n = n.parent
        if n is not self.root: self.cur = n.parent
    def handle_data(self, data):
        if self.in_style: self.helmet_css.append(data); return
        if self.in_xdc and not self.in_helmet: self.cur.kids.append(data)

blob_ext = {}
for f in os.listdir(BLOBS):
    m = re.fullmatch(r"([0-9a-f]{32})\.(\w+)", f)
    if m: blob_ext[m.group(1)] = m.group(2)

# Network pages render inside the shared NetworkLayout (src/layouts), so their design frame and header are dropped.
NETWORK = {"PlaymnNetwork", "PlaymnServers", "PlaymnServer", "PlaymnRanked", "PlaymnTiers", "PlaymnSeason", "PlaymnEvents",
           "PlaymnFeed", "PlaymnPost", "PlaymnMessages", "PlaymnNotifList", "PlaymnBoards", "PlaymnProfileOverview",
           "PlaymnIdentity", "PlaymnEditProfile", "PlaymnSecurity", "PlaymnSkin", "PlaymnConnected", "PlaymnDevPortal"}
SKIP = {"FoliumLogo"}

# Areas whose pages share a sidebar menu. The converter strips the menu from each page and
# generates one layout (src/layouts/generated/<Layout>.tsx) from the representative page.
SIDEBAR_GROUPS = {
    "CubiqSite": {"nav": "nav", "rep": "Main",
                  "pages": ["Main", "Forum", "ForumPost", "Rules", "Bans", "Vote", "Store", "Checkout", "Join", "Profile"]},
    "CubiqAdmin": {"nav": "nav", "rep": "AdminDashboard",
                   "pages": ["AdminDashboard", "AdminModes", "AdminPlayers", "AdminReports", "AdminStore", "AdminPayments",
                             "AdminForum", "AdminStaff", "AdminBranding", "AdminSettings"]},
    "SuperAdmin": {"nav": "aside", "rep": "PlaymnAdmin",
                   "pages": ["PlaymnAdmin", "PlaymnSAGames", "PlaymnSAAddGame", "PlaymnSAServers", "PlaymnSAPlayers",
                             "PlaymnSAPayments", "PlaymnSARanked", "PlaymnSASupport", "PlaymnModeration", "PlaymnSAChat",
                             "PlaymnSASafety", "PlaymnSATrusted", "PlaymnSASettings"]},
}
GROUP_OF = {p: g for g, d in SIDEBAR_GROUPS.items() for p in d["pages"]}  # old brand, not used
names = [f[:-8] for f in sorted(os.listdir(SRC)) if f.endswith(".dc.html") and f[:-8] not in SKIP]
routes = {n: route_for(n) for n in names}
used_blobs, uses_link = set(), False

# Dead "#" links in the design that clearly lead to another board, by page group and link text.
def group(name):
    if name.startswith("Classic"): return "classic"
    if name.startswith("Playmn"): return "playmn"
    if routes.get(name, "").startswith("/s/cubiq"): return "cubiq"
    return None

NAV = {
    "classic": {"Home": "Classic", "Forum": "ClassicForum", "Votes": "ClassicVotes", "Vote": "ClassicVotes",
                "Store": "ClassicStore", "Rules": "ClassicRules", "Log in": "PlaymnLogins", "Read": "ClassicForum"},
    "cubiq": {"Log in": "Auth", "Read": "ForumPost", "Reply": "ForumPost", "Copy IP": "Join"},
    "playmn": {"Start free": "/logins", "Start with Discord": "/logins", "Join with Discord": "/logins", "Continue with Discord": "/logins", "Log in": "/logins", "Create account": "PlaymnLogins", "Leaderboard": "PlaymnBoards",
               "Read": "PlaymnPost", "Reply": "PlaymnPost", "Feed": "PlaymnFeed", "Notifications": "PlaymnNotifList",
               "Find match": "PlaymnInGame", "Join server": "PlaymnServer", "Register": "PlaymnEvents", "Watch": "PlaymnEvents"},
}
PAGE_NAV = {("PlaymnSetup", "Back"): "PlaymnHome", ("PlaymnPlugin", "Back"): "PlaymnSetup",
            ("PlaymnHome", "Features"): None}
current = None

# The Playmn ID settings menu is drawn as plain spans; make each item a link (no visual change).
SETTINGS_PAGES = {"PlaymnEditProfile", "PlaymnSecurity", "PlaymnSkin", "PlaymnConnected", "PlaymnIdentity"}
SETTINGS_NAV = {"Profile": "PlaymnEditProfile", "Game profiles": "PlaymnLinkGame", "Skin": "PlaymnSkin",
                "Login & security": "PlaymnSecurity", "Connected apps": "PlaymnConnected",
                "Notifications": "PlaymnNotifs", "Account standing": "PlaymnTrust"}
SETTINGS_STYLE = 'height: 38px; padding: 0 12px; border-radius: 10px; display: flex; align-items: center; font-size: 14px; background:'

def link_text(node):
    if isinstance(node, str): return node
    if node.tag == "svg": return ""
    return "".join(link_text(k) for k in node.kids)

def nav_target(node):
    text = re.sub(r"\s+", " ", link_text(node)).strip()
    key = (current, text)
    if key in PAGE_NAV: return PAGE_NAV[key]
    return NAV.get(group(current), {}).get(text)

def fix_url(v):
    def rep(m):
        used_blobs.add(m.group(1)); return f"/blob/{m.group(1)}.{blob_ext.get(m.group(1), 'png')}"
    return re.sub(r"/_blob/([0-9a-f]{32})", rep, v)

def emit(node, in_svg):
    global uses_link
    if isinstance(node, str):
        t = re.sub(r"\s+", " ", node)
        if t == " " and in_svg: return ""
        return "{" + json.dumps(t, ensure_ascii=False) + "}" if t else ""
    tag = SVG_TAGS.get(node.tag, node.tag)
    svg = in_svg or tag == "svg"
    props = []
    attrs = {}
    for k, v in node.attrs:  # browsers keep the first of duplicate attributes
        attrs.setdefault(k, v)
    if tag == "span" and current in SETTINGS_PAGES and attrs.get("style", "").startswith(SETTINGS_STYLE):
        target = SETTINGS_NAV.get(re.sub(r"\s+", " ", link_text(node)).strip())
        if target in routes:
            tag = "Link"; uses_link = True
            attrs["to"] = routes[target]
            attrs["style"] = attrs["style"] + "; text-decoration: none"
    if tag == "a" and attrs.get("href") == "#":
        target = nav_target(node)
        if target and target.startswith("/"):  # a plain app address, e.g. /logins
            tag = "Link"; uses_link = True
            attrs["to"] = target; del attrs["href"]
        elif target and target in routes and target != current:
            attrs["href"] = target + ".dc.html"
    if tag == "a" and attrs.get("href", "").split("#")[0].endswith(".dc.html"):
        target = attrs["href"].split("#")[0][:-8]
        if target in routes:
            tag = "Link"; uses_link = True
            attrs["to"] = routes[target]; del attrs["href"]
    for k, v in attrs.items():
        if k == "style":
            if v and v.strip(): props.append("style=" + style_obj(fix_url(v)))
            continue
        if k.startswith("on"): continue
        key = ATTR.get(k, k)
        if key in ("defaultValue", "defaultChecked") and tag not in ("input", "textarea", "select"):
            key = k
        if not (k.startswith("aria-") or k.startswith("data-")):
            key = camel(key) if svg or "-" in key or ":" in key else key
        if v is None:
            props.append(f"{key}" if k in BOOL or key in ("defaultChecked",) else f'{key}=""'); continue
        v = fix_url(v)
        props.append(f"{key}={json.dumps(v, ensure_ascii=False)}" if '"' not in v and "\\" not in v and "\n" not in v else f"{key}={{{json.dumps(v, ensure_ascii=False)}}}")
    open_ = "<" + tag + ("" if not props else " " + " ".join(props))
    if tag in VOID or (not node.kids and tag != "textarea"):
        return open_ + " />"
    if tag == "textarea":
        txt = "".join(k for k in node.kids if isinstance(k, str))
        return open_ + (f" defaultValue={json.dumps(txt)}" if txt else "") + " />"
    inner = "".join(emit(k, svg) for k in node.kids)
    return f"{open_}>{inner}</{tag}>"

os.makedirs(os.path.join(ROOT, "src/pages"), exist_ok=True)
os.makedirs(os.path.join(ROOT, "public/blob"), exist_ok=True)
canvas = json.load(open(os.path.join(SRC, "canvas.json")))
titles = {}
for name in names:
    current = name
    raw = open(os.path.join(SRC, name + ".dc.html"), encoding="utf-8").read()
    # Command placeholders like "/msg <player> <text>" are meant as literal text, not tags.
    raw = re.sub(r"<(player|name|text)>", r"&lt;\1&gt;", raw)
    p = Parser(); p.feed(raw)
    css = "".join(p.helmet_css)
    m = re.search(r"body\{([^}]*)\}", css); body = m.group(1) if m else "margin:0"
    m = re.search(r"(?<![:\w])a\{color:([^}]*)\}", css); a = m.group(1) if m else "#60A5FA"
    m = re.search(r"a:hover\{color:([^}]*)\}", css); ah = m.group(1) if m else a
    uses_link = False
    body_jsx = "".join(emit(k, False) for k in p.root.kids)
    page_css = f"body{{{body}}} a{{color:{a}}} a:hover{{color:{ah}}} button{{font-family:inherit}}"
    comp = re.sub(r"\W", "", name)
    src = ("// Generated from the design board " + name + ".dc.html by scripts/convert-design.py. Do not edit by hand.\n"
           + ('import { Link } from "react-router-dom";\n' if uses_link else "")
           + f"\nexport default function {comp}() {{\n  return (\n    <>\n      <style>{{{json.dumps(page_css)}}}</style>\n      {body_jsx}\n    </>\n  );\n}}\n")
    if name in GROUP_OF:
        g = SIDEBAR_GROUPS[GROUP_OF[name]]
        frame, menu, src = split_sidebar(src, g["nav"])
        if name == g["rep"]:
            g["frame"], g["menu"], g["route"] = frame, menu, routes[name]
        if "<Link" not in src:
            src = src.replace('import { Link } from "react-router-dom";\n', "")
    elif name in NETWORK or name in OWNER:
        src = strip_network_frame(src) if name in NETWORK else strip_owner_frame(src)
        if "<Link" not in src:  # only the import is left
            src = src.replace('import { Link } from "react-router-dom";\n', "")
    open(os.path.join(ROOT, "src/pages", comp + ".tsx"), "w", encoding="utf-8").write(src)
    titles[name] = canvas["boards"].get(name + ".dc.html", {}).get("title") or name

for b in used_blobs:
    ext = blob_ext.get(b)
    if ext: shutil.copy(os.path.join(BLOBS, f"{b}.{ext}"), os.path.join(ROOT, "public/blob", f"{b}.{ext}"))
    else: print("missing blob", b)

def make_layout(gname, g):
    """Turn the representative page's menu into a layout with highlighting NavLinks."""
    menu, here = g["menu"], g["route"]
    links = list(re.finditer(r'<Link style=\{\{(.*?)\}\} to="([^"]+)">(.*?)</Link>', menu))
    others = [m.group(1) for m in links if m.group(2) != here]
    inactive = max(set(others), key=others.count) if others else None
    # The active item is the link to this page that is styled like the other menu items
    # (the logo link can point to the same page but looks different).
    keys = lambda st: [k.split(":")[0].strip() for k in st.split(", ")]
    here_links = [m.group(1) for m in links if m.group(2) == here]
    active = next((st for st in here_links if inactive and keys(st) == keys(inactive)), here_links[-1] if here_links else None)
    paths = [m.group(2) for m in links]
    def nav(m):
        style, to, inner = m.group(1), m.group(2), m.group(3)
        if active is None or style not in (active, inactive):
            return m.group(0)
        # Icons follow the link colour.
        inner = re.sub(r'fill="#(?:EDEDEF|8E8E96|FFFFFF|FFF)" style=\{\{color: "#(?:EDEDEF|8E8E96|FFFFFF|FFF)", flex: "none"\}\}', 'fill="currentColor" style={{flex: "none"}}', inner)
        end = " end" if any(p != to and p.startswith(to + "/") for p in paths) else ""
        return '<NavLink%s to="%s" style={({ isActive }) => (isActive ? {%s} : {%s})}>%s</NavLink>' % (end, to, active, inactive, inner)
    menu = re.sub(r'<Link style=\{\{(.*?)\}\} to="([^"]+)">(.*?)</Link>', nav, menu)
    menu = menu.replace("<" + g["nav"] + " ", "<" + g["nav"] + ' className="side-menu" ', 1)
    # Phones: the ☰ button that turns the sidebar into a drawer (components/phone-menu.tsx).
    menu = re.sub(r'(<' + g["nav"] + r' className="side-menu"[^>]*?(?:\}\}|")>)', r'\1<PhoneMenu />', menu, count=1)
    frame = re.sub(r'minHeight: "\d+px"', 'minHeight: "100vh"', g["frame"])
    imports = "Link, NavLink, Outlet, useLocation" if "<Link" in menu else "NavLink, Outlet, useLocation"
    src = f"""// Generated by scripts/convert-design.py from the design board {g['rep']}.dc.html. Do not edit by hand.
import {{ useEffect }} from "react";
import {{ {imports} }} from "react-router-dom";
import {{ PhoneMenu }} from "../../components/phone-menu";

export default function {gname}Layout() {{
  const {{ pathname }} = useLocation();
  useEffect(() => {{ window.scrollTo(0, 0); }}, [pathname]);
  return (
    <div className="side-frame" style={{{{{frame}}}}}>
      <style>{{"body{{margin:0;background:#0A0A0B}} a{{color:#60A5FA}} a:hover{{color:#93C5FD}} button{{font-family:inherit}}"}}</style>
      {menu}
      <div key={{pathname}} className="page-enter" style={{{{flex: "1", minWidth: "0", display: "flex", flexDirection: "column"}}}}><Outlet /></div>
    </div>
  );
}}
"""
    os.makedirs(os.path.join(ROOT, "src/layouts/generated"), exist_ok=True)
    open(os.path.join(ROOT, "src/layouts/generated", gname + "Layout.tsx"), "w").write(src)
    return active is not None

for gname, g in SIDEBAR_GROUPS.items():
    if "menu" in g and not make_layout(gname, g):
        print("warning: no active menu item found for", gname)

order = [o[:-8] for o in canvas["order"] if o[:-8] in routes]
lines = ["// Generated by scripts/convert-design.py. Do not edit by hand.", 'import { lazy } from "react";', "",
         "export const routes = ["]
for n in order:
    comp = re.sub(r"\W", "", n)
    # A hand-maintained screen (with behaviour) in src/screens/ takes over from the generated page.
    folder = "screens" if os.path.exists(os.path.join(ROOT, "src/screens", comp + ".tsx")) else "pages"
    lines.append(f'  {{ path: {json.dumps(routes[n])}, title: {json.dumps(titles[n])}, Page: lazy(() => import("./{folder}/{comp}")){', layout: "network"' if n in NETWORK else ', layout: "owner"' if n in OWNER else f', layout: "{GROUP_OF[n]}"' if n in GROUP_OF else ''} }},')
lines.append("];\n")
open(os.path.join(ROOT, "src/routes.ts"), "w").write("\n".join(lines))
print(len(names), "pages,", len(used_blobs), "images")
