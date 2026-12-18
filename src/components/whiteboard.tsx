import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Circle,
  ClipboardList,
  Copy,
  Diamond,
  Download,
  Eraser,
  Flag,
  Hand,
  Heart,
  Highlighter,
  Lightbulb,
  LocateFixed,
  MousePointer2,
  PenLine,
  Sparkles,
  Square,
  Star,
  StickyNote,
  Target,
  Timer,
  Trash2,
  Undo2,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  Board,
  BoardConnection,
  BoardNodeKind,
  BoardSymbol,
  DrawTool,
  Sticky,
  StickyTone,
  Stroke,
  StrokePoint,
} from "@/lib/types";
import { clamp, nid } from "@/lib/utils";
import { useGoalStore } from "@/lib/store";
import { generateIntelligentPlan } from "@/lib/intelligence";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { FocusTimer } from "@/components/focus-timer";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const PEN_COLORS = [
  { id: "paper", value: "#e7e1d4" },
  { id: "sage", value: "#8aa58c" },
  { id: "stone", value: "#9c9890" },
  { id: "gold", value: "#d4a373" },
  { id: "clay", value: "#d08c78" },
  { id: "sky", value: "#78c9e8" },
  { id: "violet", value: "#b69af2" },
  { id: "rose", value: "#ed91a7" },
  { id: "mint", value: "#76cda8" },
  { id: "orange", value: "#f19a58" },
] as const;

const SIZES: Record<DrawTool, number> = {
  pen: 2.5,
  line: 2.2,
  highlighter: 16,
  eraser: 20,
};

const SYMBOL_ICONS: Record<BoardSymbol, typeof Star> = {
  star: Star,
  target: Target,
  flag: Flag,
  sparkle: Sparkles,
  alert: Zap,
  heart: Heart,
  lightbulb: Lightbulb,
  check: Check,
};

const TONE_CLASSES: Record<StickyTone, { card: string; border: string; bg: string }> = {
  paper: {
    card: "bg-paper text-paper-foreground border-stone/20",
    border: "border-paper-foreground/30",
    bg: "#e7e1d4",
  },
  sage: {
    card: "bg-sage text-sage-foreground border-sage/40",
    border: "border-sage-foreground/40",
    bg: "#8aa58c",
  },
  ink: {
    card: "bg-ink text-foreground border-border",
    border: "border-foreground/30",
    bg: "#161614",
  },
  clay: {
    card: "bg-[#2a1e1c] text-[#f2ded9] border-[#d08c78]/40",
    border: "border-[#d08c78]/50",
    bg: "#d08c78",
  },
  gold: {
    card: "bg-[#282218] text-[#f7e7ce] border-[#d4a373]/40",
    border: "border-[#d4a373]/50",
    bg: "#d4a373",
  },
  sky: {
    card: "bg-[#17242b] text-[#def3fb] border-[#78c9e8]/45",
    border: "border-[#78c9e8]/55",
    bg: "#78c9e8",
  },
  violet: {
    card: "bg-[#211b2b] text-[#eee6ff] border-[#b69af2]/45",
    border: "border-[#b69af2]/55",
    bg: "#b69af2",
  },
  rose: {
    card: "bg-[#2a1c22] text-[#ffe7ed] border-[#ed91a7]/45",
    border: "border-[#ed91a7]/55",
    bg: "#ed91a7",
  },
  mint: {
    card: "bg-[#17251f] text-[#e1f7ed] border-[#76cda8]/45",
    border: "border-[#76cda8]/55",
    bg: "#76cda8",
  },
  orange: {
    card: "bg-[#2a2119] text-[#ffedda] border-[#f19a58]/45",
    border: "border-[#f19a58]/55",
    bg: "#f19a58",
  },
};

function dist(a: StrokePoint, b: StrokePoint) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const pts = stroke.points;
  if (pts.length === 0) return;
  ctx.save();
  if (stroke.tool === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "rgba(0,0,0,1)";
    ctx.fillStyle = "rgba(0,0,0,1)";
  } else if (stroke.tool === "highlighter") {
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = stroke.color;
    ctx.globalAlpha = 0.32;
  } else {
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = stroke.size;

  if (stroke.tool === "line" && pts.length >= 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const head = 12;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - head * Math.cos(angle - 0.4), b.y - head * Math.sin(angle - 0.4));
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - head * Math.cos(angle + 0.4), b.y - head * Math.sin(angle + 0.4));
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (pts.length < 2) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, stroke.size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  ctx.stroke();
  ctx.restore();
}

function paintAll(
  canvas: HTMLCanvasElement,
  strokes: Stroke[],
  live: Stroke | null,
  pan: { x: number; y: number },
  zoom: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // Affine transformation matrix for viewport pan & zoom
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, pan.x * dpr, pan.y * dpr);
  for (const s of strokes) drawStroke(ctx, s);
  if (live) drawStroke(ctx, live);
  ctx.restore();
}

