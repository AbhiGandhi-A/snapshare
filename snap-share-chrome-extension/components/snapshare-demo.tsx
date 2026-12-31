'use client'

import AccountLink from './account-link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpRight, ArrowUp, Check, ChevronDown, CircleHelp, Copy, Crop, Eraser, Image as ImageIcon, Link2, MousePointer2, MoveUpRight, Pencil, Plus, Redo2, Share2, Sparkles, Square, Type, Undo2, X } from 'lucide-react'

type Tool = 'select' | 'rect' | 'arrow' | 'pen' | 'highlight' | 'text' | 'blur'
type Mark = { tool: Tool; points: { x: number; y: number }[]; color: string; size: number; text?: string }
const tools: { id: Tool; label: string; icon: typeof MousePointer2; key: string }[] = [
  { id: 'select', label: 'Select', icon: MousePointer2, key: 'V' }, { id: 'rect', label: 'Rectangle', icon: Square, key: 'R' },
  { id: 'arrow', label: 'Arrow', icon: MoveUpRight, key: 'A' }, { id: 'pen', label: 'Pen', icon: Pencil, key: 'P' },
  { id: 'highlight', label: 'Highlight', icon: Sparkles, key: 'H' }, { id: 'text', label: 'Text', icon: Type, key: 'T' }, { id: 'blur', label: 'Blur', icon: ImageIcon, key: 'B' },
]
const palette = ['#ff5d5d', '#f5c84c', '#57d69b', '#638bff', '#f5f7fa', '#111318']
const initialCrop = { x: 16, y: 16, w: 62, h: 64 }

