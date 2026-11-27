"""Tiny helper for editing generated JSX: find elements and their direct children by offsets."""
import re
TAG = re.compile(r'<(/?)([A-Za-z][\w.]*)((?:[^>"\']|"[^"]*"|\'[^\']*\'|\{\{[^}]*\}\}|\{[^{}]*\})*?)(/?)>')

def children(s, start):
    """Direct child elements of the element whose opening tag starts at `start`: list of (start, end, tag)."""
    m = TAG.match(s, start)
    depth, i, out, cur = 0, m.end(), [], None
    while True:
        t = TAG.search(s, i)
        if t.group(1):  # closing
            if depth == 0: return out
            depth -= 1
            if depth == 0: out.append((cur, t.end(), s[cur:cur + 30]))
        elif t.group(4):  # self-closing
            if depth == 0: out.append((t.start(), t.end(), t.group(2)))
        else:
            if depth == 0: cur = t.start()
            depth += 1
        i = t.end()
