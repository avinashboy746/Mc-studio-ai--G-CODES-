import { PosePreset, SavedProject, StudioState } from '../types/studio';

const PROJECTS_KEY = 'og_studio_mc_projects_v1';
const CUSTOM_POSES_KEY = 'og_studio_mc_custom_poses_v1';
const AUTOSAVE_KEY = 'og_studio_mc_autosave_v1';

export function loadSavedProjects(): SavedProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProjectsList(projects: SavedProject[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Handle quota exceeded gracefully
  }
}

export function upsertProject(name: string, state: StudioState, existingId?: string): SavedProject[] {
  const list = loadSavedProjects();
  const id = existingId || `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const entry: SavedProject = {
    id,
    name: name.trim() || 'Untitled Render',
    updatedAt: Date.now(),
    state,
  };
  const next = [entry, ...list.filter((p) => p.id !== id)].slice(0, 20);
  saveProjectsList(next);
  return next;
}

export function deleteProjectById(id: string): SavedProject[] {
  const next = loadSavedProjects().filter((p) => p.id !== id);
  saveProjectsList(next);
  return next;
}

export function loadCustomPoses(): PosePreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_POSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomPoses(poses: PosePreset[]): void {
  try {
    localStorage.setItem(CUSTOM_POSES_KEY, JSON.stringify(poses));
  } catch {
    // Ignore storage error
  }
}

export function saveAutosave(state: StudioState): void {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage error
  }
}

export function loadAutosave(): StudioState | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StudioState;
  } catch {
    return null;
  }
}

export function downloadProjectJson(name: string, state: StudioState): void {
  const payload = {
    app: 'OG STUDIO MC',
    maker: 'OG CODES',
    version: 1,
    exportedAt: new Date().toISOString(),
    projectName: name,
    state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const safeName = (name || 'og-studio-mc-project')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseProjectJson(text: string): { name: string; state: StudioState } | null {
  try {
    const parsed = JSON.parse(text);
    if (parsed && parsed.state && parsed.state.pose && parsed.state.character) {
      return {
        name: typeof parsed.projectName === 'string' ? parsed.projectName : 'Imported Project',
        state: parsed.state as StudioState,
      };
    }
    return null;
  } catch {
    return null;
  }
}
