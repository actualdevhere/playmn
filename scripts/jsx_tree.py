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



def element_end(s, start):
    """Offset just past the element whose opening tag starts at `start`."""
    m = TAG.match(s, start)
    if m.group(4):
        return m.end()
    depth, i = 1, m.end()
    while True:
        t = TAG.search(s, i)
        if t.group(1):
            depth -= 1
            if depth == 0:
                return t.end()
        elif not t.group(4):
            depth += 1
        i = t.end()


def strip_network_frame(s):
    """Remove the design's page frame and header from a network page, keeping only the page body.
    The shared NetworkLayout draws the frame and header instead. Handles both the usual
    frame > container > [header, body…] and frame > [container > header, body…]."""
    a = s.index('<div style={{width: "100%", minHeight:')
    b = element_end(s, a)

    def keep(start):
        out = []
        for x, y, _ in children(s, start):
            part = s[x:y]
            if part.startswith('<header'):
                continue
            if '<header' in part:
                out.extend(keep(x))  # a wrapper around the header: keep its other children
            else:
                out.append(part)
        return out

    out = s[:a] + ''.join(keep(a)) + s[b:]
    # The layout sets the page basics, so the design's per-page <style> goes too.
    out = re.sub(r'\n\s*<style>\{"body\{[^\n]*\}</style>', '', out, count=1)
    return out.replace('{" "}{" "}', '', 1)


def strip_owner_frame(s):
    """Keep only the <main> of an owner-dashboard page; OwnerLayout draws the frame and sidebar."""
    a = s.index('<div style={{width: "100%", minHeight:')
    b = element_end(s, a)
    main = [s[x:y] for x, y, _ in children(s, a) if s.startswith('<main', x)]
    assert len(main) == 1
    out = s[:a] + main[0] + s[b:]
    out = re.sub(r'\n\s*<style>\{"body\{[^\n]*\}</style>', '', out, count=1)
    return out.replace('{" "}{" "}', '', 1)


def split_sidebar(s, nav_tag):
    """For a page built as frame > [<nav_tag> menu, <main>…]: return (frame_style, menu_jsx, page_without_frame)."""
    a = s.index('<div style={{width: "100%", minHeight:')
    b = element_end(s, a)
    frame_style = re.match(r'<div style=\{\{(.*?)\}\}>', s[a:]).group(1)
    menu, rest = None, []
    for x, y, _ in children(s, a):
        if menu is None and s.startswith('<' + nav_tag, x):
            menu = s[x:y]
        else:
            rest.append(s[x:y])
    assert menu, 'no <%s> in frame' % nav_tag
    out = s[:a] + ''.join(rest) + s[b:]
    out = re.sub(r'\n\s*<style>\{"body\{[^\n]*\}</style>', '', out, count=1)
    return frame_style, menu, out.replace('{" "}{" "}', '', 1)
