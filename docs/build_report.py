"""Build the A4 submission with python docs/build_report.py (requires reportlab).
The commentary describes the December 2026 run. Review it if measurements change.
"""
import json
from pathlib import Path
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

root = Path(__file__).resolve().parent
runs = json.loads((root / 'validation.json').read_text())['results']
example = json.loads((root / 'example/report.json').read_text())
names = ['Naive matrix', 'Blocked matrix', 'Linked list', 'BFS', 'Quicksort']
data = [runs[k] for k in ('matmul_naive', 'matmul_blocked', 'linked_list', 'bfs', 'qsort')]
W, H = A4
L, R = 64, W - 64
width = R - L
blue, ink, muted = '#182FA4', '#171A23', '#475475'
pale, line = '#EFF2FF', '#B7C1E4'
roman, bold, italic = 'Times-Roman', 'Times-Bold', 'Times-Italic'
c = Canvas(str(root / 'final-report.pdf'), pagesize=A4)
c.setTitle('Cache/Memory Performance Analysis Tool | Final Project Report')
c.setAuthor('Muhammad Ahmad Amin, Hassan Jamal and Suleman Asghar')


def text(x, y, s, size=11, font=roman, color=ink, align='left'):
    c.setFont(font, size)
    c.setFillColor(HexColor(color))
    {'left': c.drawString, 'right': c.drawRightString, 'center': c.drawCentredString}[align](x, H-y, s)


def rule(y, color=line, weight=.55, left=L, right=R):
    c.setStrokeColor(HexColor(color))
    c.setLineWidth(weight)
    c.line(left, H-y, right, H-y)


def rect(x, y, w, h, color):
    c.setFillColor(HexColor(color))
    c.rect(x, H-y-h, w, h, stroke=0, fill=1)


def center(y, s, *args):
    text(W/2, y, s, *args, align='center')


def page(n, title):
    c.showPage()
    c.bookmarkPage(str(n))
    c.addOutlineEntry(title, str(n))
    text(L, 42, 'NUST     /     DEPARTMENT OF COMPUTER SCIENCE', 9, bold, blue)
    text(R, 42, 'Computer Architecture', 10, italic, muted, 'right')
    rule(52, blue, .8)
    text(L, 86, title, 21, bold, blue)
    rule(783)
    text(L, 801, 'Cache/Memory Performance Analysis Tool', 10, italic, muted)
    text(R, 801, f'{n}   /   6', 10, bold, blue, 'right')


def para(y, s, size=11.6, leading=15.6):
    p = Paragraph(s, ParagraphStyle('body', fontName=roman, fontSize=size,
                  textColor=HexColor(ink), leading=leading))
    _, h = p.wrap(width, H)
    p.drawOn(c, L, H-y-h)
    return y+h


def sub(y, s):
    text(L, y+13, s, 13.5, bold, blue)
    return y+21


def table(y, rows, widths, h=23, left=L, size=10.8, leftcols=1):
    total = sum(widths)
    rect(left, y, total, h, pale)
    rule(y, blue, .9, left, left+total)
    for i, row in enumerate(rows):
        x = left
        for j, (s, w) in enumerate(zip(row, widths)):
            font = bold if not i else roman
            assert c.stringWidth(s, font, size) <= w-12, s
            text(x+7 if j < leftcols else x+w-7, y+h/2+size*.33, s, size, font,
                 blue if not i else ink, 'left' if j < leftcols else 'right')
            x += w
        y += h
        rule(y, line, .45, left, x)
    rule(y, blue, .75, left, x)
    return y


def finish(y):
    print(c.getPageNumber(), round(y))
    assert y < 775


center(115, 'National University of Sciences and Technology (NUST)', 15, bold)
center(137, 'Department of Computer Science', 12)
center(201, 'C O M P U T E R    A R C H I T E C T U R E', 9, bold, blue)
rule(221, ink, 1.3)
center(264, 'Final Project Report', 27, bold)
center(311, 'Cache/Memory Performance', 21, bold, blue)
center(338, 'Analysis Tool', 21, bold, blue)
center(369, 'A Lightweight Mini-Cachegrind for Exposing Memory Bottlenecks', 12, italic)
rule(390, ink, 1.3)
center(436, 'December 2026', 13)
center(516, 'Group Members', 13, bold)
table(534, [['S. #', 'Name', 'CMS ID'], ['1', 'Muhammad Ahmad Amin', '502217'],
            ['2', 'Hassan Jamal', '519530'], ['3', 'Suleman Asghar', '519964']],
      [45, 179, 76], 26, W/2-150, 11.5, 2)

