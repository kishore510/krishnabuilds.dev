// The map camera: centre (x, y) in world units and zoom z (screen px per
// world unit). Pure: callers pass the view size.
export const ZOOM_MAX = 3;

export function minZoom(vw, vh, mapW, mapH) { return Math.max(vw / mapW, vh / mapH); }

export function clampCam(cam, vw, vh, mapW, mapH) {
  cam.z = Math.max(minZoom(vw, vh, mapW, mapH), Math.min(ZOOM_MAX, cam.z));
  const hw = vw / cam.z / 2, hh = vh / cam.z / 2;
  cam.x = Math.max(hw, Math.min(mapW - hw, cam.x));
  cam.y = Math.max(hh, Math.min(mapH - hh, cam.y));
  return cam;
}

export const toWorld = (cam, vw, vh, sx, sy) => ({ x: cam.x + (sx - vw / 2) / cam.z, y: cam.y + (sy - vh / 2) / cam.z });
export const toScreen = (cam, vw, vh, wx, wy) => ({ x: (wx - cam.x) * cam.z + vw / 2, y: (wy - cam.y) * cam.z + vh / 2 });

// Zoom to z keeping the world point under screen point (sx, sy) still.
export function zoomAt(cam, vw, vh, mapW, mapH, z, sx, sy) {
  const before = toWorld(cam, vw, vh, sx, sy);
  cam.z = z;
  clampCam(cam, vw, vh, mapW, mapH);
  const after = toWorld(cam, vw, vh, sx, sy);
  cam.x += before.x - after.x; cam.y += before.y - after.y;
  return clampCam(cam, vw, vh, mapW, mapH);
}
