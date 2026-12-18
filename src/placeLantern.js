// Convert viewport pixels to a camera-local point, including the MindAR crop.
export function placeLantern(position,scale,p,view,point) {
  const x = 2*(point.x-view.left)/view.width-1;
  const y = 1-2*(point.y-view.top)/view.height;
  const depth = 2;
  const size = Math.min(180, Math.min(innerWidth,innerHeight)*.36);
  const unit = size*2*depth/(.65*p[5]*view.height);
  scale.setScalar(unit);
  // Offset the animated group so its centre projects onto the detection.
  position.set((x+p[8])*depth/p[0], (y+p[9])*depth/p[5]-.045*unit, -depth-.26*unit);
}