page(2, '1. Introduction and objectives')
y = sub(109, 'Abstract')
y = para(y, 'Two implementations of the same matrix product produced very different memory traffic. The blocked version issued <b>53.5% more data accesses</b> yet incurred <b>84.9% fewer L1 data misses</b>. To explain this result, we built <i>memprof</i>, a profiler that records a compiled program with Intel Pin and replays its trace through a configurable processor model.')
y = para(y+9, 'We evaluated five C++ benchmarks. With matched first-level cache settings, the largest absolute difference between memprof and Cachegrind was <b>0.290 percentage points</b>. The comparison covers instruction and data miss rates. Cycle estimates describe the model and cannot establish elapsed-time speedup.')
y = sub(y+19, '1.1   Problem statement')
y = para(y, 'A program can spend time waiting for a cache line, translating a virtual address or recovering from an incorrect branch prediction. A single execution time cannot distinguish these causes. Our aim was to identify the expensive operations, locate them in the source and test a specific change without requiring hardware performance counters.')
y = sub(y+19, '1.2   Questions addressed')
y = table(y+3, [['Question', 'Evidence in this report'], ['Which lines account for misses?', 'Ranked source locations in the matrix kernel (p. 4)'],
  ['Would a different layout help?', 'Column traversal and tiled traversal (p. 4)'],
  ['How closely do the models agree?', 'Five matched Cachegrind comparisons (p. 5)'],
  ['Where do stall cycles accumulate?', 'Cache, translation and branch costs (p. 6)']],
  [188, width-188], 26, leftcols=2)
y = sub(y+19, '1.3   Scope of the experiment')
y = para(y, 'The default run follows the main executable. The comparison run includes libraries so both profilers observe a similar workload. A recorded trace can answer questions about replacement policy, cache capacity and associativity. Changing the program itself requires a fresh recording because it changes the sequence of addresses.')
y = para(y+10, '<b>Reading the results.</b> Each cache reports misses divided by accesses to that level. A high L3 miss rate may represent very few requests when L1 and L2 already serve most accesses. We therefore report counts alongside rates.')
finish(y)

page(3, '2. System architecture')
y = para(109, 'The command-line tool accepts a compiled executable and its arguments. The web workspace also accepts C++ source. Both routes feed a common simulator and reporting pipeline.')
y += 19
for i, row in enumerate([
    ['C/C++ executable with debug information'],
    ['Intel Pin captures instructions, memory operands and branch outcomes'],
    ['Binary trace   /   16 bytes per compact record'],
    ['C++17 simulator'],
    ['L1I, L1D, L2 and L3', 'ITLB and DTLB', 'Branch predictor'],
    ['ELF and DWARF source attribution'],
    ['Ranked report', 'Matplotlib charts', 'Interactive replay']]):
    w = (width-20-8*(len(row)-1))/len(row)
    for j, s in enumerate(row):
        x = L+10+j*(w+8)
        c.setStrokeColor(HexColor(blue))
        c.setFillColor(HexColor(pale if len(row)==1 else '#FFFFFF'))
        c.setLineWidth(.65)
        c.roundRect(x, H-y-25, w, 25, 3, fill=1, stroke=1)
        text(x+w/2, y+16, s, 10.8, bold if len(row)==1 else roman, ink, 'center')
    if i < 6:
        x, v = W/2, H-y-25
        c.line(x, v, x, v-12)
        c.line(x-2.5, v-8, x, v-12)
        c.line(x+2.5, v-8, x, v-12)
    y += 38
center(y+3, 'Figure 1. From program execution to a source-level explanation of each miss.', 10.5, italic, muted)
y = sub(y+23, '2.1   Capture and replay')
y = para(y, 'The Pintool records the instruction pointer, operand address, size and flags. Compact records store 48-bit addresses. Extended records retain full addresses, larger operands and thread identifiers. An instruction limit bounds capture time. The reporter marks truncated traces and excludes them from variant comparisons.')
y = sub(y+14, '2.2   Configurable hardware model')
y = table(y+2, [['Component', 'Default configuration', 'Alternative to test'],
 ['L1 instruction and data', '32 KiB each, 8-way', 'Capacity and associativity'],
 ['Unified L2 and L3', '256 KiB, 8-way / 2 MiB, 16-way', 'LRU or FIFO eviction'],
 ['Instruction and data TLB', '64 entries each', 'Number of entries'],
 ['Direction predictor', 'Gshare, 4,096 entries', 'Bimodal prediction']],
 [130,170,width-300], 21, size=10.4, leftcols=3)
