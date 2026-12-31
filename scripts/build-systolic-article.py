#!/usr/bin/env python3
"""Rebuild the standalone HTML using only Python's standard library."""
from pathlib import Path
import html, json, re
base = Path(__file__).resolve().parent
site_mode = base.name == 'scripts'
root = base.parent/'public/interactive/systolic-finance' if site_mode else base
sources = base/'systolic-finance' if site_mode else base
md = (root/'article.md').read_text()
def inline(s):
    s=html.escape(s)
    s=re.sub(r'\[([^\]]+)\]\((https?://[^)]+)\)',r'<a href="\2">\1</a>',s)
    s=re.sub(r'`([^`]+)`',r'<code>\1</code>',s)
    s=re.sub(r'\*\*([^*]+)\*\*',r'<strong>\1</strong>',s)
    return re.sub(r'\*([^*]+)\*',r'<em>\1</em>',s)
lines=md.splitlines(); out=[]; toc=[]; i=0
# Title, subtitle and byline appear in the custom header.
while i<len(lines):
    line=lines[i]
    if i<6 or not line.strip(): i+=1; continue
    if line.startswith('```'):
        code=[]; i+=1
        while i<len(lines) and not lines[i].startswith('```'): code.append(lines[i]); i+=1
        out.append('<pre><code>'+html.escape('\n'.join(code))+'</code></pre>');i+=1;continue
    match=re.match(r'<!-- exhibit:(\w+) -->',line)
    if match:
        ident=match[1];out.append(f'<section class="systolic-exhibit exhibit" id="{ident}" aria-label="Interactive {ident} exhibit"></section>');i+=1;continue
    if line.startswith('## '):
        title=line[3:];ident='section-'+str(len(toc));toc.append((ident,title))
        out.append(f'<h2 id="{ident}">{inline(title)}</h2>');i+=1;continue
    if line.startswith('|'):
        rows=[]
        while i<len(lines) and lines[i].startswith('|'):
            if not re.fullmatch(r'[|\s:-]+',lines[i]): rows.append([inline(x.strip()) for x in lines[i].strip('|').split('|')])
            i+=1
        out.append('<div class="table-scroll"><table><thead><tr>'+''.join('<th scope="col">'+x+'</th>' for x in rows[0])+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+x+'</td>' for x in row)+'</tr>' for row in rows[1:])+'</tbody></table></div>');continue
    if line.startswith('- '):
        items=[]
        while i<len(lines) and lines[i].startswith('- '):items.append('<li>'+inline(lines[i][2:])+'</li>');i+=1
        out.append('<ul>'+''.join(items)+'</ul>');continue
    para=[]
    while i<len(lines) and lines[i].strip() and not lines[i].startswith(('## ','<!--','```','|','- ')):para.append(lines[i]);i+=1
    out.append('<p>'+inline(' '.join(para))+'</p>')
payload={'article.md':md,'financial-systolic.livemd':(root/'financial-systolic.livemd').read_text(),'trace':json.loads((root/'financial-trace.json').read_text())}
payload_text=json.dumps(payload,ensure_ascii=False).replace('<','\\u003c')
css=(sources/'styles.css').read_text()+'\n'+(root/'exhibits.css').read_text();js=(sources/'exhibits.source.js').read_text().replace('__PAYLOAD__',payload_text)
(root/'exhibits.js').write_text(js)
nav=''.join(f'<a href="#{ident}">{html.escape(title)}</a>' for ident,title in toc)
page=f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><link rel="canonical" href="https://thanos.github.io/articles/2026-12-30-beyond-matrix-multiplication/"><meta name="description" content="An interactive article exploring systolic financial computation, with annotated diagrams and an executable Elixir Livebook."><title>Beyond Matrix Multiplication · Scenario P&L</title><style>{css}</style></head>
<body><a class="skip" href="#article">Skip to article</a><header><div class="eyebrow">A computational field guide</div><h1>Beyond Matrix<br>Multiplication</h1><p class="subtitle">Scenario P&L with Systolic Computing</p><p class="byline">By Thanos Vassilakis · Fictional financial case study</p><button data-download="article.md">Download Markdown</button><button data-download="financial-systolic.livemd">Download Livebook</button><button data-download="financial-trace.json">Download runtime trace</button></header>
<noscript>The narrative remains readable without JavaScript. Enable JavaScript for the interactive diagrams and embedded downloads. The ZIP also contains separate Markdown, Livebook and trace files.</noscript>
<div class="layout"><nav aria-label="Article contents"><strong>In this article</strong>{nav}</nav><main id="article">{''.join(out)}</main></div>
<footer>Fixed positions. Alternative markets. Inspectable results.<br>All examples are fictional. <a href="#article">Return to article</a></footer>
<script>{js}</script></body></html>'''
(root/('standalone.html' if site_mode else 'index.html')).write_text(page)
print(f'Built index.html: {len(page.encode()):,} bytes; {len(toc)} article sections')

front = """---
title: "Beyond Matrix Multiplication: Scenario P&L with Systolic Computing"
description: "Revalue a fixed portfolio across market scenarios, inspect a systolic pipeline, and run a verified Elixir Livebook. Clear assumptions, attribution and execution trade-offs."
date: 2026-12-30
tags:
  - Elixir
  - ex_systolic
  - systolic computing
  - scenario analysis
  - financial systems
authors:
  - Thanos Vassilakis
draft: false
---

"""
body=md.split('*By Thanos Vassilakis*\n\n',1)[1]
body=re.sub(r'<!-- exhibit:(\w+) -->',lambda m:f'<section class="systolic-exhibit exhibit" id="{m[1]}" aria-label="Interactive {m[1]} exhibit"></section>',body)
links="""[Download Livebook](/interactive/systolic-finance/financial-systolic.livemd) · [Raw Markdown](/interactive/systolic-finance/article.md) · [Runtime trace](/interactive/systolic-finance/financial-trace.json) · [Standalone interactive HTML](/interactive/systolic-finance/standalone.html)

<link rel="stylesheet" href="/interactive/systolic-finance/exhibits.css">

<noscript>The narrative and downloads work without JavaScript. Enable JavaScript for the annotated SVG exhibits and playback.</noscript>

"""
native=front+links+body+'\n[Verification report](/interactive/systolic-finance/VERIFY.md)\n\n<script defer src="/interactive/systolic-finance/exhibits.js"></script>\n'
path=base.parent/'content/articles/2026-12-30-beyond-matrix-multiplication.md' if site_mode else root/'native-article.md'
path.write_text(native)
