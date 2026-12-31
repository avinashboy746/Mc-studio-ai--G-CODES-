import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
  Image as ImageIcon,
  Layers,
  Lock,
  Redo2,
  Save,
  Shapes,
  Smile,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  buildFilterString,
  removeBackgroundFromImage,
  renderGraphicToCanvas,
} from './renderUtils';
import { newLayerId } from './storage';
import {
  BlendMode,
  DEFAULT_FILTERS,
  DISCORD_PRESETS,
  GraphicDocument,
  GraphicLayer,
  ShapeKind,
  STICKER_LIBRARY,
} from './types';

interface GraphicEditorProps {
  initialDoc: GraphicDocument;
  initialName: string;
  moduleTag: 'graphic' | 'logo' | 'thumbnail' | 'discord';
  onSaveProject: (name: string, doc: GraphicDocument, thumb?: string) => void;
  onRequest3DRender?: () => string | null;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

type LeftPanelTab = 'media' | 'text' | 'shapes' | 'stickers' | 'bg' | 'layers';

const BUILTIN_FONTS = ['Outfit', 'Plus Jakarta Sans', 'JetBrains Mono', 'Impact', 'Georgia', 'Arial'];

const SHAPE_LIST: { id: ShapeKind; label: string }[] = [
  { id: 'rect', label: 'Rect' },
  { id: 'roundRect', label: 'Rounded' },
  { id: 'pill', label: 'Pill' },
  { id: 'circle', label: 'Circle' },
  { id: 'ring', label: 'Ring' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'star', label: 'Star' },
  { id: 'arrow', label: 'Arrow' },
  { id: 'line', label: 'Line' },
];

export const GraphicEditor: React.FC<GraphicEditorProps> = ({
  initialDoc,
  initialName,
  moduleTag,
  onSaveProject,
  onRequest3DRender,
  onNotify,
}) => {
  const [doc, setDoc] = useState<GraphicDocument>(initialDoc);
  const [projectName, setProjectName] = useState(initialName);
  const [past, setPast] = useState<GraphicDocument[]>([]);
  const [future, setFuture] = useState<GraphicDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialDoc.layers[0]?.id ?? null);
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('text');
  const [customFonts, setCustomFonts] = useState<string[]>([]);
  const [bgTolerance, setBgTolerance] = useState(42);
  const [bgSampleColor, setBgSampleColor] = useState('#00ff00');
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'none' | 'left' | 'right'>('none');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const imgInputRef = useRef<HTMLInputElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const historyTimerRef = useRef<number | null>(null);

  const selectedLayer = doc.layers.find((l) => l.id === selectedId) || null;

  // Reset editor when template changes
  useEffect(() => {
    setDoc(initialDoc);
    setProjectName(initialName);
    setSelectedId(initialDoc.layers[0]?.id ?? null);
    setPast([]);
    setFuture([]);
  }, [initialDoc, initialName]);

