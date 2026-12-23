"""Portable Markdown, self-contained HTML and headless Matplotlib exports."""
import base64
from html import escape
import io
import json
from pathlib import Path


def charts(data):
    from matplotlib.figure import Figure
    from matplotlib.backends.backend_agg import FigureCanvasAgg
    import numpy as np

    summary = data["summary"]
    for title, values in [
        ("Cache and TLB miss rates (%)", {k.upper():v["miss_rate"] for k,v in summary["caches"].items()}),
        ("Estimated stall cycles", summary["stalls"]),
        ("L1D misses by set", None),
    ]:
        fig = Figure(figsize=(8,3), layout="constrained")
        FigureCanvasAgg(fig)
        ax = fig.subplots()
        ax.set_title(title, loc="left", color="#174865", pad=14)
        if values:
            bars = ax.bar(values.keys(), values.values(),color="#087569")
            ax.bar_label(bars, padding=3, fmt=lambda x:f"{x:,.2f}" if "%" in title else f"{x:,.0f}")
            ax.margins(y=.22)
            ax.spines[["right","top"]].set_visible(False)
        else:
            sets = np.asarray(data["l1d_set_misses"],dtype=float)
            width = min(32,len(sets))
            grid = np.pad(sets,(0,(-len(sets))%width),constant_values=np.nan).reshape(-1,width)
            image = ax.imshow(grid,aspect="auto",cmap="YlGnBu",interpolation="nearest")
            fig.colorbar(image,ax=ax)
            ax.set_xlabel("Set offset")
            ax.set_ylabel("First set in row")
            ticks = np.arange(0,len(grid),max(1,len(grid)//5))
            ax.set_yticks(ticks, ticks*width)
        buf = io.BytesIO()
        fig.savefig(buf,format="png",dpi=130)
        yield title,buf.getvalue()


def render(data, html, images):
    def clean(value):
        value = escape(str(value)).replace("\n"," ")
        return value if html else value.replace("|","&#124;").replace("`","&#96;")

    parts = []
    def heading(title, level=2):
        parts.append(f"<h{level}>{clean(title)}</h{level}>" if html else "#"*level+" "+clean(title))
    def paragraph(text):
        parts.append("<p>"+clean(text)+"</p>" if html else clean(text))
    def table(headers, rows):
        lines = []
        for i,row in enumerate([headers,*rows]):
            if html:
                tag="th" if i==0 else "td"
                lines.append("<tr>"+"".join(f"<{tag}>{clean(x)}</{tag}>" for x in row)+"</tr>")
            else:
                lines.append("|"+"|".join(map(clean,row))+"|")
                if not i:
                    lines.append("|"+"---|"*len(row))
        parts.append(("<table>" if html else "")+"\n".join(lines)+("</table>" if html else ""))

    if html:
        parts.append('<!doctype html><meta charset="utf-8"><title>memprof analysis</title>'
                     '<style>body{font:16px/1.5 system-ui;color:#174865;margin:4% auto;max-width:1040px;padding:1rem}'
                     'table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:.45em;text-align:left;'
                     'border-bottom:1px solid #acc}th,h2{color:#087569}img{max-width:100%}td{overflow-wrap:anywhere}'
                     'tr,img{break-inside:avoid}</style>')
    heading("memprof / "+data["program"],1)
    s=data["summary"]
    paragraph(f"{data['scope']} · {s['total_records']:,} records · {data['record_bytes']} bytes per record")
    if data["truncated"]:
        paragraph("Capture stopped at the instruction cap. All metrics describe a prefix.")
    heading("Hardware and capture settings")
    table(["Parameter","Setting"],data["config"].items())
    heading("Cache and translation")
    table(["Level","Accesses","Hits","Misses","Miss %","Writebacks"],
          ([k.upper(),v["accesses"],v["hits"],v["misses"],v["miss_rate"],v["writebacks"]]
           for k,v in s["caches"].items()))
    heading("Conditional branches")
    table(list(s["branch"]),[list(s["branch"].values())])
    if data.get("transfers") is not None:
        paragraph(f"Unconditional transfers excluded from direction accuracy: {data['transfers']:,}")
    heading("Estimated stall cycles")
    paragraph("The model adds cache, translation and prediction penalties. These estimates do not measure wall time.")
    table(list(s["stalls"]),[list(s["stalls"].values())])
    if data.get("comparisons"):
        heading("Alternatives ranked by estimated stall savings")
        paragraph("Negative savings mean extra stalls. Check that all programs compute the same result.")
        table(["Program","L1D miss %","Stalls","Cycles saved"],
              [[data["program"],s["caches"]["l1d"]["miss_rate"],sum(s["stalls"].values()),0]]+
              [[v["program"],v["miss_rate"],v["stalls"],v["saved"]] for v in data["comparisons"]])
    for title,src in images:
        parts.append(f'<img alt="{title}" src="{src}">' if html else f"![{title}]({src})")
    lines=sorted(data["line_stats"].values(),key=lambda x:-x["stalls"])
    for label,items in (("Functions",data["hotspots"]),("Source lines",lines[:10])):
        heading(label+" ranked by stall cycles")
        if not items:
            paragraph("No mapping available. Build with -g and keep symbols.")
            continue
        def row(x):
            name=x["function"]
            if "line" in x:
                name=f"{x['file']}:{x['line']} / {name}"
            return [name,*[x[k] for k in ("l1d_misses","l2_misses","l3_misses","dtlb_misses","branch_mispredicts","stalls")]]
        table(["Location","L1D misses","L2 misses","L3 misses","DTLB misses","Wrong branches","Cycles"],map(row,items))
    heading("Changes to test")
    hints=[x for x in lines if x.get("hint")]
    if not hints:
        paragraph("No line met a suggestion threshold.")
    for x in hints[:10]:
        paragraph(f"{x['file']}:{x['line']} — {x['hint']}")
    paragraph("Only the executable contributes source locations. Reprofile after each change to verify any benefit.")
    return "\n\n".join(parts)+"\n"


def export(data, paths):
    pictures=None
    for path in paths:
        path=Path(path)
        path.parent.mkdir(parents=True,exist_ok=True)
        if path.suffix==".json":
            path.write_text(json.dumps(data,indent=2)+"\n",encoding="utf8")
            continue
        if pictures is None:
            pictures=list(charts(data))
        html=path.suffix==".html"
        images=[]
        for i,(title,png) in enumerate(pictures):
            if html:
                src="data:image/png;base64,"+base64.b64encode(png).decode()
            else:
                from urllib.parse import quote
                folder=path.parent/(path.stem+"_charts")
                folder.mkdir(exist_ok=True)
                image=folder/f"chart-{i+1}.png"
                image.write_bytes(png)
                src=quote(image.relative_to(path.parent).as_posix())
            images.append((title,src))
        path.write_text(render(data,html,images),encoding="utf8")