y = para(y+13, '<b>Source mapping.</b> The reporter uses ELF symbols for function names and DWARF information for file and line numbers. Optimisation can map several instructions to one line. Missing debug information limits attribution even when aggregate counters remain available.')
finish(y)

page(4, '3. Case study: matrix multiplication')
y = para(109, 'Both programs multiply two 64 × 64 matrices of doubles. The naive kernel walks down a column of B. The blocked kernel visits 16 × 16 tiles and moves across a row of B in its innermost loop. This changes which bytes the processor uses before it evicts a cache line.')
for k, title in enumerate(['Naive: fixed column', 'Blocked: adjacent columns']):
    x = W/2 + (k-.5)*230
    text(x, y+25, title, 11.5, bold, blue, 'center')
    for i in range(6):
        for j in range(8):
            active = (i==1 if k else j==1)
            rect(x-78+20*j, y+36+12*i, 18, 10, blue if active else '#DEE4F7')
    text(x, y+125, ['512 bytes between reads', '8 bytes between reads'][k], 11, italic, ink, 'center')
center(y+151, 'Figure 2. Highlighted cells show consecutive reads of B in a small part of the matrix.', 10.5, italic, muted)
y = sub(y+171, '3.1   Locating the source of the misses')
y = para(y, 'In the saved source profile, <b>main</b> accounts for 27,255 of 27,269 L1 data misses. Line 15 alone accounts for 88.6% of the total. The expression reads both matrices, so the line count alone cannot isolate the cost of B. The access pattern suggests a change we can test.')
rows = [['Line', 'Operation', 'L1D misses', 'L2 misses', 'L3 misses', 'Stall cycles']]
for n, op in [('15','Multiply and add'), ('17','Store result'), ('7','Initialise A'), ('8','Initialise B')]:
    a = example['line_stats'][n]
    rows.append([n, op]+[f'{a[key]:,}' for key in ('l1d_misses','l2_misses','l3_misses','stalls')])
y = table(y+11, rows, [40,120,76,70,70,width-376], 21, leftcols=2)
text(L, y+15, 'Table 1. Highest estimated costs in matmul_naive.cpp, from the saved single-program report.', 10, italic, muted)
y = sub(y+31, '3.2   Testing the change')
y = para(y, 'A 64-byte line holds eight doubles. For the naive loop, each step advances 64 doubles, or eight whole lines. With blocking, three 16 × 16 tiles occupy about 6 KiB together and can fit inside the 32 KiB L1 data cache. The inner loop can use adjacent values from the same line.')
rows = [['Kernel', 'L1D accesses', 'L1D misses', 'Miss rate', 'Total stall cycles']]
for name, r in zip(['Naive','Blocked'], data):
    a = r['default']['caches']['l1d']
    rows.append([name, f"{a['accesses']:,}", f"{a['misses']:,}", f"{a['miss_rate']:.2f}%", f"{sum(r['default']['stalls'].values()):,}"])
y = table(y+10, rows, [75,100,90,78,width-343], 21)
y = para(y+11, '<b>Result.</b> The default validation run estimates 296,798 fewer stall cycles (44.6%). Both tiling and loop order changed, so this comparison measures their combined effect.')
finish(y)

page(5, '4. Experimental validation')
y = sub(108, '4.1   Hand-checked trace')
y = para(y, 'We replayed six reads against a cold cache with 64-byte lines. Offsets 0 and 4 share a line. The first access to each of the three distinct lines misses. Each later access finds a resident line. The simulator reproduced all three hits and all three misses.')
y = table(y+10, [['Read order','1','2','3','4','5','6'],['Byte offset','0','4','64','0','128','64'],
                  ['Expected outcome','Miss','Hit','Miss','Hit','Miss','Hit']], [125]+[(width-125)/6]*6, 21)
