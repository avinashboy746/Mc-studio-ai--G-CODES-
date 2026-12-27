import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Grid3X3,
  Layers,
  Maximize2,
  Minimize2,
  RotateCcw,
  Scan,
  SunMedium,
} from 'lucide-react';
import { MinecraftRig } from '../engine/minecraftRig';
import { CAMERA_PRESETS } from '../engine/presets';
import {
  BackgroundSettings,
  BodyPartId,
  CharacterSettings,
  EXPORT_RESOLUTIONS,
  ExportSettings,
  LightingSettings,
  PoseData,
  ViewportHandle,
} from '../types/studio';

interface Viewport3DProps {
  skinDataUrl: string;
  pose: PoseData;
  character: CharacterSettings;
  background: BackgroundSettings;
  lighting: LightingSettings;
  selectedPart: BodyPartId;
  onSelectPart: (part: BodyPartId) => void;
  onToggleGrid: () => void;
  onToggleGround: () => void;
  onToggleShadows: () => void;
  onToggleFullscreen: () => void;
  isFullscreen: boolean;
}

const BG_COLOR_MAP: Record<string, string> = {
  greenscreen: '#00b140',
  bluescreen: '#0047bb',
  white: '#ffffff',
  black: '#080a10',
};

// Reusable math objects outside render loop
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _mouse = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Viewport3D = React.forwardRef<ViewportHandle, Viewport3DProps>(
  (
    {
      skinDataUrl,
      pose,
      character,
      background,
      lighting,
      selectedPart,
      onSelectPart,
      onToggleGrid,
      onToggleGround,
      onToggleShadows,
      onToggleFullscreen,
      isFullscreen,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const mountRef = useRef<HTMLDivElement>(null);
    const [showSelectionBox, setShowSelectionBox] = useState(true);
    const [contextLost, setContextLost] = useState(false);

    // Refs to keep latest state inside event handlers without tearing down WebGL
    const onSelectPartRef = useRef(onSelectPart);
    onSelectPartRef.current = onSelectPart;

    const latestRef = useRef({
      background,
      character,
      lighting,
      showSelectionBox,
    });
    latestRef.current = {
      background,
      character,
      lighting,
      showSelectionBox,
    };

    const sceneApiRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      rig: MinecraftRig;
      grid: THREE.GridHelper;
      ground: THREE.Mesh;
      groundMat: THREE.ShadowMaterial;
      pedestal: THREE.Mesh;
      hemiLight: THREE.HemisphereLight;
      ambientLight: THREE.AmbientLight;
      keyLight: THREE.DirectionalLight;
      fillLight: THREE.DirectionalLight;
      rimLight: THREE.DirectionalLight;
      requestRender: () => void;
      startCameraTransition: (pos: [number, number, number], target: [number, number, number]) => void;
    } | null>(null);

    // Mount Three.js scene once
    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      const isSoftwareGl = detectSoftwareGl();

      const scene = new THREE.Scene();

      const width = mount.clientWidth || 800;
      const height = mount.clientHeight || 600;

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
      const initPreset = CAMERA_PRESETS.isometric;
      camera.position.set(...initPreset.position);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      mount.appendChild(renderer.domElement);

      // Studio environment reflections for diamond sword / iron armor / shield
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      // Controls
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...initPreset.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.enablePan = true;
      controls.enableZoom = true;
      controls.minDistance = 1.2;
      controls.maxDistance = 14;
      controls.maxPolarAngle = Math.PI * 0.92;
      controls.update();

      // Lights
      const hemiLight = new THREE.HemisphereLight(0xa5b4fc, 0x1e1b4b, 0.45);
      scene.add(hemiLight);

      const ambientLight = new THREE.AmbientLight(0x9fb4e8, 0.55);
      scene.add(ambientLight);

      const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.1);
      keyLight.position.set(3.2, 5.2, 3.8);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 20;
      const d = 3.2;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xa5b4fc, 0.9);
      fillLight.position.set(-4.0, 2.4, 2.5);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.5);
      rimLight.position.set(-1.5, 3.6, -4.5);
      scene.add(rimLight);

      // Subtle floor grid
      const grid = new THREE.GridHelper(10, 20, 0x6d28d9, 0x1e293b);
      grid.position.y = 0.002;
      const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
      gridMats.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.38;
        m.depthWrite = false;
      });
      scene.add(grid);

      // Shadow-catcher ground plane (works cleanly on transparent exports!)
      const groundMat = new THREE.ShadowMaterial({
        color: 0x05060b,
        opacity: 0.45,
      });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = 0;
      ground.receiveShadow = true;
      scene.add(ground);

      // Subtle dark circular studio plinth for visual grounding (hidden on transparent export)
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: 0x131826,
        roughness: 0.85,
        metalness: 0.15,
        transparent: true,
        opacity: 0.55,
      });
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.28, 0.04, 48), pedestalMat);
      pedestal.position.y = -0.022;
      pedestal.receiveShadow = true;
      scene.add(pedestal);

      // Character rig
      const rig = new MinecraftRig();
      scene.add(rig.root);

      // On-demand render scheduler with software WebGL fenceSync pacing
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let transitionActive = false;
      let lastTime = performance.now();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || !gl.fenceSync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function requestRender() {
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          renderDirty = false;
          const dt = Math.min((now - lastTime) / 1000, 0.1);
          lastTime = now;

          let needsAnother = false;

          if (transitionActive) {
            const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-10 * dt);
            camera.position.lerp(_targetPos, alpha);
            controls.target.lerp(_targetLook, alpha);
            if (
              camera.position.distanceTo(_targetPos) < 0.015 &&
              controls.target.distanceTo(_targetLook) < 0.015
            ) {
              camera.position.copy(_targetPos);
              controls.target.copy(_targetLook);
              transitionActive = false;
            } else {
              needsAnother = true;
            }
          }

          if (controls.update() && controls.enableDamping) {
            needsAnother = true;
          }

          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (renderDirty || needsAnother) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      function startCameraTransition(pos: [number, number, number], target: [number, number, number]) {
        _targetPos.set(...pos);
        _targetLook.set(...target);
        transitionActive = true;
        requestRender();
      }

      controls.addEventListener('change', requestRender);
      controls.addEventListener('start', () => {
        transitionActive = false;
      });

      // Pointer click-to-select body part
      let downX = 0;
      let downY = 0;
      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };
      const onPointerUp = (e: PointerEvent) => {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
        const rect = renderer.domElement.getBoundingClientRect();
        _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_mouse, camera);
        const hits = _raycaster.intersectObjects(rig.raycastTargets, false);
        if (hits.length > 0) {
          const part = hits[0].object.userData.bodyPart as BodyPartId | undefined;
          if (part) {
            onSelectPartRef.current(part);
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // WebGL context loss safety
      const onContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      // ResizeObserver for crisp layout transitions
      const resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.max(1, Math.floor(entry.contentRect.width));
          const h = Math.max(1, Math.floor(entry.contentRect.height));
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          requestRender();
        }
      });
      resizeObserver.observe(mount);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      sceneApiRef.current = {
        renderer,
        scene,
        camera,
        controls,
        rig,
        grid,
        ground,
        groundMat,
        pedestal,
        hemiLight,
        ambientLight,
        keyLight,
        fillLight,
        rimLight,
        requestRender,
        startCameraTransition,
      };

      requestRender();

      return () => {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        controls.dispose();
        rig.dispose();
        envTex.dispose();
        grid.geometry.dispose();
        gridMats.forEach((m) => m.dispose());
        ground.geometry.dispose();
        groundMat.dispose();
        pedestal.geometry.dispose();
        pedestalMat.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
        sceneApiRef.current = null;
      };
    }, []);

    // Update skin texture
    useEffect(() => {
      const api = sceneApiRef.current;
      if (!api || !skinDataUrl) return;
      let cancelled = false;
      api.rig
        .setSkinDataUrl(skinDataUrl, api.renderer.capabilities.getMaxAnisotropy())
        .then(() => {
          if (!cancelled) api.requestRender();
        });
      return () => {
        cancelled = true;
      };
    }, [skinDataUrl]);

    // Update pose, arm model, outer layers, props, grid & ground
    useEffect(() => {
      const api = sceneApiRef.current;
      if (!api) return;
      api.rig.setArmModel(character.armModel);
      api.rig.setOuterLayerVisible(character.showOuterLayer);
      api.rig.setProps(character.rightHandProp, character.leftHandProp);
      api.rig.applyPose(pose, character.yOffset, character.bodyYaw);
      api.grid.visible = character.showGrid;
      api.ground.visible = character.showGround;
      api.pedestal.visible = character.showGround && background.mode !== 'transparent';
      api.requestRender();
    }, [pose, character, background.mode]);

    // Update selection wireframe
    useEffect(() => {
      const api = sceneApiRef.current;
      if (!api) return;
      api.rig.setSelectedPart(selectedPart);
      api.rig.setSelectionHelperVisible(showSelectionBox);
      api.requestRender();
    }, [selectedPart, showSelectionBox]);

    // Update lighting rig
    useEffect(() => {
      const api = sceneApiRef.current;
      if (!api) return;
      api.ambientLight.color.set(lighting.ambientColor);
      api.ambientLight.intensity = lighting.ambientIntensity;
      api.hemiLight.color.set(lighting.ambientColor);
      api.hemiLight.intensity = lighting.ambientIntensity * 0.6;

      api.keyLight.color.set(lighting.keyColor);
      api.keyLight.intensity = lighting.keyIntensity;

      const az = THREE.MathUtils.degToRad(lighting.keyAzimuth);
      const el = THREE.MathUtils.degToRad(lighting.keyElevation);
      const radius = 6.5;
      api.keyLight.position.set(
        Math.sin(az) * Math.cos(el) * radius,
        Math.sin(el) * radius,
        Math.cos(az) * Math.cos(el) * radius
      );

      api.fillLight.color.set(lighting.fillColor);
      api.fillLight.intensity = lighting.fillIntensity;

      api.rimLight.color.set(lighting.rimColor);
      api.rimLight.intensity = lighting.rimIntensity;

      const isSw = !api.renderer.shadowMap.enabled;
      api.keyLight.castShadow = !isSw && lighting.shadowsEnabled;
      api.groundMat.opacity = lighting.shadowsEnabled ? lighting.shadowOpacity : 0;
      api.requestRender();
    }, [lighting]);

    // Expose camera presets and real high-res PNG exporter to App
    useImperativeHandle(ref, () => ({
      applyCameraPreset(presetId) {
        const api = sceneApiRef.current;
        if (!api) return;
        const p = CAMERA_PRESETS[presetId];
        if (p) api.startCameraTransition(p.position, p.target);
      },
      resetCamera() {
        const api = sceneApiRef.current;
        if (!api) return;
        const p = CAMERA_PRESETS.isometric;
        api.startCameraTransition(p.position, p.target);
      },
      captureThumbnail() {
        const api = sceneApiRef.current;
        if (!api) return null;
        api.rig.setSelectionHelperVisible(false);
        const prevGrid = api.grid.visible;
        api.grid.visible = false;
        api.renderer.render(api.scene, api.camera);
        const data = api.renderer.domElement.toDataURL('image/png');
        api.grid.visible = prevGrid;
        api.rig.setSelectionHelperVisible(latestRef.current.showSelectionBox);
        api.requestRender();
        return data;
      },
      async exportPng(settings: ExportSettings) {
        const api = sceneApiRef.current;
        if (!api) throw new Error('3D Viewport not ready.');

        const res = EXPORT_RESOLUTIONS[settings.resolution];
        const targetW = res.width;
        const targetH = res.height;

        const outCanvas = document.createElement('canvas');
        outCanvas.width = targetW;
        outCanvas.height = targetH;
        const ctx = outCanvas.getContext('2d');
        if (!ctx) throw new Error('Could not initialize export canvas.');

        const { background: bg, showSelectionBox: prevBox, character: ch } = latestRef.current;

        // Determine effective background mode for export
        const effectiveBg =
          settings.backgroundOption === 'current'
            ? bg.mode
            : settings.backgroundOption === 'custom'
            ? bg.imageDataUrl
              ? 'image'
              : 'solid'
            : settings.backgroundOption;

        // Step 1: Paint background onto 2D export canvas
        if (effectiveBg === 'greenscreen') {
          ctx.fillStyle = '#00b140';
          ctx.fillRect(0, 0, targetW, targetH);
        } else if (effectiveBg === 'bluescreen') {
          ctx.fillStyle = '#0047bb';
          ctx.fillRect(0, 0, targetW, targetH);
        } else if (effectiveBg === 'white') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
        } else if (effectiveBg === 'black') {
          ctx.fillStyle = '#080a10';
          ctx.fillRect(0, 0, targetW, targetH);
        } else if (effectiveBg === 'solid') {
          ctx.fillStyle = bg.solidColor;
          ctx.fillRect(0, 0, targetW, targetH);
        } else if (effectiveBg === 'image' && bg.imageDataUrl) {
          const bgImg = await new Promise<HTMLImageElement | null>((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = bg.imageDataUrl!;
          });
          if (bgImg) {
            ctx.save();
            const scaleBlur = Math.max(1, targetW / 1280);
            ctx.filter = `blur(${bg.blur * scaleBlur}px) brightness(${bg.brightness}%)`;
            // Object-cover calculation
            const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
            const canvasRatio = targetW / targetH;
            let drawW = targetW;
            let drawH = targetH;
            let drawX = 0;
            let drawY = 0;
            if (imgRatio > canvasRatio) {
              drawH = targetH;
              drawW = targetH * imgRatio;
              drawX = (targetW - drawW) / 2;
            } else {
              drawW = targetW;
              drawH = targetW / imgRatio;
              drawY = (targetH - drawH) / 2;
            }
            const pad = bg.blur * scaleBlur * 2.5;
            ctx.drawImage(bgImg, drawX - pad, drawY - pad, drawW + pad * 2, drawH + pad * 2);
            ctx.restore();
          }
        }
        // For 'transparent', leave canvas alpha untouched (0)

        // Step 2: Save viewport state & render WebGL scene at exact target resolution
        const prevSize = new THREE.Vector2();
        api.renderer.getSize(prevSize);
        const prevPixelRatio = api.renderer.getPixelRatio();
        const prevAspect = api.camera.aspect;
        const prevGrid = api.grid.visible;
        const prevGround = api.ground.visible;
        const prevPedestal = api.pedestal.visible;

        api.rig.setSelectionHelperVisible(false);
        api.grid.visible = false;
        api.ground.visible = settings.includeGround;
        api.pedestal.visible = settings.includeGround && effectiveBg !== 'transparent';

        const maxDim = Math.max(targetW, targetH);
        const safeExportScale = maxDim > 2560 && !api.renderer.shadowMap.enabled ? 0.5 : 1;

        api.camera.aspect = targetW / targetH;
        api.camera.updateProjectionMatrix();
        api.renderer.setPixelRatio(1);
        api.renderer.setSize(
          Math.round(targetW * safeExportScale),
          Math.round(targetH * safeExportScale),
          false
        );

        api.renderer.render(api.scene, api.camera);

        // Composite WebGL output cleanly onto 2D canvas
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = settings.antialiasQuality === 'ultra' ? 'high' : 'medium';
        ctx.drawImage(api.renderer.domElement, 0, 0, targetW, targetH);

        // Step 3: Restore interactive viewport immediately
        api.renderer.setPixelRatio(prevPixelRatio);
        api.renderer.setSize(prevSize.x, prevSize.y, false);
        api.camera.aspect = prevAspect;
        api.camera.updateProjectionMatrix();
        api.grid.visible = prevGrid;
        api.ground.visible = prevGround && ch.showGround;
        api.pedestal.visible = prevPedestal;
        api.rig.setSelectionHelperVisible(prevBox);
        api.requestRender();

        // Step 4: Trigger genuine PNG file download
        const blob = await new Promise<Blob | null>((resolve) =>
          outCanvas.toBlob(resolve, 'image/png', 1.0)
        );
        if (!blob) throw new Error('PNG encoding failed.');

        const url = URL.createObjectURL(blob);
        const safeFilename = (settings.filename || 'og-studio-mc-render')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-_]+/g, '-');
        const link = document.createElement('a');
        link.href = url;
        link.download = `${safeFilename}-${targetW}x${targetH}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
    }));

    // Live backdrop style behind transparent WebGL canvas
    const backdropStyle: React.CSSProperties =
      background.mode === 'solid'
        ? { backgroundColor: background.solidColor }
        : background.mode in BG_COLOR_MAP
        ? { backgroundColor: BG_COLOR_MAP[background.mode] }
        : {};

    return (
      <div
        ref={containerRef}
        className={`relative h-full w-full overflow-hidden select-none ${
          background.mode === 'transparent' ? 'bg-checkerboard' : ''
        }`}
        style={backdropStyle}
      >
        {/* Subtle studio radial vignette on default dark mode */}
        {background.mode === 'black' && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(139,92,246,0.14) 0%, rgba(59,130,246,0.06) 36%, rgba(8,10,16,0.92) 78%)',
            }}
          />
        )}

        {/* Custom uploaded background image with live blur & brightness */}
        {background.mode === 'image' && background.imageDataUrl && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#080a10]">
            <img
              src={background.imageDataUrl}
              alt="Custom scene backdrop"
              className="h-full w-full object-cover"
              style={{
                filter: `blur(${background.blur}px) brightness(${background.brightness}%)`,
                transform: background.blur > 0 ? 'scale(1.08)' : undefined,
              }}
            />
          </div>
        )}

        {/* Isolated Three.js WebGL canvas mount */}
        <div ref={mountRef} className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing" />

        {/* WebGL context lost fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#080a10]/95 p-6 text-center">
            <div className="max-w-sm rounded-xl border border-slate-700 bg-[#111522] p-6">
              <p className="font-display text-lg font-semibold text-white">
                3D viewport paused
              </p>
              <p className="mt-2 text-sm text-slate-400">
                Your browser reclaimed the graphics context. Restoring automatically or refresh to continue.
              </p>
            </div>
          </div>
        )}

        {/* Subtle viewport hint (top-left) */}
        <div className="pointer-events-none absolute left-3 top-3 z-20 hidden items-center gap-2 rounded-lg bg-[#080a10]/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 ring-1 ring-white/10 sm:flex">
          <span>Click limb to select</span>
          <span className="text-slate-600">·</span>
          <span>Drag to orbit</span>
          <span className="text-slate-600">·</span>
          <span>Scroll to zoom</span>
        </div>

        {/* Bottom Viewport Utility Dock (solid dark surface, no backdrop-blur over WebGL) */}
        <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-slate-700/60 bg-[#111522]/95 p-1 shadow-xl">
          <DockToggle
            active={character.showGrid}
            onClick={onToggleGrid}
            title="Toggle Grid (G)"
            icon={<Grid3X3 className="h-3.5 w-3.5" />}
            label="Grid"
          />
          <DockToggle
            active={character.showGround}
            onClick={onToggleGround}
            title="Toggle Ground Plane"
            icon={<Layers className="h-3.5 w-3.5" />}
            label="Ground"
          />
          <DockToggle
            active={lighting.shadowsEnabled}
            onClick={onToggleShadows}
            title="Toggle Shadows"
            icon={<SunMedium className="h-3.5 w-3.5" />}
            label="Shadows"
          />
          <DockToggle
            active={showSelectionBox}
            onClick={() => setShowSelectionBox((v) => !v)}
            title="Toggle Selection Outline"
            icon={<Scan className="h-3.5 w-3.5" />}
            label="Outline"
          />
          <span className="mx-0.5 h-5 w-px bg-slate-700/80" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              const api = sceneApiRef.current;
              if (api) {
                const p = CAMERA_PRESETS.isometric;
                api.startCameraTransition(p.position, p.target);
              }
            }}
            title="Reset Camera (C)"
            className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset View</span>
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Fullscreen Studio (F)"
            className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden md:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>
        </div>
      </div>
    );
  }
);

Viewport3D.displayName = 'Viewport3D';

interface DockToggleProps {
  active: boolean;
  onClick: () => void;
  title: string;
  icon: React.ReactNode;
  label: string;
}

const DockToggle: React.FC<DockToggleProps> = ({ active, onClick, title, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
      active
        ? 'bg-violet-600/25 text-violet-200 ring-1 ring-violet-500/45'
        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
    }`}
  >
    {icon}
    <span className="hidden sm:inline">{label}</span>
  </button>
);