  // Preload images into cache and redraw
  const redraw = useCallback(
    (showSelection = true) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      renderGraphicToCanvas(doc, canvas, imageCacheRef.current, showSelection ? selectedId : null);
    },
    [doc, selectedId]
  );

  useEffect(() => {
    let cancelled = false;
    const missing = doc.layers.filter(
      (l) => l.type === 'image' && l.src && !imageCacheRef.current.has(l.src)
    );
    if (missing.length === 0) {
      redraw(true);
      return;
    }
    Promise.all(
      missing.map(
        (l) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              if (l.src) imageCacheRef.current.set(l.src, img);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = l.src!;
          })
      )
    ).then(() => {
      if (!cancelled) redraw(true);
    });
    return () => {
      cancelled = true;
    };
  }, [doc, redraw]);

  const commit = useCallback((updater: (prev: GraphicDocument) => GraphicDocument, coalesce = false) => {
    setDoc((prev) => {
      const next = updater(prev);
      if (coalesce) {
        if (!historyTimerRef.current) setPast((p) => [...p.slice(-29), prev]);
        else window.clearTimeout(historyTimerRef.current);
        historyTimerRef.current = window.setTimeout(() => {
          historyTimerRef.current = null;
        }, 300);
      } else {
        if (historyTimerRef.current) {
          window.clearTimeout(historyTimerRef.current);
          historyTimerRef.current = null;
        }
        setPast((p) => [...p.slice(-29), prev]);
      }
      setFuture([]);
      return next;
    });
  }, []);

  const updateLayer = useCallback(
    (id: string, patch: Partial<GraphicLayer>, coalesce = true) => {
      commit(
        (prev) => ({
          ...prev,
          layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
        }),
        coalesce
      );
    },
    [commit]
  );

  const handleUndo = () => {
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    setFuture((f) => [doc, ...f.slice(0, 29)]);
    setPast((p) => p.slice(0, -1));
    setDoc(prev);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setPast((p) => [...p.slice(-29), doc]);
    setFuture((f) => f.slice(1));
    setDoc(next);
  };

  const addImageFromSrc = useCallback(
    (src: string, name: string) => {
      const img = new Image();
      img.onload = () => {
        imageCacheRef.current.set(src, img);
        const maxW = doc.width * 0.58;
        const maxH = doc.height * 0.72;
        const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
        const layer: GraphicLayer = {
          id: newLayerId('img'),
          name,
          type: 'image',
          visible: true,
          locked: false,
          x: doc.width / 2,
          y: doc.height / 2,
          width: Math.round(img.naturalWidth * scale),
          height: Math.round(img.naturalHeight * scale),
          rotation: 0,
          opacity: 1,
          blendMode: 'source-over',
          filters: { ...DEFAULT_FILTERS },
          shadow: { enabled: false, color: 'rgba(0,0,0,0.65)', blur: 18, offsetX: 0, offsetY: 8 },
          src,
          originalSrc: src,
          cropX: 0,
          cropY: 0,
          cropW: 1,
          cropH: 1,
        };
        commit((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
        setSelectedId(layer.id);
        onNotify(`Added image: ${name}`);
      };
      img.onerror = () => onNotify('Could not load uploaded image.', 'error');
      img.src = src;
    },
    [commit, doc.height, doc.width, onNotify]
  );

  const handleImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => addImageFromSrc(String(reader.result), file.name.replace(/\.[^.]+$/, ''));
    reader.readAsDataURL(file);
  };

  const handleFontUpload = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const familyName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9 _-]/g, '') || 'CustomFont';
      const face = new FontFace(familyName, buf);
      await face.load();
      document.fonts.add(face);
      setCustomFonts((prev) => (prev.includes(familyName) ? prev : [...prev, familyName]));
      if (selectedLayer && selectedLayer.type === 'text') {
        updateLayer(selectedLayer.id, { fontFamily: familyName }, false);
      }
      onNotify(`Loaded font: ${familyName}`);
    } catch {
      onNotify('Invalid font file. Use .ttf, .otf, or .woff2.', 'error');
    }
  };

  const addTextLayer = () => {
    const layer: GraphicLayer = {
      id: newLayerId('txt'),
      name: 'Text Layer',
      type: 'text',
      visible: true,
      locked: false,
      x: doc.width / 2,
      y: doc.height / 2,
      width: Math.round(doc.width * 0.55),
      height: Math.round(doc.height * 0.16),
      rotation: 0,
      opacity: 1,
      blendMode: 'source-over',
      filters: { ...DEFAULT_FILTERS },
      shadow: { enabled: true, color: 'rgba(0,0,0,0.75)', blur: 18, offsetX: 0, offsetY: 6 },
      text: 'NEW HEADLINE',
      fontFamily: customFonts[0] || 'Outfit',
      fontSize: Math.round(Math.min(doc.width, doc.height) * 0.1),
      fontWeight: '900',
      fontStyle: 'normal',
      textAlign: 'center',
      letterSpacing: 2,
      fill: '#ffffff',
      strokeColor: '#000000',
      strokeWidth: 4,
    };
    commit((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedId(layer.id);
  };

  const addShapeLayer = (kind: ShapeKind) => {
    const size = Math.round(Math.min(doc.width, doc.height) * 0.28);
    const layer: GraphicLayer = {
      id: newLayerId('shp'),
      name: kind,
      type: 'shape',
      visible: true,
      locked: false,
      x: doc.width / 2,
      y: doc.height / 2,
      width: kind === 'pill' || kind === 'arrow' ? Math.round(size * 1.45) : size,
      height: kind === 'line' ? 24 : kind === 'pill' ? Math.round(size * 0.42) : size,
      rotation: 0,
      opacity: 1,
      blendMode: 'source-over',
      filters: { ...DEFAULT_FILTERS },
      shadow: { enabled: false, color: 'rgba(0,0,0,0.65)', blur: 16, offsetX: 0, offsetY: 6 },
      shapeKind: kind,
      fill: '#ffffff',
      strokeColor: '#000000',
      strokeWidth: 0,
      cornerRadius: 20,
    };
    commit((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedId(layer.id);
  };

  const addStickerLayer = (glyph: string, label: string) => {
    const isWord = /^[A-Z]+$/.test(glyph);
    const layer: GraphicLayer = {
      id: newLayerId('stk'),
      name: label,
      type: 'sticker',
      visible: true,
      locked: false,
      x: doc.width / 2,
      y: doc.height / 2,
      width: isWord ? 180 : 120,
      height: isWord ? 66 : 120,
      rotation: 0,
      opacity: 1,
      blendMode: 'source-over',
      filters: { ...DEFAULT_FILTERS },
      shadow: { enabled: true, color: 'rgba(0,0,0,0.55)', blur: 14, offsetX: 0, offsetY: 5 },
      stickerGlyph: glyph,
      fill: '#ffffff',
    };
    commit((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedId(layer.id);
  };

  const handleRemoveBg = async (useAutoCorner: boolean) => {
    if (!selectedLayer || selectedLayer.type !== 'image' || !selectedLayer.src) return;
    setIsRemovingBg(true);
    try {
      const cleaned = await removeBackgroundFromImage(
        selectedLayer.originalSrc || selectedLayer.src,
        bgTolerance,
        useAutoCorner ? undefined : bgSampleColor
      );
      const img = new Image();
      img.onload = () => {
        imageCacheRef.current.set(cleaned, img);
        updateLayer(selectedLayer.id, { src: cleaned }, false);
        onNotify('Background removed');
      };
      img.src = cleaned;
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Background removal failed', 'error');
    } finally {
      setIsRemovingBg(false);
    }
  };

  const moveLayer = (id: string, dir: 'up' | 'down') => {
    commit((prev) => {
      const idx = prev.layers.findIndex((l) => l.id === id);
      if (idx === -1) return prev;
      const target = dir === 'up' ? idx + 1 : idx - 1;
      if (target < 0 || target >= prev.layers.length) return prev;
      const copy = [...prev.layers];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...prev, layers: copy };
    });
  };

  const duplicateLayer = (id: string) => {
    const src = doc.layers.find((l) => l.id === id);
    if (!src) return;
    const copy: GraphicLayer = {
      ...JSON.parse(JSON.stringify(src)),
      id: newLayerId(src.type),
      name: `${src.name} copy`,
      x: src.x + 24,
      y: src.y + 24,
    };
    commit((prev) => ({ ...prev, layers: [...prev.layers, copy] }));
    setSelectedId(copy.id);
  };

  const deleteLayer = (id: string) => {
    commit((prev) => ({ ...prev, layers: prev.layers.filter((l) => l.id !== id) }));
    if (selectedId === id) setSelectedId(null);
  };

  // Canvas pointer dragging
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * doc.width,
      y: ((e.clientY - rect.top) / rect.height) * doc.height,
    };
  };

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    // Hit test top-most layer first
    for (let i = doc.layers.length - 1; i >= 0; i--) {
      const l = doc.layers[i];
      if (!l.visible) continue;
      const hw = l.width / 2 + 12;
      const hh = l.height / 2 + 12;
      if (Math.abs(pt.x - l.x) <= hw && Math.abs(pt.y - l.y) <= hh) {
        setSelectedId(l.id);
        if (!l.locked) {
          dragRef.current = { id: l.id, startX: pt.x, startY: pt.y, origX: l.x, origY: l.y };
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }
        return;
      }
    }
    setSelectedId(null);
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const pt = getCanvasPoint(e);
    const dx = pt.x - dragRef.current.startX;
    const dy = pt.y - dragRef.current.startY;
    updateLayer(
      dragRef.current.id,
      { x: Math.round(dragRef.current.origX + dx), y: Math.round(dragRef.current.origY + dy) },
      true
    );
  };

  const onCanvasPointerUp = () => {
    dragRef.current = null;
  };

  const handleExport = (format: 'png' | 'transparent-png' | 'jpg') => {
    setExportMenuOpen(false);
    const outCanvas = document.createElement('canvas');
    const exportDoc: GraphicDocument =
      format === 'transparent-png'
        ? { ...doc, backgroundColor: 'transparent', backgroundGradientEnd: undefined }
        : format === 'jpg' && doc.backgroundColor === 'transparent'
        ? { ...doc, backgroundColor: '#050507' }
        : doc;
    renderGraphicToCanvas(exportDoc, outCanvas, imageCacheRef.current, null);
    const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
    outCanvas.toBlob(
      (blob) => {
        if (!blob) {
          onNotify('Export failed.', 'error');
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const slug = projectName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-') || 'oa-design';
        a.href = url;
        a.download = `${slug}-${doc.width}x${doc.height}.${format === 'jpg' ? 'jpg' : 'png'}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        onNotify(`Exported ${format.replace('-', ' ').toUpperCase()}`);
      },
      mime,
      0.95
    );
  };

  const handleSave = () => {
    const outCanvas = document.createElement('canvas');
    renderGraphicToCanvas(doc, outCanvas, imageCacheRef.current, null);
    const thumb = outCanvas.toDataURL('image/jpeg', 0.55);
    onSaveProject(projectName, doc, thumb);
    onNotify(`Saved: ${projectName}`);
  };

  const handleImport3D = () => {
    if (!onRequest3DRender) return;
    const dataUrl = onRequest3DRender();
    if (!dataUrl) {
      onNotify('Open the 3D Studio first to capture a character render.', 'error');
      return;
    }
    addImageFromSrc(dataUrl, '3D Character');
  };

  const allFonts = [...BUILTIN_FONTS, ...customFonts];

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#050507] text-white">
      {/* Editor Top Toolbar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0b0c10] px-3">
        <div className="flex min-w-0 items-center gap-2">
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project name"
            className="h-8 w-36 rounded-md border border-white/10 bg-black/50 px-2.5 text-xs font-semibold text-white focus:border-white/40 focus:outline-none sm:w-52"
          />
          <span className="hidden text-[11px] text-zinc-500 sm:inline">
            {doc.width} × {doc.height}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={past.length === 0}
            title="Undo"
            className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-300 hover:bg-white/10 disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={future.length === 0}
            title="Redo"
            className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-300 hover:bg-white/10 disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          {onRequest3DRender && (
            <button
              type="button"
              onClick={handleImport3D}
              title="Import current 3D Minecraft character render"
              className="hidden h-8 items-center gap-1.5 rounded-md border border-white/15 px-2.5 text-[11px] font-medium text-zinc-200 hover:border-white/35 md:flex whitespace-nowrap"
            >
              <Box className="h-3.5 w-3.5" />
              Import 3D Pose
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="flex h-8 items-center gap-1.5 rounded-md border border-white/15 px-2.5 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              className="flex h-8 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-black hover:bg-zinc-200 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
            {exportMenuOpen && (
              <div className="absolute right-0 top-10 z-30 w-44 rounded-lg border border-white/15 bg-[#121318] p-1 shadow-2xl">
                <button
                  type="button"
                  onClick={() => handleExport('png')}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-xs text-white hover:bg-white/10"
                >
                  <span>PNG (Full)</span>
                  <span className="text-[10px] text-zinc-400">Lossless</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('transparent-png')}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-xs text-white hover:bg-white/10"
                >
                  <span>Transparent PNG</span>
                  <span className="text-[10px] text-zinc-400">Alpha</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('jpg')}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-xs text-white hover:bg-white/10"
                >
                  <span>JPG Image</span>
                  <span className="text-[10px] text-zinc-400">95%</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar (Desktop) */}
        <aside className="hidden h-full w-72 shrink-0 border-r border-white/10 bg-[#0b0c10] lg:flex">
          <LeftToolsContent
            leftTab={leftTab}
            setLeftTab={setLeftTab}
            doc={doc}
            commit={commit}
            selectedId={selectedId}
            setSelectedId={setSelectedId}
            onUploadImg={() => imgInputRef.current?.click()}
            onUploadFont={() => fontInputRef.current?.click()}
            onAddText={addTextLayer}
            onAddShape={addShapeLayer}
            onAddSticker={addStickerLayer}
            onMoveLayer={moveLayer}
            onDuplicateLayer={duplicateLayer}
            onDeleteLayer={deleteLayer}
            onUpdateLayer={updateLayer}
            moduleTag={moduleTag}
            onImport3D={onRequest3DRender ? handleImport3D : undefined}
          />
        </aside>

        {/* Center Canvas */}
        <main className="bg-checkerboard flex min-w-0 flex-1 items-center justify-center overflow-auto p-4 sm:p-6">
          <canvas
            ref={canvasRef}
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={onCanvasPointerUp}
            onPointerCancel={onCanvasPointerUp}
            className="max-h-full max-w-full cursor-move rounded-sm shadow-2xl ring-1 ring-white/15"
            style={{
              aspectRatio: `${doc.width} / ${doc.height}`,
              touchAction: 'none',
            }}
          />
        </main>

        {/* Right Inspector (Desktop) */}
        <aside className="studio-scroll hidden h-full w-72 shrink-0 overflow-y-auto border-l border-white/10 bg-[#0b0c10] p-4 lg:block">
          <RightPropsContent
            selectedLayer={selectedLayer}
            allFonts={allFonts}
            updateLayer={updateLayer}
            onDeleteLayer={deleteLayer}
            bgTolerance={bgTolerance}
            setBgTolerance={setBgTolerance}
            bgSampleColor={bgSampleColor}
            setBgSampleColor={setBgSampleColor}
            isRemovingBg={isRemovingBg}
            onRemoveBg={handleRemoveBg}
          />
        </aside>

        {/* Hidden Inputs */}
        <input
          ref={imgInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImageUpload(f);
            e.target.value = '';
          }}
        />
        <input
          ref={fontInputRef}
          type="file"
          accept=".ttf,.otf,.woff,.woff2"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFontUpload(f);
            e.target.value = '';
          }}
        />

        {/* Mobile Drawer */}
        {mobilePanel !== 'none' && (
          <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/65 lg:hidden">
            <div className="flex-1" onClick={() => setMobilePanel('none')} />
            <div className="flex max-h-[66vh] flex-col overflow-hidden rounded-t-2xl border-t border-white/15 bg-[#0b0c10]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <span className="text-xs font-semibold text-white">
                  {mobilePanel === 'left' ? 'Tools & Layers' : 'Properties'}
                </span>
                <button type="button" onClick={() => setMobilePanel('none')} className="p-1 text-zinc-400">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="studio-scroll min-h-0 flex-1 overflow-y-auto p-3">
                {mobilePanel === 'left' ? (
                  <LeftToolsContent
                    leftTab={leftTab}
                    setLeftTab={setLeftTab}
                    doc={doc}
                    commit={commit}
                    selectedId={selectedId}
                    setSelectedId={setSelectedId}
                    onUploadImg={() => imgInputRef.current?.click()}
                    onUploadFont={() => fontInputRef.current?.click()}
                    onAddText={addTextLayer}
                    onAddShape={addShapeLayer}
                    onAddSticker={addStickerLayer}
                    onMoveLayer={moveLayer}
                    onDuplicateLayer={duplicateLayer}
                    onDeleteLayer={deleteLayer}
                    onUpdateLayer={updateLayer}
                    moduleTag={moduleTag}
                    onImport3D={onRequest3DRender ? handleImport3D : undefined}
                  />
                ) : (
                  <RightPropsContent
                    selectedLayer={selectedLayer}
                    allFonts={allFonts}
                    updateLayer={updateLayer}
                    onDeleteLayer={deleteLayer}
                    bgTolerance={bgTolerance}
                    setBgTolerance={setBgTolerance}
                    bgSampleColor={bgSampleColor}
                    setBgSampleColor={setBgSampleColor}
                    isRemovingBg={isRemovingBg}
                    onRemoveBg={handleRemoveBg}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Controls */}
      <div className="flex h-11 shrink-0 items-center gap-2 border-t border-white/10 bg-[#0b0c10] px-3 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePanel(mobilePanel === 'left' ? 'none' : 'left')}
          className="flex-1 rounded-md border border-white/15 py-1.5 text-xs font-medium text-white"
        >
          Tools & Layers
        </button>
        <button
          type="button"
          onClick={() => setMobilePanel(mobilePanel === 'right' ? 'none' : 'right')}
          className="flex-1 rounded-md border border-white/15 py-1.5 text-xs font-medium text-white"
        >
          Properties
        </button>
      </div>
    </div>
  );
};

interface LeftToolsProps {
  leftTab: LeftPanelTab;
  setLeftTab: (t: LeftPanelTab) => void;
  doc: GraphicDocument;
  commit: (fn: (p: GraphicDocument) => GraphicDocument, coalesce?: boolean) => void;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  onUploadImg: () => void;
  onUploadFont: () => void;
  onAddText: () => void;
  onAddShape: (k: ShapeKind) => void;
  onAddSticker: (g: string, label: string) => void;
  onMoveLayer: (id: string, d: 'up' | 'down') => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onUpdateLayer: (id: string, patch: Partial<GraphicLayer>, coalesce?: boolean) => void;
  moduleTag: string;
  onImport3D?: () => void;
}

const LeftToolsContent: React.FC<LeftToolsProps> = ({
  leftTab,
  setLeftTab,
  doc,
  commit,
  selectedId,
  setSelectedId,
  onUploadImg,
  onUploadFont,
  onAddText,
  onAddShape,
  onAddSticker,
  onMoveLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onUpdateLayer,
  onImport3D,
}) => {
  const rail: { id: LeftPanelTab; label: string; icon: React.ReactNode }[] = [
    { id: 'media', label: 'Media', icon: <ImageIcon className="h-4 w-4" /> },
    { id: 'text', label: 'Text', icon: <Type className="h-4 w-4" /> },
    { id: 'shapes', label: 'Shapes', icon: <Shapes className="h-4 w-4" /> },
    { id: 'stickers', label: 'Icons', icon: <Smile className="h-4 w-4" /> },
    { id: 'bg', label: 'Canvas', icon: <Sparkles className="h-4 w-4" /> },
    { id: 'layers', label: 'Layers', icon: <Layers className="h-4 w-4" /> },
  ];

  return (
    <div className="flex h-full min-h-0 w-full">
      <div className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-white/10 bg-black/40 py-2">
        {rail.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setLeftTab(r.id)}
            className={`flex w-11 flex-col items-center gap-1 rounded-lg py-2 text-[9px] font-medium transition-colors ${
              leftTab === r.id ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {r.icon}
            <span>{r.label}</span>
          </button>
        ))}
      </div>

      <div className="studio-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {leftTab === 'media' && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-white">Media & Assets</h3>
            <button
              type="button"
              onClick={onUploadImg}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-white text-xs font-semibold text-black hover:bg-zinc-200"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Image
            </button>
            {onImport3D && (
              <button
                type="button"
                onClick={onImport3D}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 text-xs font-medium text-white hover:border-white/35"
              >
                <Box className="h-3.5 w-3.5" />
                Capture 3D Character
              </button>
            )}
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Upload PNG, JPG, or WebP. Select an image layer to crop, flip, filter, or remove its background.
            </p>
          </div>
        )}

        {leftTab === 'text' && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-white">Typography</h3>
            <button
              type="button"
              onClick={onAddText}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-white text-xs font-semibold text-black hover:bg-zinc-200"
            >
              <Type className="h-3.5 w-3.5" />
              Add Text Layer
            </button>
            <button
              type="button"
              onClick={onUploadFont}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-white/15 text-xs font-medium text-zinc-200 hover:border-white/40"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Custom Font (.ttf/.woff2)
            </button>
          </div>
        )}

        {leftTab === 'shapes' && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-white">Shapes</h3>
            <div className="grid grid-cols-2 gap-1.5">
              {SHAPE_LIST.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onAddShape(s.id)}
                  className="rounded-lg border border-white/10 bg-[#14151b] py-2 text-xs font-medium text-zinc-200 hover:border-white/40 hover:text-white"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {leftTab === 'stickers' && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-white">Stickers & Badges</h3>
            <div className="grid grid-cols-3 gap-1.5">
              {STICKER_LIBRARY.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onAddSticker(st.glyph, st.label)}
                  className="flex h-11 flex-col items-center justify-center rounded-lg border border-white/10 bg-[#14151b] text-sm font-bold text-white hover:border-white/40"
                >
                  <span>{st.glyph}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {leftTab === 'bg' && (
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-white">Canvas & Background</h3>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[11px] text-zinc-400">
                Width
                <input
                  type="number"
                  min={128}
                  max={4096}
                  value={doc.width}
                  onChange={(e) => {
                    const w = Math.max(128, Math.min(4096, parseInt(e.target.value, 10) || 1280));
                    commit((p) => ({ ...p, width: w }), true);
                  }}
                  className="font-mono-num h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
                />
              </label>
              <label className="space-y-1 text-[11px] text-zinc-400">
                Height
                <input
                  type="number"
                  min={128}
                  max={4096}
                  value={doc.height}
                  onChange={(e) => {
                    const h = Math.max(128, Math.min(4096, parseInt(e.target.value, 10) || 720));
                    commit((p) => ({ ...p, height: h }), true);
                  }}
                  className="font-mono-num h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => commit((p) => ({ ...p, backgroundColor: 'transparent', backgroundGradientEnd: undefined }))}
                className="rounded-lg border border-white/15 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-white/40"
              >
                Transparent
              </button>
              <button
                type="button"
                onClick={() => commit((p) => ({ ...p, backgroundColor: '#050507', backgroundGradientEnd: '#1a1b24' }))}
                className="rounded-lg border border-white/15 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-white/40"
              >
                Obsidian Grad
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span>Primary BG</span>
              <input
                type="color"
                value={doc.backgroundColor === 'transparent' ? '#050507' : doc.backgroundColor}
                onChange={(e) => commit((p) => ({ ...p, backgroundColor: e.target.value }), true)}
                className="h-6 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span>Gradient End</span>
              <input
                type="color"
                value={doc.backgroundGradientEnd || '#18181f'}
                onChange={(e) => commit((p) => ({ ...p, backgroundGradientEnd: e.target.value }), true)}
                className="h-6 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </div>

            <div className="space-y-1.5 border-t border-white/10 pt-2">
              <span className="text-[11px] font-medium text-zinc-400">Quick Size Presets</span>
              <div className="space-y-1">
                {DISCORD_PRESETS.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => commit((d) => ({ ...d, width: p.width, height: p.height }))}
                    className="flex w-full items-center justify-between rounded-md border border-white/10 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:border-white/30"
                  >
                    <span className="truncate">{p.label.replace('Discord ', '')}</span>
                    <span className="font-mono-num text-[10px] text-zinc-500">{p.width}×{p.height}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {leftTab === 'layers' && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-white">Layers ({doc.layers.length})</h3>
            <div className="space-y-1.5">
              {[...doc.layers].reverse().map((l) => {
                const active = selectedId === l.id;
                return (
                  <div
                    key={l.id}
                    onClick={() => setSelectedId(l.id)}
                    className={`flex cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2 py-2 text-xs ${
                      active
                        ? 'border-white/50 bg-white/10 text-white'
                        : 'border-white/10 bg-[#121318] text-zinc-400 hover:text-white'
                    }`}
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">{l.name}</span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button type="button" onClick={(e) => { e.stopPropagation(); onMoveLayer(l.id, 'up'); }} className="p-0.5 hover:text-white" title="Move up"><ArrowUp className="h-3 w-3" /></button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); onMoveLayer(l.id, 'down'); }} className="p-0.5 hover:text-white" title="Move down"><ArrowDown className="h-3 w-3" /></button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); onUpdateLayer(l.id, { visible: !l.visible }, false); }} className="p-0.5 hover:text-white" title="Toggle visibility">
                        {l.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      </button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); onUpdateLayer(l.id, { locked: !l.locked }, false); }} className="p-0.5 hover:text-white" title="Lock">
                        {l.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                      </button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); onDuplicateLayer(l.id); }} className="p-0.5 hover:text-white" title="Duplicate"><Copy className="h-3 w-3" /></button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); onDeleteLayer(l.id); }} className="p-0.5 hover:text-red-400" title="Delete"><Trash2 className="h-3 w-3" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface RightProps {
  selectedLayer: GraphicLayer | null;
  allFonts: string[];
  updateLayer: (id: string, patch: Partial<GraphicLayer>, coalesce?: boolean) => void;
  onDeleteLayer: (id: string) => void;
  bgTolerance: number;
  setBgTolerance: (n: number) => void;
  bgSampleColor: string;
  setBgSampleColor: (c: string) => void;
  isRemovingBg: boolean;
  onRemoveBg: (autoCorner: boolean) => void;
}

const RightPropsContent: React.FC<RightProps> = ({
  selectedLayer,
  allFonts,
  updateLayer,
  onDeleteLayer,
  bgTolerance,
  setBgTolerance,
  bgSampleColor,
  setBgSampleColor,
  isRemovingBg,
  onRemoveBg,
}) => {
  if (!selectedLayer) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-4 text-center text-xs text-zinc-500">
        Select a layer on the canvas or in the Layers tab to edit its position, colors, filters, and effects.
      </div>
    );
  }

  const l = selectedLayer;
  const f = l.filters;
  const filterPreview = buildFilterString(f);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
        <div className="min-w-0">
          <h3 className="truncate text-xs font-semibold text-white">{l.name}</h3>
          <p className="text-[10px] capitalize text-zinc-500">{l.type} layer</p>
        </div>
        <button
          type="button"
          onClick={() => onDeleteLayer(l.id)}
          className="rounded p-1.5 text-zinc-500 hover:bg-red-500/15 hover:text-red-300"
          title="Delete layer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Position / Size / Rotation */}
      <div className="grid grid-cols-2 gap-2">
        <NumInput label="X" value={Math.round(l.x)} onChange={(v) => updateLayer(l.id, { x: v })} />
        <NumInput label="Y" value={Math.round(l.y)} onChange={(v) => updateLayer(l.id, { y: v })} />
        <NumInput label="Width" value={Math.round(l.width)} onChange={(v) => updateLayer(l.id, { width: Math.max(10, v) })} />
        <NumInput label="Height" value={Math.round(l.height)} onChange={(v) => updateLayer(l.id, { height: Math.max(10, v) })} />
      </div>

      <RangeRow label="Rotation" value={l.rotation} min={-180} max={180} step={1} unit="°" onChange={(v) => updateLayer(l.id, { rotation: v })} />
      <RangeRow label="Opacity" value={Math.round(l.opacity * 100)} min={0} max={100} step={1} unit="%" onChange={(v) => updateLayer(l.id, { opacity: v / 100 })} />

      <label className="block space-y-1 text-[11px] text-zinc-400">
        Blend Mode
        <select
          value={l.blendMode}
          onChange={(e) => updateLayer(l.id, { blendMode: e.target.value as BlendMode }, false)}
          className="h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
        >
          {(['source-over', 'multiply', 'screen', 'overlay', 'darken', 'lighten'] as BlendMode[]).map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </label>

      {/* Text Specific */}
      {l.type === 'text' && (
        <div className="space-y-2.5 border-t border-white/10 pt-3">
          <textarea
            value={l.text || ''}
            onChange={(e) => updateLayer(l.id, { text: e.target.value, name: e.target.value.slice(0, 20) || 'Text' })}
            rows={2}
            className="w-full rounded-md border border-white/15 bg-black/50 p-2 text-xs text-white"
          />
          <select
            value={l.fontFamily || 'Outfit'}
            onChange={(e) => updateLayer(l.id, { fontFamily: e.target.value }, false)}
            className="h-8 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
          >
            {allFonts.map((fn) => (
              <option key={fn} value={fn}>{fn}</option>
            ))}
          </select>
          <RangeRow label="Font Size" value={l.fontSize || 64} min={10} max={320} step={1} unit="px" onChange={(v) => updateLayer(l.id, { fontSize: v })} />
          <RangeRow label="Spacing" value={l.letterSpacing || 0} min={-10} max={40} step={1} unit="px" onChange={(v) => updateLayer(l.id, { letterSpacing: v })} />
          <div className="flex items-center justify-between text-xs text-zinc-300">
            <span>Fill</span>
            <input type="color" value={l.fill || '#ffffff'} onChange={(e) => updateLayer(l.id, { fill: e.target.value })} className="h-6 w-10 rounded border border-white/15 bg-transparent" />
          </div>
          <div className="flex items-center justify-between text-xs text-zinc-300">
            <span>Stroke</span>
            <input type="color" value={l.strokeColor || '#000000'} onChange={(e) => updateLayer(l.id, { strokeColor: e.target.value })} className="h-6 w-10 rounded border border-white/15 bg-transparent" />
          </div>
          <RangeRow label="Stroke Width" value={l.strokeWidth || 0} min={0} max={30} step={1} unit="px" onChange={(v) => updateLayer(l.id, { strokeWidth: v })} />
        </div>
      )}

      {/* Shape Specific */}
      {l.type === 'shape' && (
        <div className="space-y-2.5 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between text-xs text-zinc-300">
            <span>Fill</span>
            <input type="color" value={(l.fill || '#ffffff').startsWith('#') ? l.fill : '#ffffff'} onChange={(e) => updateLayer(l.id, { fill: e.target.value })} className="h-6 w-10 rounded border border-white/15 bg-transparent" />
          </div>
          <div className="flex items-center justify-between text-xs text-zinc-300">
            <span>Stroke</span>
            <input type="color" value={(l.strokeColor || '#ffffff').startsWith('#') ? l.strokeColor : '#ffffff'} onChange={(e) => updateLayer(l.id, { strokeColor: e.target.value })} className="h-6 w-10 rounded border border-white/15 bg-transparent" />
          </div>
          <RangeRow label="Stroke Width" value={l.strokeWidth || 0} min={0} max={40} step={1} unit="px" onChange={(v) => updateLayer(l.id, { strokeWidth: v })} />
        </div>
      )}

      {/* Image Crop + BG Removal */}
      {l.type === 'image' && (
        <div className="space-y-2.5 border-t border-white/10 pt-3">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => updateLayer(l.id, { flipX: !l.flipX }, false)}
              className="flex h-8 items-center justify-center gap-1 rounded-md border border-white/15 text-[11px] text-zinc-200 hover:border-white/35"
            >
              <FlipHorizontal className="h-3.5 w-3.5" /> Flip H
            </button>
            <button
              type="button"
              onClick={() => updateLayer(l.id, { flipY: !l.flipY }, false)}
              className="flex h-8 items-center justify-center gap-1 rounded-md border border-white/15 text-[11px] text-zinc-200 hover:border-white/35"
            >
              <FlipVertical className="h-3.5 w-3.5" /> Flip V
            </button>
          </div>
          <RangeRow label="Crop Width" value={Math.round((l.cropW ?? 1) * 100)} min={20} max={100} step={1} unit="%" onChange={(v) => updateLayer(l.id, { cropW: v / 100 })} />
          <RangeRow label="Crop Height" value={Math.round((l.cropH ?? 1) * 100)} min={20} max={100} step={1} unit="%" onChange={(v) => updateLayer(l.id, { cropH: v / 100 })} />

          <div className="space-y-2 rounded-lg border border-white/10 bg-black/35 p-2.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
              <Eraser className="h-3.5 w-3.5" /> Background Removal
            </span>
            <RangeRow label="Tolerance" value={bgTolerance} min={8} max={110} step={2} unit="" onChange={setBgTolerance} />
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Key Color</span>
              <input type="color" value={bgSampleColor} onChange={(e) => setBgSampleColor(e.target.value)} className="h-5 w-8 rounded border border-white/15 bg-transparent" />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={isRemovingBg}
                onClick={() => onRemoveBg(true)}
                className="rounded-md bg-white py-1.5 text-[11px] font-semibold text-black hover:bg-zinc-200 disabled:opacity-50"
              >
                {isRemovingBg ? 'Working...' : 'Auto Edges'}
              </button>
              <button
                type="button"
                disabled={isRemovingBg}
                onClick={() => onRemoveBg(false)}
                className="rounded-md border border-white/20 py-1.5 text-[11px] font-medium text-white hover:border-white/45 disabled:opacity-50"
              >
                Key Color
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shadow & Glow */}
      <div className="space-y-2.5 border-t border-white/10 pt-3">
        <span className="text-[11px] font-semibold text-zinc-200">Shadow & Glow</span>
        <label className="flex items-center justify-between text-xs text-zinc-300">
          <span>Drop Shadow</span>
          <input
            type="checkbox"
            checked={l.shadow.enabled}
            onChange={(e) => updateLayer(l.id, { shadow: { ...l.shadow, enabled: e.target.checked } }, false)}
          />
        </label>
        {l.shadow.enabled && (
          <RangeRow
            label="Shadow Blur"
            value={l.shadow.blur}
            min={0}
            max={60}
            step={1}
            unit="px"
            onChange={(v) => updateLayer(l.id, { shadow: { ...l.shadow, blur: v } })}
          />
        )}
        <div className="flex items-center justify-between text-xs text-zinc-300">
          <span>Glow Color</span>
          <input
            type="color"
            value={l.glowColor || '#ffffff'}
            onChange={(e) => updateLayer(l.id, { glowColor: e.target.value })}
            className="h-6 w-10 rounded border border-white/15 bg-transparent"
          />
        </div>
        <RangeRow label="Glow Size" value={l.glowBlur || 0} min={0} max={60} step={1} unit="px" onChange={(v) => updateLayer(l.id, { glowBlur: v })} />
      </div>

      {/* Color & Filters */}
      <div className="space-y-2 border-t border-white/10 pt-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-zinc-200">Filters</span>
          {filterPreview !== 'none' && (
            <button
              type="button"
              onClick={() => updateLayer(l.id, { filters: { ...DEFAULT_FILTERS } }, false)}
              className="text-[10px] text-zinc-400 hover:text-white"
            >
              Reset
            </button>
          )}
        </div>
        <RangeRow label="Brightness" value={f.brightness} min={0} max={200} step={2} unit="%" onChange={(v) => updateLayer(l.id, { filters: { ...f, brightness: v } })} />
        <RangeRow label="Contrast" value={f.contrast} min={0} max={200} step={2} unit="%" onChange={(v) => updateLayer(l.id, { filters: { ...f, contrast: v } })} />
        <RangeRow label="Saturation" value={f.saturation} min={0} max={200} step={2} unit="%" onChange={(v) => updateLayer(l.id, { filters: { ...f, saturation: v } })} />
        <RangeRow label="Hue" value={f.hue} min={-180} max={180} step={2} unit="°" onChange={(v) => updateLayer(l.id, { filters: { ...f, hue: v } })} />
        <RangeRow label="Blur" value={f.blur} min={0} max={20} step={0.5} unit="px" onChange={(v) => updateLayer(l.id, { filters: { ...f, blur: v } })} />
        <RangeRow label="Grayscale" value={f.grayscale} min={0} max={100} step={2} unit="%" onChange={(v) => updateLayer(l.id, { filters: { ...f, grayscale: v } })} />
        <RangeRow label="Sepia" value={f.sepia} min={0} max={100} step={2} unit="%" onChange={(v) => updateLayer(l.id, { filters: { ...f, sepia: v } })} />
      </div>
    </div>
  );
};

const NumInput: React.FC<{ label: string; value: number; onChange: (v: number) => void }> = ({ label, value, onChange }) => (
  <label className="space-y-1 text-[10px] text-zinc-400">
    {label}
    <input
      type="number"
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
      className="font-mono-num h-7 w-full rounded-md border border-white/15 bg-black/50 px-2 text-xs text-white"
    />
  </label>
);

const RangeRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, unit, onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-zinc-400">{label}</span>
      <span className="font-mono-num text-zinc-200">{value}{unit}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="studio-slider"
    />
  </div>
);