export function Whiteboard({ board }: { board: Board }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<Stroke | null>(null);
  const drawing = useRef(false);

  // Store actions
  const addStroke = useGoalStore((s) => s.addStroke);
  const setBoardStrokes = useGoalStore((s) => s.setBoardStrokes);
  const addSticky = useGoalStore((s) => s.addSticky);
  const updateSticky = useGoalStore((s) => s.updateSticky);
  const removeSticky = useGoalStore((s) => s.removeSticky);
  const addConnection = useGoalStore((s) => s.addConnection);
  const removeConnection = useGoalStore((s) => s.removeConnection);
  const clearBoard = useGoalStore((s) => s.clearBoard);
  const populateBoardWithPlan = useGoalStore((s) => s.populateBoardWithPlan);
  const addGoal = useGoalStore((s) => s.addGoal);
  const addTask = useGoalStore((s) => s.addTask);

  // Viewport Matrix (Affine Transform)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [isSpacePressed, setIsSpacePressed] = useState<boolean>(false);
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0 });

  // Focus Timer state
  const [focusTimerOpen, setFocusTimerOpen] = useState(false);
  const [focusTimerTitle, setFocusTimerTitle] = useState("Board Deep Focus");

  // Interaction mode: "select" (move/connect shapes), "draw" (handwrite), or "pan" (drag canvas)
  const [boardMode, setBoardMode] = useState<"select" | "draw" | "pan">("select");
  const [drawTool, setDrawTool] = useState<DrawTool>("pen");
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[0].value);
  const [activeTone, setActiveTone] = useState<StickyTone>("paper");
  const [live, setLive] = useState<Stroke | null>(null);

  // Connecting state
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [isConnectMode, setIsConnectMode] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Dialogs
  const [confirmClear, setConfirmClear] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [saveAsMarkOpen, setSaveAsMarkOpen] = useState(false);
  const [markTitle, setMarkTitle] = useState("");
  const [markWhy, setMarkWhy] = useState("");

  const strokes = board.strokes;
  const stickies = board.stickies;
  const selectedNode = stickies.find((sticky) => sticky.id === selectedNodeId) ?? null;
  const connections = board.connections || [];

  // Coordinate Conversion: Screen to Infinite Canvas World
  const screenToWorld = useCallback(
    (screenX: number, screenY: number) => {
      const wrap = wrapRef.current;
      if (!wrap) return { x: screenX, y: screenY };
      const r = wrap.getBoundingClientRect();
      return {
        x: (screenX - r.left - pan.x) / zoom,
        y: (screenY - r.top - pan.y) / zoom,
      };
    },
    [pan.x, pan.y, zoom],
  );

  // Canvas scaling with HiDPI support
  const resize = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    paintAll(canvas, strokes, liveRef.current, pan, zoom);
  }, [strokes, pan, zoom]);

  useEffect(() => {
    resize();
    const wrap = wrapRef.current;
    if (!wrap) return;
    const obs = new ResizeObserver(() => resize());
    obs.observe(wrap);
    return () => obs.disconnect();
  }, [resize]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    paintAll(canvas, strokes, live, pan, zoom);
  }, [strokes, live, pan, zoom, board.id]);

  // Spacebar pan mode detection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        setIsSpacePressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpacePressed(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Trackpad pinch-to-zoom & two-finger/wheel pan listener
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = wrap.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      if (e.ctrlKey || e.metaKey) {
        // Pinch-zoom on trackpad or Ctrl+Wheel
        const zoomDelta = -e.deltaY * 0.005;
        setZoom((prevZoom) => {
          const nextZoom = clamp(prevZoom * (1 + zoomDelta), 0.25, 3.0);
          setPan((prevPan) => {
            const worldX = (mouseX - prevPan.x) / prevZoom;
            const worldY = (mouseY - prevPan.y) / prevZoom;
            return {
              x: mouseX - worldX * nextZoom,
              y: mouseY - worldY * nextZoom,
            };
          });
          return nextZoom;
        });
      } else {
        // Normal wheel / two-finger trackpad pan
        setPan((prev) => ({
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };

    wrap.addEventListener("wheel", handleWheel, { passive: false });
    return () => wrap.removeEventListener("wheel", handleWheel);
  }, []);

  // Mobile Touch Gestures: 2-finger Pinch-to-Zoom & Pan
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    let initialDist = 0;
    let initialZoom = 1;
    let initialPan = { x: 0, y: 0 };
    let initialMidpoint = { x: 0, y: 0 };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        initialDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        initialZoom = zoom;
        initialPan = { ...pan };
        initialMidpoint = {
          x: (t1.clientX + t2.clientX) / 2,
          y: (t1.clientY + t2.clientY) / 2,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && initialDist > 0) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const currentMidpoint = {
          x: (t1.clientX + t2.clientX) / 2,
          y: (t1.clientY + t2.clientY) / 2,
        };

        const scaleChange = currentDist / initialDist;
        const nextZoom = clamp(initialZoom * scaleChange, 0.25, 3.0);

        const rect = wrap.getBoundingClientRect();
        const mouseX = initialMidpoint.x - rect.left;
        const mouseY = initialMidpoint.y - rect.top;

        const worldX = (mouseX - initialPan.x) / initialZoom;
        const worldY = (mouseY - initialPan.y) / initialZoom;

        const deltaX = currentMidpoint.x - initialMidpoint.x;
        const deltaY = currentMidpoint.y - initialMidpoint.y;

        setZoom(nextZoom);
        setPan({
          x: mouseX - worldX * nextZoom + deltaX,
          y: mouseY - worldY * nextZoom + deltaY,
        });
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        initialDist = 0;
      }
    };

    wrap.addEventListener("touchstart", onTouchStart, { passive: false });
    wrap.addEventListener("touchmove", onTouchMove, { passive: false });
    wrap.addEventListener("touchend", onTouchEnd);
    return () => {
      wrap.removeEventListener("touchstart", onTouchStart);
      wrap.removeEventListener("touchmove", onTouchMove);
      wrap.removeEventListener("touchend", onTouchEnd);
    };
  }, [pan, zoom]);

  // Pointer drawing & canvas panning
  function onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
    // Check if initiating Pan drag (spacebar, middle click, or pan mode)
    if (isSpacePressed || e.button === 1 || boardMode === "pan") {
      e.preventDefault();
      isPanningRef.current = true;
      panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    if (boardMode !== "draw") return;
    drawing.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = screenToWorld(e.clientX, e.clientY);
    const stroke: Stroke = {
      id: nid(),
      tool: drawTool,
      color: penColor,
      size: SIZES[drawTool],
      points: [p],
    };
    liveRef.current = stroke;
    setLive(stroke);
  }

  function onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
    if (isPanningRef.current) {
      setPan({
        x: e.clientX - panStartRef.current.x,
        y: e.clientY - panStartRef.current.y,
      });
      return;
    }

    if (!drawing.current || !liveRef.current || boardMode !== "draw") return;
    const p = screenToWorld(e.clientX, e.clientY);
    const pts = liveRef.current.points;
    const last = pts[pts.length - 1];
    if (last && dist(last, p) < 1.6 / zoom && liveRef.current.tool !== "line") return;
    const next =
      liveRef.current.tool === "line"
        ? { ...liveRef.current, points: [pts[0], p] }
        : { ...liveRef.current, points: [...pts, p] };
    liveRef.current = next;
    setLive(next);
  }

  function onPointerUp() {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      return;
    }

    if (!drawing.current) return;
    drawing.current = false;
    const stroke = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (stroke && stroke.points.length > 0) addStroke(board.id, stroke);
  }

  function undoDrawing() {
    if (strokes.length === 0) return;
    setBoardStrokes(board.id, strokes.slice(0, -1));
  }

  // Zoom HUD Actions
  const zoomIn = () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const centerX = wrap.clientWidth / 2;
    const centerY = wrap.clientHeight / 2;
    const newZoom = clamp(zoom * 1.25, 0.25, 3.0);
    const worldX = (centerX - pan.x) / zoom;
    const worldY = (centerY - pan.y) / zoom;
    setPan({
      x: centerX - worldX * newZoom,
      y: centerY - worldY * newZoom,
    });
    setZoom(newZoom);
  };

  const zoomOut = () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const centerX = wrap.clientWidth / 2;
    const centerY = wrap.clientHeight / 2;
    const newZoom = clamp(zoom / 1.25, 0.25, 3.0);
    const worldX = (centerX - pan.x) / zoom;
    const worldY = (centerY - pan.y) / zoom;
    setPan({
      x: centerX - worldX * newZoom,
      y: centerY - worldY * newZoom,
    });
    setZoom(newZoom);
  };

  const resetViewport = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    toast("View reset to 100%");
  };

  // Center on existing cards or reset
  const centerView = () => {
    const wrap = wrapRef.current;
    if (!wrap || stickies.length === 0) {
      resetViewport();
      return;
    }
    // Calculate bounding box of all stickies
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    stickies.forEach((s) => {
      minX = Math.min(minX, s.x);
      minY = Math.min(minY, s.y);
      maxX = Math.max(maxX, s.x + s.w);
      maxY = Math.max(maxY, s.y + s.h);
    });

    const contentWidth = maxX - minX || 300;
    const contentHeight = maxY - minY || 300;
    const availableWidth = wrap.clientWidth * 0.8;
    const availableHeight = wrap.clientHeight * 0.8;

    const fitZoom = clamp(Math.min(availableWidth / contentWidth, availableHeight / contentHeight), 0.4, 1.5);
    const centerWorldX = (minX + maxX) / 2;
    const centerWorldY = (minY + maxY) / 2;

    setZoom(fitZoom);
    setPan({
      x: wrap.clientWidth / 2 - centerWorldX * fitZoom,
      y: wrap.clientHeight / 2 - centerWorldY * fitZoom,
    });
    toast("Centered on content");
  };

  // Add new Shape / Card placed in the current viewport center
  function spawnShape(kind: BoardNodeKind = "card", symbol?: BoardSymbol) {
    const wrap = wrapRef.current;
    const w = kind === "circle" ? 120 : kind === "diamond" ? 140 : kind === "pill" ? 180 : 180;
    const h = kind === "circle" ? 120 : kind === "diamond" ? 140 : kind === "pill" ? 64 : 100;

    const centerScreenX = (wrap?.clientWidth ?? 400) / 2;
    const centerScreenY = (wrap?.clientHeight ?? 400) / 2;
    const worldCenter = screenToWorld(centerScreenX, centerScreenY);

    const id = addSticky(board.id, {
      x: Math.round(worldCenter.x - w / 2 + (Math.random() * 40 - 20)),
      y: Math.round(worldCenter.y - h / 2 + (Math.random() * 40 - 20)),
      w,
      h,
      text: kind === "symbol" ? (symbol || "Key Mark") : "",
      tone: activeTone,
      kind,
      symbol,
      status: "todo",
    });
    setSelectedNodeId(id);
    setBoardMode("select");
  }

  function duplicateSelectedNode() {
    if (!selectedNode) return;
    const copy: Omit<Sticky, "id"> = {
      ...selectedNode,
      x: selectedNode.x + 24,
      y: selectedNode.y + 24,
      status: "todo",
      linkedMilestoneId: undefined,
    };
    const duplicateId = addSticky(board.id, copy);
    setSelectedNodeId(duplicateId);
    toast("Board object duplicated");
  }

  function createTaskFromSelectedNode() {
    if (!selectedNode) return;
    const content = selectedNode.text.trim();
    const title = content.split(/\r?\n/).find((line) => line.trim())?.trim().slice(0, 100);
    if (!title) {
      toast("Add text to this board object before creating a task");
      return;
    }
    addTask({
      title,
      note: `From "${board.title}": ${content}`,
      goalId: board.goalId,
      dueAt: null,
      remindAt: null,
    });
    toast("Task added from your board");
  }

  // Join / Connect two nodes
  function handleNodeConnectClick(nodeId: string) {
    if (!connectingFromId) {
      setIsConnectMode(true);
      setConnectingFromId(nodeId);
      toast("Now tap another card or shape to connect");
    } else if (connectingFromId === nodeId) {
      setConnectingFromId(null);
    } else {
      addConnection(board.id, {
        fromId: connectingFromId,
        toId: nodeId,
        label: "",
        style: "arrow",
      });
      setConnectingFromId(null);
      toast("Parts joined with arrow!");
    }
  }

  function createMarkFromBoard() {
    const title = markTitle.trim();
    if (!title) return;
    const milestones = stickies.map((sticky, index) => ({
      title: sticky.text.trim() || `Idea ${index + 1}`,
    }));
    const goalId = addGoal({
      title,
      why: markWhy.trim() || "A plan captured from this brainstorm.",
      kind: "project",
      target: Math.max(1, milestones.length),
      unit: "steps",
      deadline: null,
      milestones,
      boardId: board.id,
    });
    const savedGoal = useGoalStore.getState().goals.find((goal) => goal.id === goalId);
    if (savedGoal) {
      stickies.forEach((sticky, index) => {
        const milestone = savedGoal.milestones[index];
        if (milestone) updateSticky(board.id, sticky.id, { linkedMilestoneId: milestone.id });
      });
    }
    setSaveAsMarkOpen(false);
    toast("Mark created from your brainstorm");
  }

  // Open Focus Timer for a node
  function handleOpenFocusTimer(title: string) {
    setFocusTimerTitle(title);
    setFocusTimerOpen(true);
    toast(`Pomodoro Focus Timer primed for: ${title}`);
  }

  // AI Intelligent Plan Generation for Board
  function applyAiPlan() {
    if (!aiPrompt.trim()) return;
    const suggestion = generateIntelligentPlan(aiPrompt);

    const generatedStickies: Sticky[] = suggestion.boardNodes.map((n) => ({
      id: nid(),
      text: n.text,
      kind: n.kind,
      tone: n.tone,
      symbol: n.symbol,
      x: n.x,
      y: n.y,
      w: n.w,
      h: n.h,
      status: "todo",
    }));

    const generatedConnections: BoardConnection[] = suggestion.boardConnections.map((c) => ({
      id: nid(),
      fromId: generatedStickies[c.fromIdx]?.id || generatedStickies[0].id,
      toId: generatedStickies[c.toIdx]?.id || generatedStickies[1].id,
      label: c.label,
      style: "arrow",
    }));

    populateBoardWithPlan(board.id, generatedStickies, generatedConnections);
    setAiModalOpen(false);
    setAiPrompt("");
    centerView();
    toast("Intelligent visual plan mapped onto board!");
  }

  // Export board as PNG
  function exportBoardImage() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${board.title || "waymaker-board"}-${Date.now()}.png`;
    a.click();
    toast("Board snapshot exported");
  }

  return (
    <div className="flex h-full min-h-0 flex-col relative select-none">
      {/* Top Banner Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card/75 px-3 py-1.5 backdrop-blur-md z-30">
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Mode Switcher */}
          <div className="flex rounded-md border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => {
                setBoardMode("select");
                setConnectingFromId(null);
                setIsConnectMode(false);
              }}
              className={cn(
                "flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition-colors",
                boardMode === "select"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <MousePointer2 className="size-3.5" />
              <span>Plan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setConnectingFromId(null);
                setIsConnectMode((active) => !active);
                setBoardMode("select");
              }}
              aria-pressed={isConnectMode}
              className={cn(
                "flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition-colors",
                isConnectMode
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
              title="Tap one shape, then another, to connect them"
            >
              <ArrowRight className="size-3.5" />
              <span>Connect</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsConnectMode(false);
                setConnectingFromId(null);
                setBoardMode("draw");
              }}
              className={cn(
                "flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition-colors",
                boardMode === "draw"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <PenLine className="size-3.5" />
              <span>Handwrite</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsConnectMode(false);
                setConnectingFromId(null);
                setBoardMode("pan");
              }}
              className={cn(
                "flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition-colors",
                boardMode === "pan"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
              title="Pan canvas (or hold Spacebar + drag)"
            >
              <Hand className="size-3.5" />
              <span className="hidden sm:inline">Pan</span>
            </button>
          </div>

          {isConnectMode && (
            <div className="flex items-center gap-1.5 rounded-full border border-primary/50 bg-primary/10 px-2 py-0.5 text-xs text-primary animate-pulse">
              <span>{connectingFromId ? "Tap a second shape to join" : "Tap a shape to start connecting"}</span>
              <button
                type="button"
                onClick={() => {
                  setConnectingFromId(null);
                  setIsConnectMode(false);
                }}
                aria-label="Cancel connecting"
                className="hover:opacity-75"
              >
                <X className="size-3" />
              </button>
            </div>
          )}
        </div>

        {/* Right Action Buttons */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Focus Timer Trigger Button */}
          <Button
            type="button"
            size="sm"
            variant={focusTimerOpen ? "default" : "outline"}
            className={cn("h-7 gap-1.5 text-xs", focusTimerOpen ? "bg-emerald-600 hover:bg-emerald-500 text-white" : "")}
            onClick={() => setFocusTimerOpen(!focusTimerOpen)}
            title="Toggle Deep Focus Timer (Pomodoro)"
          >
            <Timer className="size-3.5 text-emerald-400" />
            <span className="hidden md:inline">Focus Timer</span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1 text-xs"
            aria-label="Brainstorm ideas"
            onClick={() => setAiModalOpen(true)}
          >
            <Sparkles className="size-3 text-sage" />
            <span className="hidden sm:inline">Brainstorm</span>
          </Button>

          {board.stickies.length > 0 && !board.goalId ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 gap-1 text-xs"
              aria-label="Save this plan as a Mark"
              title="Save this plan as a project Mark"
              onClick={() => {
                setMarkTitle(board.title);
                setMarkWhy("");
                setSaveAsMarkOpen(true);
              }}
            >
              <Flag className="size-3.5" />
              <span>Save as Mark</span>
            </Button>
          ) : null}

          {selectedNode ? (
            <>
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                onClick={duplicateSelectedNode}
                title="Duplicate selected object"
                aria-label="Duplicate selected object"
              >
                <Copy className="size-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-xs"
                onClick={createTaskFromSelectedNode}
                title="Create a task from this board object"
                aria-label="Create a task from this board object"
              >
                <ClipboardList className="size-3.5" />
                <span className="hidden sm:inline">Make task</span>
              </Button>
            </>
          ) : null}

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={exportBoardImage}
            title="Download PNG Snapshot"
          >
            <Download className="size-3.5" />
          </Button>

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={() => setConfirmClear(true)}
            title="Clear Board"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Main Board Canvas & Shape Layer */}
      <div
        ref={wrapRef}
        className={cn(
          "relative min-h-0 flex-1 overflow-hidden bg-ink touch-none select-none",
          isSpacePressed || boardMode === "pan" ? "cursor-grab active:cursor-grabbing" : "",
        )}
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, color-mix(in oklab, var(--color-foreground) 9%, transparent) 1.2px, transparent 0)",
          backgroundPosition: `${pan.x}px ${pan.y}px`,
          backgroundSize: `${Math.max(12, Math.round(24 * zoom))}px ${Math.max(12, Math.round(24 * zoom))}px`,
        }}
      >
        {/* Floating Focus Timer Widget (Draggable / Dockable HUD) */}
        {focusTimerOpen && (
          <div className="absolute top-3 right-3 z-40 max-w-xs animate-in fade-in zoom-in-95 duration-200">
            <FocusTimer
              initialTitle={focusTimerTitle}
              onClose={() => setFocusTimerOpen(false)}
            />
          </div>
        )}

        {/* Floating Canvas Viewport HUD (Zoom & Center Controls) */}
        <div className="absolute bottom-3 right-3 z-30 flex items-center gap-1 bg-card/85 backdrop-blur-md border border-border/80 rounded-xl p-1 shadow-lg text-xs">
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="size-7"
            onClick={zoomOut}
            title="Zoom Out"
          >
            <ZoomOut className="size-3.5" />
          </Button>

          <button
            type="button"
            onClick={resetViewport}
            className="px-2 py-1 font-mono font-medium text-xs text-foreground hover:bg-secondary/60 rounded-md transition"
            title="Click to reset to 100%"
          >
            {Math.round(zoom * 100)}%
          </button>

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="size-7"
            onClick={zoomIn}
            title="Zoom In"
          >
            <ZoomIn className="size-3.5" />
          </Button>

          <div className="h-4 w-px bg-border mx-0.5" />

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className="size-7"
            onClick={centerView}
            title="Fit content / Center view"
          >
            <LocateFixed className="size-3.5 text-sage" />
          </Button>
        </div>

        {/* Transformed Infinite World Layer: SVG Connectors + Interactive Nodes */}
        <div
          className="absolute inset-0 pointer-events-none origin-top-left"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0px) scale(${zoom})`,
            transformOrigin: "0 0",
            width: "100%",
            height: "100%",
          }}
        >
          {/* SVG Connectors Layer */}
          <svg className="pointer-events-none absolute inset-0 size-full overflow-visible z-5">
            <defs>
              <marker
                id="arrowhead"
                markerWidth="8"
                markerHeight="6"
                refX="7"
                refY="3"
                orient="auto"
              >
                <polygon points="0 0, 8 3, 0 6" fill="var(--color-muted-foreground)" />
              </marker>
              <marker
                id="arrowhead-active"
                markerWidth="8"
                markerHeight="6"
                refX="7"
                refY="3"
                orient="auto"
              >
                <polygon points="0 0, 8 3, 0 6" fill="var(--color-primary)" />
              </marker>
            </defs>
            {connections.map((c) => {
              const from = stickies.find((s) => s.id === c.fromId);
              const to = stickies.find((s) => s.id === c.toId);
              if (!from || !to) return null;

              const x1 = from.x + from.w / 2;
              const y1 = from.y + from.h / 2;
              const x2 = to.x + to.w / 2;
              const y2 = to.y + to.h / 2;

              // Calculate bezier control curvature
              const dx = x2 - x1;
              const cx1 = x1 + dx * 0.4;
              const cy1 = y1;
              const cx2 = x1 + dx * 0.6;
              const cy2 = y2;
              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;

              return (
                <g key={c.id} className="group pointer-events-auto cursor-pointer">
                  <path
                    d={`M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="var(--color-muted-foreground)"
                    strokeWidth="2"
                    strokeDasharray={c.style === "dashed" ? "5 4" : undefined}
                    markerEnd="url(#arrowhead)"
                    className="transition-all hover:stroke-primary hover:stroke-[3px]"
                  />
                  {c.label && (
                    <text
                      x={midX}
                      y={midY - 6}
                      fill="var(--color-foreground)"
                      fontSize="11"
                      textAnchor="middle"
                      className="font-medium bg-card px-1"
                    >
                      {c.label}
                    </text>
                  )}
                  {/* Delete connector hover badge */}
                  <circle
                    cx={midX}
                    cy={midY}
                    r="12"
                    role="button"
                    tabIndex={0}
                    aria-label="Remove this connection"
                    className="fill-background stroke-border"
                    onClick={() => removeConnection(board.id, c.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") removeConnection(board.id, c.id);
                    }}
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    fontSize="12"
                    textAnchor="middle"
                    fill="var(--color-destructive)"
                    className="font-bold"
                    onClick={() => removeConnection(board.id, c.id)}
                  >
                    ×
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Draggable Planning Shapes and Cards */}
          {stickies.map((s) => (
            <InteractiveNode
              key={s.id}
              node={s}
              zoom={zoom}
              pan={pan}
              isSelected={selectedNodeId === s.id}
              isConnecting={connectingFromId === s.id}
              connectionMode={isConnectMode}
              boundsRef={wrapRef}
              onSelect={() => setSelectedNodeId(s.id)}
              onConnect={() => handleNodeConnectClick(s.id)}
              onFocusTimer={handleOpenFocusTimer}
              onChange={(patch) => updateSticky(board.id, s.id, patch)}
              onRemove={() => removeSticky(board.id, s.id)}
            />
          ))}
        </div>

        {/* Handwriting Canvas Layer */}
        <canvas
          ref={canvasRef}
          className={cn(
            "absolute inset-0 size-full z-10",
            boardMode === "draw"
              ? "cursor-crosshair pointer-events-auto"
              : isSpacePressed || boardMode === "pan"
                ? "cursor-grab active:cursor-grabbing pointer-events-auto"
                : "pointer-events-none",
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
      </div>

      {/* Bottom Toolbars & Palettes */}
      <div className="flex shrink-0 items-center justify-between border-t border-border bg-card px-3 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] z-20">
        {boardMode === "select" || boardMode === "pan" ? (
          /* Shapes & Parts Spawning Toolbar */
          <div className="flex flex-1 items-center gap-1.5 overflow-x-auto">
            <span className="text-xs font-medium text-muted-foreground mr-1">Add:</span>
            <ShapeSpawnBtn onClick={() => spawnShape("card")} icon={StickyNote} label="Note Card" />
            <ShapeSpawnBtn onClick={() => spawnShape("rectangle")} icon={Square} label="Step / Block" />
            <ShapeSpawnBtn onClick={() => spawnShape("circle")} icon={Circle} label="Milestone" />
            <ShapeSpawnBtn onClick={() => spawnShape("diamond")} icon={Diamond} label="Decision" />
            <ShapeSpawnBtn onClick={() => spawnShape("pill")} icon={Sparkles} label="Rule / Pill" />

            <div className="mx-1.5 h-5 w-px bg-border" />

            {/* Quick Symbols */}
            <span className="text-xs font-medium text-muted-foreground mr-1">Symbol:</span>
            <ShapeSpawnBtn onClick={() => spawnShape("symbol", "star")} icon={Star} label="Star" />
            <ShapeSpawnBtn onClick={() => spawnShape("symbol", "target")} icon={Target} label="Target" />
            <ShapeSpawnBtn onClick={() => spawnShape("symbol", "flag")} icon={Flag} label="Flag" />
            <ShapeSpawnBtn onClick={() => spawnShape("symbol", "lightbulb")} icon={Lightbulb} label="Idea" />

            <div className="mx-1.5 h-5 w-px bg-border" />

            {/* Tone Selector */}
            <div className="flex items-center gap-1">
              {(["paper", "sage", "ink", "gold", "clay", "sky", "violet", "rose", "mint", "orange"] as StickyTone[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-label={`Set selected object color to ${t}`}
                  aria-pressed={selectedNode ? selectedNode.tone === t : activeTone === t}
                  title={selectedNode ? `Color selected object ${t}` : `New objects use ${t}`}
                  onClick={() => {
                    setActiveTone(t);
                    if (selectedNode) updateSticky(board.id, selectedNode.id, { tone: t });
                  }}
                  className={cn(
                    "size-5.5 rounded-full border transition-transform",
                    (selectedNode ? selectedNode.tone === t : activeTone === t)
                      ? "scale-115 border-primary ring-1 ring-primary"
                      : "border-border",
                  )}
                  style={{ background: TONE_CLASSES[t].bg }}
                />
              ))}
            </div>
          </div>
        ) : (
          /* Handwriting & Drawing Toolbar */
          <div className="flex flex-1 items-center gap-2 overflow-x-auto">
            <div className="flex items-center gap-1">
              <DrawToolBtn active={drawTool === "pen"} onClick={() => setDrawTool("pen")} label="Pen">
                <PenLine className="size-4" />
              </DrawToolBtn>
              <DrawToolBtn active={drawTool === "line"} onClick={() => setDrawTool("line")} label="Straight Arrow">
                <ArrowUpRight className="size-4" />
              </DrawToolBtn>
              <DrawToolBtn
                active={drawTool === "highlighter"}
                onClick={() => setDrawTool("highlighter")}
                label="Highlighter"
              >
                <Highlighter className="size-4" />
              </DrawToolBtn>
              <DrawToolBtn active={drawTool === "eraser"} onClick={() => setDrawTool("eraser")} label="Eraser">
                <Eraser className="size-4" />
              </DrawToolBtn>
            </div>

            <div className="mx-1 h-5 w-px bg-border" />

            <div className="flex items-center gap-1.5">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-label={c.id}
                  onClick={() => setPenColor(c.value)}
                  className={cn(
                    "size-5.5 rounded-full border transition-transform",
                    penColor === c.value ? "scale-120 border-primary ring-1 ring-primary" : "border-border",
                  )}
                  style={{ background: c.value }}
                />
              ))}
            </div>

            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              onClick={undoDrawing}
              disabled={strokes.length === 0}
              className="ml-auto"
              title="Undo Stroke"
            >
              <Undo2 className="size-3.5" />
            </Button>
          </div>
        )}
      </div>

      {/* AI Brainstorm / Plan Generator Drawer */}
      <Drawer open={aiModalOpen} onOpenChange={setAiModalOpen}>
        <DrawerContent className="max-w-md mx-auto">
          <DrawerHeader>
            <DrawerTitle className="flex items-center gap-2 font-display text-xl italic">
              <Sparkles className="size-5 text-sage" />
              <span>Intelligent Plan Architect</span>
            </DrawerTitle>
            <DrawerDescription>
              Describe your idea, goal, or creative project. The intelligent engine will construct a connected
              concept map with milestones, obstacles, and next actions directly on this board. Plans save here
              automatically; choose “Save as Mark” to turn the ideas into project steps.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="py-2">
            <Input
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g. Build an offline habit tracker, Run 10k in 6 weeks, Launch design newsletter"
              onKeyDown={(e) => {
                if (e.key === "Enter") applyAiPlan();
              }}
              autoFocus
            />
          </DrawerBody>
          <DrawerFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setAiModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={applyAiPlan} className="gap-1.5">
              <Sparkles className="size-4" />
              <span>Map onto Board</span>
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Drawer open={saveAsMarkOpen} onOpenChange={setSaveAsMarkOpen}>
        <DrawerContent className="max-w-md mx-auto">
          <DrawerHeader>
            <DrawerTitle className="flex items-center gap-2 font-display text-xl italic">
              <Flag className="size-5 text-sage" />
              <span>Save this plan as a Mark</span>
            </DrawerTitle>
            <DrawerDescription>
              Save this brainstorm as a project Mark. Its ideas become milestones, and your board stays linked and intact.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="flex flex-col gap-3 py-2">
            <label className="grid gap-1.5 text-xs font-medium">
              Mark title
              <Input value={markTitle} onChange={(event) => setMarkTitle(event.target.value)} placeholder="Name this Mark" maxLength={100} />
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              Why it matters
              <Input value={markWhy} onChange={(event) => setMarkWhy(event.target.value)} placeholder="Optional" maxLength={240} />
            </label>
            <p className="text-xs text-muted-foreground">{stickies.length} idea{stickies.length === 1 ? "" : "s"} will be added as project milestones.</p>
          </DrawerBody>
          <DrawerFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setSaveAsMarkOpen(false)}>Cancel</Button>
            <Button onClick={createMarkFromBoard} disabled={!markTitle.trim()}><Flag className="size-4" />Save Mark</Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Confirm Clear Alert */}
      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset this visual board?</AlertDialogTitle>
            <AlertDialogDescription>
              All handwritten strokes and planned shapes will be cleared from this board.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={() => {
                clearBoard(board.id);
                setConfirmClear(false);
              }}
            >
              Clear
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// Draggable Interactive Node / Shape
function InteractiveNode({
  node,
  zoom,
  pan,
  isSelected,
  isConnecting,
  connectionMode,
  boundsRef,
  onSelect,
  onConnect,
  onFocusTimer,
  onChange,
  onRemove,
}: {
  node: Sticky;
  zoom: number;
  pan: { x: number; y: number };
  isSelected: boolean;
  isConnecting: boolean;
  connectionMode: boolean;
  boundsRef: { current: HTMLDivElement | null };
  onSelect: () => void;
  onConnect: () => void;
  onFocusTimer: (title: string) => void;
  onChange: (patch: Partial<Sticky>) => void;
  onRemove: () => void;
}) {
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const pos = useRef({ x: node.x, y: node.y });
  const elRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const kind = node.kind || "card";

  useEffect(() => {
    const textarea = textRef.current;
    if (!textarea) return;
    const frame = window.requestAnimationFrame(() => {
      let fontSize = 14;
      textarea.style.fontSize = `${fontSize}px`;
      textarea.style.lineHeight = "1.25";
      while (fontSize > 9 && textarea.scrollHeight > textarea.clientHeight + 1) {
        fontSize -= 1;
        textarea.style.fontSize = `${fontSize}px`;
      }
      textarea.style.overflowY =
        textarea.scrollHeight > textarea.clientHeight + 1 ? "auto" : "hidden";
    });
    return () => window.cancelAnimationFrame(frame);
  }, [node.text, node.w, node.h, kind]);

  useEffect(() => {
    pos.current = { x: node.x, y: node.y };
  }, [node.x, node.y]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (
      (e.target as HTMLElement).tagName === "TEXTAREA" ||
      (e.target as HTMLElement).tagName === "BUTTON" ||
      (e.target as HTMLElement).closest("button")
    ) {
      return;
    }
    onSelect();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);

    const wrap = boundsRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const worldMouseX = (e.clientX - rect.left - pan.x) / zoom;
    const worldMouseY = (e.clientY - rect.top - pan.y) / zoom;
    drag.current = { dx: worldMouseX - pos.current.x, dy: worldMouseY - pos.current.y };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !boundsRef.current) return;
    const rect = boundsRef.current.getBoundingClientRect();
    const worldMouseX = (e.clientX - rect.left - pan.x) / zoom;
    const worldMouseY = (e.clientY - rect.top - pan.y) / zoom;

    const nextX = Math.round(worldMouseX - drag.current.dx);
    const nextY = Math.round(worldMouseY - drag.current.dy);

    pos.current = { x: nextX, y: nextY };
    if (elRef.current) {
      elRef.current.style.left = `${nextX}px`;
      elRef.current.style.top = `${nextY}px`;
    }
  }

  function onPointerUp() {
    if (!drag.current) return;
    drag.current = null;
    onChange({ x: pos.current.x, y: pos.current.y });
  }

  const tone = TONE_CLASSES[node.tone || "paper"];
  const SymbolIcon = node.symbol ? SYMBOL_ICONS[node.symbol] : null;

  return (
    <div
      ref={elRef}
      className={cn(
        "absolute z-20 flex flex-col p-2.5 shadow-md transition-shadow cursor-grab active:cursor-grabbing pointer-events-auto",
        tone.card,
        kind === "circle" ? "rounded-full items-center justify-center text-center aspect-square" : "",
        kind === "diamond" ? "rotate-45 aspect-square items-center justify-center" : "",
        kind === "pill" ? "rounded-full px-4 py-2" : "rounded-xl border",
        kind === "card" ? "rounded-lg" : "",
        isSelected ? "ring-2 ring-primary shadow-lg" : "",
        isConnecting ? "ring-2 ring-emerald-500 animate-pulse" : "",
      )}
      style={{
        left: node.x,
        top: node.y,
        width: node.w,
        height: node.h,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("button")) return;
        if (connectionMode) onConnect();
        else onSelect();
      }}
    >
      <div className={cn("flex w-full flex-col h-full", kind === "diamond" ? "-rotate-45" : "")}>
        {/* Node Header Controls */}
        <div className="flex items-center justify-between pb-1 gap-1 text-xs opacity-75 hover:opacity-100">
          <div className="flex items-center gap-1.5 min-w-0">
            {SymbolIcon && <SymbolIcon className="size-3.5 shrink-0" />}
            {kind === "rectangle" && (
              <button
                type="button"
                onClick={() => onChange({ status: node.status === "done" ? "todo" : "done" })}
                className={cn(
                  "size-3.5 rounded-sm border flex items-center justify-center text-[9px]",
                  node.status === "done" ? "bg-primary text-primary-foreground border-primary" : "border-current",
                )}
              >
                {node.status === "done" && "✓"}
              </button>
            )}
            <span className="truncate text-[10px] uppercase font-semibold tracking-wider opacity-60">
              {kind === "symbol" ? (node.symbol || "Symbol") : kind}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {/* Focus Timer Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFocusTimer(node.text || `${kind} step`);
              }}
              title="Start Focus Session on this step"
              className="flex size-8 items-center justify-center rounded-full hover:bg-emerald-500/20 hover:text-emerald-400 transition-colors"
            >
              <Timer className="size-3" />
            </button>

            {/* Join / Connect Anchor Button */}
            <button
              type="button"
              onClick={onConnect}
              title="Join / Connect to another part"
              className={cn(
                "flex size-8 items-center justify-center rounded-full transition-colors",
                isConnecting ? "bg-emerald-500 text-white" : "hover:bg-foreground/10",
              )}
            >
              <ArrowRight className="size-3" />
            </button>

            <button
              type="button"
              onClick={onRemove}
              className="flex size-8 items-center justify-center rounded-full hover:bg-destructive/20 hover:text-destructive"
              title="Remove"
            >
              <X className="size-3" />
            </button>
          </div>
        </div>

        {/* Text Area / Content */}
        <textarea
          ref={textRef}
          value={node.text}
          onChange={(e) => onChange({ text: e.target.value })}
          aria-label={`Text for ${kind} object`}
          placeholder={
            kind === "circle"
              ? "Milestone name…"
              : kind === "diamond"
                ? "Key decision…"
                : "Plan thought, step, or insight…"
          }
          className={cn(
            "min-h-0 w-full flex-1 resize-none overflow-y-auto bg-transparent text-sm leading-snug outline-none placeholder:opacity-40 [overflow-wrap:anywhere]",
            kind === "circle" || kind === "diamond" ? "text-center" : "",
            node.status === "done" ? "line-through opacity-60" : "",
          )}
        />
      </div>
    </div>
  );
}

function ShapeSpawnBtn({
  onClick,
  icon: Icon,
  label,
}: {
  onClick: () => void;
  icon: typeof Square;
  label: string;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      onClick={onClick}
      className="h-8 gap-1.5 px-2 text-xs font-normal"
      title={`Add ${label}`}
    >
      <Icon className="size-3.5" />
      <span className="hidden md:inline">{label}</span>
    </Button>
  );
}

function DrawToolBtn({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md transition-colors",
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}