y = sub(y+18, '4.2   Cross-check against Cachegrind')
y = para(y, 'We compiled the benchmarks with g++ 15.2.0 and used Valgrind 3.26.0 as the reference. Both tools included libraries. We matched the host’s 32 KiB, 8-way instruction cache and 48 KiB, 12-way data cache with 64-byte lines. Each absolute miss-rate difference had to stay within <b>0.5 percentage points</b>.')
rows = [['Benchmark', 'D1 (%)','CG D1','Gap (pp)','I1 (%)','CG I1','Gap (pp)']]
for name, run in zip(names,data):
    rows.append([name]+[f'{run[level][key]:.3f}' for level in ('l1d','l1i') for key in ('memprof','cachegrind','error_pp')])
y = table(y+12, rows, [107]+[(width-107)/6]*6, 22, size=10.5)
y = para(y+8, '<i>Table 2. D1 and I1 are memprof data and instruction miss rates. CG denotes Cachegrind rates in percent. Gaps use unrounded rates. A displayed 0.000 can represent a small nonzero difference.</i>',10.4,13)
y = sub(y+18, '4.3   Absolute difference in L1 data miss rate')
x0 = L+99
for i,(name,run) in enumerate(zip(names,data)):
    value = run['l1d']['error_pp']
    v = y+12+i*19
    text(L,v,name,10.6)
    w = (width-155)*value/.5
    rect(x0,v-8,w,8,blue)
    text(x0+w+6,v,f'{value:.3f}',10,bold,blue)
x = R-56
c.setStrokeColor(HexColor(muted))
c.line(x,H-y,x,H-y-94)
text(x+5,y+11,'0.500',10,bold,muted)
text(x+5,y+24,'limit',10,italic,muted)
y = para(y+105, '<b>All five benchmarks passed.</b> The linked list produced the largest data gap, 0.290 points. The tools can count split accesses and read-modify-write operands differently. These checks cover L1 rates only. They leave lower-level caches, translation costs and prediction penalties unverified against Cachegrind.')
finish(y)

page(6, '5. Discussion and conclusion')
y = sub(109, '5.1   What explains the estimated stalls?')
y = para(y, 'The default model adds cache, address translation and branch penalties. The table separates those costs for the main executable. Results here differ from the library-inclusive comparison on page 5 because the trace scope and L1 data cache geometry differ.')
rows = [['Benchmark','L1D miss rate','Cache cycles','TLB cycles','Branch cycles']]
for name,run in zip(names,data):
    a = run['default']
    rows.append([name,f"{a['caches']['l1d']['miss_rate']:.2f}%"]+[f"{a['stalls'][k]:,}" for k in ('cache','tlb','branch')])
y = table(y+12, rows, [104,89,92,85,width-370],19)
y = para(y+14, '<b>Linked list.</b> The highest L1 data miss rate (29.44%) coincided with the largest translation penalty. A useful follow-up would store nodes contiguously, preserve traversal order and compare both the L1 data and DTLB miss counts.')
y = para(y+9, '<b>Quicksort.</b> Only 0.25% of data accesses missed L1, yet the predictor missed 34,011 of 116,673 conditional branches. Branches account for 88.7% of the estimated stall cycles. Testing a different partition routine would target the dominant cost more directly than increasing cache size.')
y = sub(y+17, '5.2   Reproducing the study')
y = para(y, 'From the repository root, follow the Linux setup in README.md, build the Pin tool and simulator, and compile with debug symbols. These commands compare the kernels and repeat validation.')
y += 10
rect(L,y,width,82,pale)
for i,cmd in enumerate(['g++ -O2 -g backend/benchmarks/matmul_naive.cpp -o /tmp/naive',
                        'g++ -O2 -g backend/benchmarks/matmul_blocked.cpp -o /tmp/blocked',
                        './memprof /tmp/naive --compare /tmp/blocked -o comparison.html',
                        'python3 -m backend.validate']):
    text(L+12,y+18+i*16,cmd,10,'Courier',ink)
y = sub(y+100, '5.3   Conclusion')
y = para(y, 'The largest source of misses in the matrix kernel was the multiply-and-add line. Changing its traversal reduced misses even as the program made more accesses. Quicksort showed why a cache-only diagnosis can be misleading. To establish the actual speedup, the next experiment should check every output element and time repeated executions outside Pin.')
rule(y+16)
y = para(y+25, '<b>Data sources.</b> Tables 1 and 2 use docs/example/report.json and docs/validation.json respectively. The latter also supplies the default-run totals. These are separate captures, so individual counts can vary. The full comparison settings and pass criteria appear in docs/validation.md.',10.3,13)
finish(y)
c.save()