export default function SnapShareDemo() {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dragRef = useRef<{ mode: 'draw' | 'move' | 'resize' | 'select'; startX: number; startY: number; base: typeof initialCrop; handle?: string } | null>(null)
  const [crop, setCrop] = useState(initialCrop)
  const [tool, setTool] = useState<Tool>('select')
  const [color, setColor] = useState(palette[3])
  const [size, setSize] = useState(3)
  const [marks, setMarks] = useState<Mark[]>([])
  const [activeMark, setActiveMark] = useState<Mark | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [toast, setToast] = useState('')
  const [shareOpen, setShareOpen] = useState(false)
  const [shareUrl, setShareUrl] = useState('')
  const [copiedLink, setCopiedLink] = useState(false)
  const [textPrompt, setTextPrompt] = useState<{ x: number; y: number } | null>(null)
  const [textValue, setTextValue] = useState('')
  const [saved, setSaved] = useState(false)
  const [captureActive, setCaptureActive] = useState(true)

  const stagePoint = useCallback((event: React.PointerEvent) => {
    const rect = stageRef.current!.getBoundingClientRect()
    return { x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 }
  }, [])
  const drawCanvas = useCallback((all: Mark[]) => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    const rect = stage.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(rect.width * dpr)
    canvas.height = Math.round(rect.height * dpr)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(dpr, dpr)
    all.forEach((mark) => {
      if (!mark.points.length) return
      const p = mark.points.map((point) => ({ x: point.x / 100 * rect.width, y: point.y / 100 * rect.height }))
      const first = p[0]
      ctx.lineWidth = mark.size * (window.devicePixelRatio || 1) / dpr
      ctx.strokeStyle = mark.color
      ctx.fillStyle = mark.color
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      if (mark.tool === 'rect' || mark.tool === 'blur' || mark.tool === 'highlight') {
        const end = p[p.length - 1]
        const x = Math.min(first.x, end.x), y = Math.min(first.y, end.y), w = Math.abs(end.x - first.x), h = Math.abs(end.y - first.y)
        if (mark.tool === 'rect') ctx.strokeRect(x, y, w, h)
        if (mark.tool === 'highlight') { ctx.globalAlpha = 0.28; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1 }
        if (mark.tool === 'blur') {
          const cell = 12
          ctx.save()
          for (let py = y; py < y + h; py += cell) for (let px = x; px < x + w; px += cell) {
            ctx.fillStyle = ((Math.floor(px / cell) + Math.floor(py / cell)) % 2) ? '#808996' : '#c0c6d0'
            ctx.fillRect(px, py, Math.min(cell, x + w - px), Math.min(cell, y + h - py))
          }
          ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.strokeRect(x, y, w, h)
          ctx.restore()
        }
      } else if (mark.tool === 'arrow' && p.length > 1) {
        const end = p[p.length - 1], angle = Math.atan2(end.y - first.y, end.x - first.x), head = 12
        ctx.beginPath(); ctx.moveTo(first.x, first.y); ctx.lineTo(end.x, end.y); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(end.x, end.y); ctx.lineTo(end.x - head * Math.cos(angle - Math.PI / 6), end.y - head * Math.sin(angle - Math.PI / 6)); ctx.lineTo(end.x - head * Math.cos(angle + Math.PI / 6), end.y - head * Math.sin(angle + Math.PI / 6)); ctx.closePath(); ctx.fill()
      } else if (mark.tool === 'pen') {
        ctx.beginPath(); ctx.moveTo(first.x, first.y); p.slice(1).forEach((point) => ctx.lineTo(point.x, point.y)); ctx.stroke()
      } else if (mark.tool === 'text' && mark.text) {
        ctx.font = `600 ${Math.max(15, mark.size * 5)}px Geist, sans-serif`; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 4; ctx.fillText(mark.text, first.x, first.y); ctx.shadowBlur = 0
      }
    })
  }, [])
  useEffect(() => { drawCanvas(activeMark ? [...marks, activeMark] : marks) }, [marks, activeMark, drawCanvas, crop])
  useEffect(() => {
    const resize = () => drawCanvas(marks)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [drawCanvas, marks])
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 2200); return () => window.clearTimeout(timer) }, [toast])
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && captureActive) { setCaptureActive(false); setSelecting(false) }
      if (event.target instanceof HTMLInputElement) return
      const shortcut = tools.find((item) => item.key.toLowerCase() === event.key.toLowerCase())
      if (shortcut && captureActive) setTool(shortcut.id)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [captureActive])

  const onPointerDown = (event: React.PointerEvent) => {
    if (!captureActive || (event.target as HTMLElement).closest('button, input')) return
    const point = stagePoint(event)
    const handle = (event.target as HTMLElement).dataset.handle
    const inside = point.x >= crop.x && point.x <= crop.x + crop.w && point.y >= crop.y && point.y <= crop.y + crop.h
    if (selecting || tool === 'select') {
      if (handle) dragRef.current = { mode: 'resize', startX: point.x, startY: point.y, base: crop, handle }
      else if (inside && !selecting) dragRef.current = { mode: 'move', startX: point.x, startY: point.y, base: crop }
      else { dragRef.current = { mode: 'select', startX: point.x, startY: point.y, base: crop }; setSelecting(true) }
    } else if (tool === 'text') {
      setTextPrompt(point); setTextValue(''); return
    } else {
      dragRef.current = { mode: 'draw', startX: point.x, startY: point.y, base: crop }
      setActiveMark({ tool, points: [point], color, size })
    }
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: React.PointerEvent) => {
    const drag = dragRef.current
    if (!drag) return
    const point = stagePoint(event)
    if (drag.mode === 'draw') setActiveMark((current) => current ? { ...current, points: [...current.points, point] } : null)
    if (drag.mode === 'select') setCrop({ x: Math.min(drag.startX, point.x), y: Math.min(drag.startY, point.y), w: Math.max(1, Math.abs(point.x - drag.startX)), h: Math.max(1, Math.abs(point.y - drag.startY)) })
    if (drag.mode === 'move') setCrop({ ...drag.base, x: Math.max(0, Math.min(100 - drag.base.w, drag.base.x + point.x - drag.startX)), y: Math.max(0, Math.min(100 - drag.base.h, drag.base.y + point.y - drag.startY)) })
    if (drag.mode === 'resize') {
      const dx = point.x - drag.startX, dy = point.y - drag.startY, c = { ...drag.base }
      if (drag.handle?.includes('e')) c.w = Math.max(5, c.w + dx)
      if (drag.handle?.includes('s')) c.h = Math.max(5, c.h + dy)
      if (drag.handle?.includes('w')) { c.x += dx; c.w -= dx }
      if (drag.handle?.includes('n')) { c.y += dy; c.h -= dy }
      setCrop(c)
    }
  }
  const onPointerUp = () => {
    const mode = dragRef.current?.mode
    if (mode === 'draw' && activeMark) setMarks((existing) => [...existing, activeMark])
    if (mode === 'select') setSelecting(false)
    setActiveMark(null); dragRef.current = null
  }
  const addText = () => {
    if (textValue.trim() && textPrompt) setMarks((existing) => [...existing, { tool: 'text', points: [textPrompt], color, size, text: textValue.trim() }])
    setTextPrompt(null); setTextValue('')
  }
  const showShare = () => { setShareUrl(`https://snapshare.app/s/${Math.random().toString(36).slice(2, 9)}`); setShareOpen(true) }
  const exportImage = async (mode: 'copy' | 'download') => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    try {
      const dpr = window.devicePixelRatio || 1
      const width = Math.max(1, Math.round(crop.w / 100 * stage.clientWidth * dpr))
      const height = Math.max(1, Math.round(crop.h / 100 * stage.clientHeight * dpr))
      const output = document.createElement('canvas')
      output.width = width
      output.height = height
      const context = output.getContext('2d')
      if (!context) return
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, width / dpr, height / dpr)
      context.scale(dpr, dpr)
      context.fillStyle = '#4285f4'
      context.font = '600 18px Arial'
      context.fillText('Google', 18, 28)
      context.fillStyle = '#f1f3f4'
      context.beginPath(); context.roundRect(12, 42, Math.max(100, width / dpr - 24), 34, 18); context.fill()
      context.fillStyle = '#1a0dab'
      context.font = '14px Arial'
      context.fillText('A practical guide to design systems', 20, 100)
      context.fillStyle = '#5f6368'
      context.font = '11px Arial'
      context.fillText('Reusable components, clear standards, and consistent product experiences.', 20, 120)
      context.fillStyle = '#1a0dab'
      context.fillText('What is a design system? | Figma', 20, 162)
      context.fillStyle = '#5f6368'
      context.fillText('Explore principles, tools, and workflows for scalable digital products.', 20, 182)
      context.drawImage(canvas, Math.round(crop.x / 100 * stage.clientWidth * dpr), Math.round(crop.y / 100 * stage.clientHeight * dpr), width, height, 0, 0, width / dpr, height / dpr)
      const blob = await new Promise<Blob>((resolve) => output.toBlob((result) => resolve(result!), 'image/png'))
      if (mode === 'copy' && navigator.clipboard && 'write' in navigator.clipboard) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); setToast('Copied to clipboard!')
      } else {
        const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = `snapshare-${new Date().toISOString().slice(0, 10)}.png`; link.click(); URL.revokeObjectURL(url)
        setToast(mode === 'copy' ? 'Clipboard unavailable — image downloaded' : 'Screenshot downloaded')
      }
    } catch { setToast('Clipboard unavailable — try Download instead') }
  }
  const reset = () => { setMarks([]); setActiveMark(null); drawCanvas([]); setToast('Annotations cleared') }
  const closeModal = () => setShareOpen(false)
  return (
    <main className="min-h-screen bg-[#090a0d] px-4 pb-8 pt-5 text-[#f2f3f5] md:px-8">
      <header className="mx-auto flex max-w-[1440px] items-center justify-between">
        <a href="#top" className="flex items-center gap-2.5" aria-label="SnapShare home"><span className="brand-mark"><Crop size={18} strokeWidth={2.5} /></span><span className="text-[15px] font-semibold tracking-[-.04em]">snapshare</span><span className="rounded border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#777d89]">BETA</span></a>
        <nav className="hidden items-center gap-7 text-[12px] text-[#9297a2] md:flex"><a href="#demo" className="transition hover:text-white">Live demo</a><a href="https://chromewebstore.google.com/detail/SnapShare/amnfaegbpkdkhofcgbhckeaijmbmlfgd?hl=en-GB&amp;authuser=2" target="_blank" rel="noopener noreferrer" className="transition hover:text-white">Get the extension</a><a href="#how" className="transition hover:text-white">How it works</a></nav>
        <div className="flex items-center gap-2"><AccountLink /><a href="https://chromewebstore.google.com/detail/SnapShare/amnfaegbpkdkhofcgbhckeaijmbmlfgd?hl=en-GB&amp;authuser=2" target="_blank" rel="noopener noreferrer" className="header-cta">Get extension <ArrowUpRight size={14} /></a></div>
      </header>
      <section id="top" className="mx-auto grid max-w-[1160px] items-center gap-10 pb-14 pt-14 md:grid-cols-[1fr_.78fr] md:pb-20 md:pt-20">
        <div><div className="eyebrow"><span className="status-dot" /> SCREEN CAPTURE, WITHOUT THE FRICTION</div><h1 className="mt-6 max-w-[630px] text-balance text-[42px] font-semibold leading-[1.04] tracking-[-.07em] md:text-[66px]">Capture the detail.<br /><span className="text-[#8d9bad]">Share the context.</span></h1><p className="mt-5 max-w-[470px] text-[15px] leading-7 text-[#9297a2]">A lighter way to show what you mean. Grab a region, add a little context, and send a link that gets straight to the point.</p><div className="mt-7 flex flex-wrap items-center gap-3"><a className="primary-cta" href="https://chromewebstore.google.com/detail/SnapShare/amnfaegbpkdkhofcgbhckeaijmbmlfgd?hl=en-GB&amp;authuser=2" target="_blank" rel="noopener noreferrer"><Plus size={16} /> Get the Chrome extension <span className="shortcut">FREE</span></a><a className="secondary-cta" href="#demo"><MousePointer2 size={15} /> Try the live demo</a></div><div className="mt-6 flex items-center gap-2 text-[11px] text-[#747b87]"><Check size={13} className="text-[#59d99a]" /> No account needed <span className="dot-sep">·</span> <Check size={13} className="text-[#59d99a]" /> Your capture stays yours</div></div>
        <div className="hero-note"><div className="note-top"><span className="window-dots"><i /><i /><i /></span><span className="font-mono text-[10px] text-[#747b87]">snapshare — capture_014.png</span><button aria-label="Close example"><X size={13} /></button></div><div className="note-body"><div className="note-url"><span className="tiny-lock">⌁</span> docs.acme.dev / api / authentication</div><div className="code-card"><div className="code-label">AUTHENTICATION</div><p>Keep your API keys out of your<br />client-side application.</p><div className="code-line"><span>const</span> apiKey = process.env.API_KEY</div><div className="note-mark" /><div className="note-arrow"><ArrowUpRight size={18} /></div><div className="note-callout">This should be server-side only</div></div><div className="note-foot"><span><span className="tiny-green" /> cropped area · 642 × 388</span><span>Shared just now <ArrowUpRight size={11} /></span></div></div><div className="floating-pill"><span className="floating-icon"><Share2 size={13} /></span><span><b>Ready to share</b><small>Link copied to clipboard</small></span><Check size={15} className="text-[#59d99a]" /></div></div>
      </section>
      <section id="demo" className="mx-auto max-w-[1280px] scroll-mt-8">
        <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-end"><div><div className="eyebrow"><span className="live-ping" /> INTERACTIVE PLAYGROUND</div><h2 className="mt-2 text-[22px] font-semibold tracking-[-.04em]">Try it before you install.</h2><p className="mt-1 text-[12px] text-[#828894]">Drag to select · choose a tool · mark it up · export your capture</p></div><div className="flex items-center gap-2 text-[11px] text-[#777e89]"><span className="demo-key"><kbd>Esc</kbd></span> closes capture <span className="ml-2 rounded-full border border-[#252a32] px-2 py-1">DEMO MODE</span><button className="capture-demo-button" onClick={() => { setCrop(initialCrop); setMarks([]); setCaptureActive(true); setTool('select'); setToast('Demo capture ready') }}><Crop size={13}/> Capture Screen</button></div></div>
        <div className="demo-shell"><div className="demo-topbar"><span className="window-dots"><i /><i /><i /></span><div className="browser-address"><span className="address-lock">⌁</span> search.google.com/search?q=design+systems</div><span className="browser-more">•••</span></div><div className="demo-workspace">
          <div className="mock-page" ref={stageRef} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
            <div className="mock-google"><span className="google-word"><b>G</b><b>o</b><b>o</b><b>g</b><b>l</b><b>e</b></span><div className="mock-search"><span className="search-lens"/>design systems <span className="search-mic">⌕</span></div><div className="mock-tabs"><span className="tab-active">All</span><span>Images</span><span>Videos</span><span>News</span><span>More⌄</span></div><div className="mock-results"><div className="mock-result"><div className="result-site"><span className="site-favicon">D</span><span>designsystems.com <small>https://designsystems.com › guide</small></span></div><a className="result-title">A practical guide to design systems — Design Systems</a><p>A design system is a collection of reusable components, guided by clear standards, that can be assembled together to build any number of applications.</p><div className="result-links"><span>Foundations</span><span>Components</span><span>Tokens</span></div></div><div className="mock-result"><div className="result-site"><span className="site-favicon violet">F</span><span>Figma <small>https://www.figma.com › resources</small></span></div><a className="result-title">What is a design system? | Figma</a><p>Explore the principles, tools, and workflows that help teams build consistent and scalable digital products.</p></div><div className="mock-result"><div className="result-site"><span className="site-favicon green">S</span><span>Storybook <small>https://storybook.js.org › design-systems</small></span></div><a className="result-title">Design Systems for Developers · Storybook</a><p>Build, test, and document UI components in isolation. Bring your design system to life.</p></div></div></div>
            <div className="demo-shade" style={{ clipPath: `polygon(0 0,100% 0,100% 100%,0 100%,0 ${crop.y}%,${crop.x}% ${crop.y}%,${crop.x}% ${crop.y + crop.h}%,${crop.x + crop.w}% ${crop.y + crop.h}%,${crop.x + crop.w}% ${crop.y}%,0 ${crop.y}%)` }} />
            <div className="selection-box" style={{ left: `${crop.x}%`, top: `${crop.y}%`, width: `${crop.w}%`, height: `${crop.h}%`, display: captureActive ? 'block' : 'none' }}>
              {selecting && <div className="thirds-grid"><i/><i/><i/><i/></div>}
              <span className="crop-size">{Math.round(crop.w * 11.8)} × {Math.round(crop.h * 5.4)} px</span>
              {['nw','n','ne','e','se','s','sw','w'].map((h) => <i key={h} data-handle={h} className={`resize-handle handle-${h}`} />)}
            </div>
            <canvas ref={canvasRef} className="annotation-canvas" aria-label="Annotation canvas" style={{ display: captureActive ? 'block' : 'none' }} />
            {textPrompt && <div className="text-editor" style={{ left: `${textPrompt.x}%`, top: `${textPrompt.y}%` }}><input autoFocus value={textValue} onChange={(e) => setTextValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addText()} placeholder="Type a label…" /><button onClick={addText}><Check size={14}/></button></div>}
          </div>
        </div><div className="editor-bar" style={{ display: captureActive ? 'flex' : 'none' }}><div className="tool-group">{tools.map(({ id, label, icon: Icon, key }) => <button key={id} title={`${label} (${key})`} aria-label={label} onClick={() => { setSelecting(false); setTool(id) }} className={`tool-button ${tool === id ? 'tool-active' : ''}`}><Icon size={15}/><span className="tool-label">{label}</span></button>)}</div><span className="editor-divider"/><div className="color-group" aria-label="Stroke color">{palette.map((c) => <button key={c} aria-label={`Color ${c}`} title={`Color ${c}`} onClick={() => setColor(c)} className={`color-dot ${color === c ? 'color-selected' : ''}`} style={{ backgroundColor: c }} />)}</div><span className="editor-divider"/><button className="stroke-picker" onClick={() => setSize((current) => current === 2 ? 4 : current === 4 ? 7 : 2)} title="Change stroke size"><span className="stroke-sample" style={{ height: `${Math.max(2, size * 1.3)}px` }}/><ChevronDown size={11}/></button><div className="bar-spacer"/><button className="icon-action undo-button" onClick={() => setMarks((prev) => prev.slice(0, -1))} title="Undo"><Undo2 size={15}/></button><button className="icon-action" onClick={reset} title="Clear annotations"><Eraser size={15}/><span className="clear-text">Clear</span></button><span className="editor-divider"/><button className="icon-action" onClick={() => exportImage('copy')} title="Copy image"><Copy size={15}/><span className="action-word">Copy</span></button><button className="icon-action" onClick={() => exportImage('download')} title="Download PNG"><ArrowDownToLine size={15}/><span className="action-word">Download</span></button><button className="share-button" onClick={showShare}><Share2 size={14}/> Share</button><button className="icon-action" onClick={() => { setCaptureActive(false); setSelecting(false); setToast('Capture closed') }} title="Close capture"><X size={15}/></button></div>
        <div className="demo-status"><span><span className="status-green"/> Capture ready</span><span>Area <b>{Math.round(crop.w * 11.8)} × {Math.round(crop.h * 5.4)} px</b></span><span className="status-hint">Select tool to draw a new region · Drag inside to move</span></div></div>
        <div className="demo-bottomline"><span><CircleHelp size={13}/> This is a safe demo — no real page data is captured.</span><span>Built for Chrome · Manifest V3</span></div>
      </section>
      <section id="how" className="mx-auto grid max-w-[1160px] gap-4 py-14 md:grid-cols-3"><div className="feature"><span className="feature-icon"><Crop size={16}/></span><h3>Pick the useful part</h3><p>Drag out a region, then move or resize it until the important bit is in frame.</p></div><div className="feature"><span className="feature-icon"><Pencil size={16}/></span><h3>Add just enough context</h3><p>Box, point, highlight, label, or blur. Keep the message clear and the sensitive bits private.</p></div><div className="feature"><span className="feature-icon"><Link2 size={16}/></span><h3>Send it on</h3><p>Copy an image, download a PNG, or upload it to Vercel Blob for a public share link.</p></div></section>
      {/* <section id="install" className="mx-auto flex max-w-[1160px] flex-col justify-between gap-5 rounded-2xl border border-[#22262d] bg-[#0e1014] px-6 py-7 md:flex-row md:items-center md:px-9"><div><div className="eyebrow">CHROME EXTENSION</div><h2 className="mt-2 text-xl font-semibold tracking-[-.04em]">Install SnapShare in Chrome</h2><p className="mt-1 max-w-[680px] text-[12px] leading-5 text-[#858b96]">Download and extract the ZIP, open <code>chrome://extensions/</code>, enable Developer mode, choose Load unpacked, then select the extracted <code>snapshare-extension</code> folder. After replacing files, click Reload on this extension. Capture works on regular http:// and https:// pages, not Chrome internal pages. Share uploads to Vercel Blob and returns a public link; screenshots must be 4 MB or smaller.</p></div><a href="/snapshare-extension.zip" download className="primary-cta w-fit">Download extension ZIP <ArrowDownToLine size={15}/></a></section> */}
      <footer className="mx-auto mt-8 flex max-w-[1160px] flex-col justify-between gap-2 border-t border-[#1d2026] py-5 text-[10px] text-[#6d737e] md:flex-row"><span>© 2026 SnapShare. Made for the moments a screenshot needs a sentence.</span><div className="flex flex-wrap items-center gap-4"><span>Local-first by default · You decide when to share.</span><a href="/privacy-policy" className="transition hover:text-[#aeb4c0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#638bff]">Privacy policy</a></div></footer>
      {toast && <div role="status" className="toast"><Check size={15}/>{toast}</div>}
      {shareOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}><div role="dialog" aria-modal="true" aria-labelledby="share-title" className="share-modal"><div className="share-modal-head"><span className="share-modal-icon"><Link2 size={16}/></span><button aria-label="Close" onClick={closeModal}><X size={16}/></button></div><h3 id="share-title">Your capture is ready</h3><p>In this demo, your link is a local preview. Configure an upload provider in the extension for a public URL.</p><label className="share-label" htmlFor="share-url">SHARE LINK</label><div className="link-field"><input id="share-url" readOnly value={shareUrl} /><button onClick={async () => { try { await navigator.clipboard.writeText(shareUrl); setCopiedLink(true); setToast('Link copied!'); window.setTimeout(() => setCopiedLink(false), 1800) } catch { setToast('Clipboard unavailable') } }}>{copiedLink ? <Check size={14}/> : <Copy size={14}/>}{copiedLink ? 'Copied' : 'Copy link'}</button></div><div className="modal-actions"><button className="modal-secondary" onClick={closeModal}>Done</button><button className="modal-primary" onClick={() => { setSaved(true); setToast('Demo preview opened in a new tab'); const preview = document.createElement('canvas'); preview.width = 960; preview.height = 560; const ctx = preview.getContext('2d'); if (ctx) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 960, 560); ctx.fillStyle = '#4285f4'; ctx.font = '600 30px Arial'; ctx.fillText('Google', 48, 70); ctx.fillStyle = '#f1f3f4'; ctx.beginPath(); ctx.roundRect(40, 100, 720, 52, 28); ctx.fill(); ctx.fillStyle = '#1a0dab'; ctx.font = '22px Arial'; ctx.fillText('A practical guide to design systems', 50, 205); ctx.fillStyle = '#5f6368'; ctx.font = '17px Arial'; ctx.fillText('Reusable components, clear standards, and consistent product experiences.', 50, 238); ctx.fillStyle = '#1a0dab'; ctx.fillText('What is a design system? | Figma', 50, 300); } const url = preview.toDataURL('image/png'); window.open(url, '_blank', 'noopener,noreferrer') }}>{saved ? 'Opened' : 'Open preview'} <ArrowUpRight size={14}/></button></div></div></div>}
    </main>
  )
}
