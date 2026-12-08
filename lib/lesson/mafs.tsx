// Mafs (mafs.dev, by Steven Petryk): React components for math visualisation in the 3Blue1Brown spirit:
// coordinate planes, vectors, parametric curves, vector fields, angles, LaTeX labels. Use it for 2D math
// geometry (vectors, angles, projections, fields, parametric curves); keep d3 `Plot` for data charts and econ graphs.
//
// <MathPlane w h x={[-3, 3]} y={[-2, 2]}>  <Coordinates.Cartesian />  <MVector tip={[2, 1]} color={C.s1} />  </MathPlane>
// Mafs is interactive by design; here pan/zoom are off and every prop comes from the frame, so it renders
// deterministically. Colours: pass palette inks (R.* / C.*) as `color`.
import React from "react";
import { Mafs } from "mafs";
import "mafs/core.css";
import { useTheme, alpha } from "./theme";

// Prefixed with M so they don't collide with the kit's own Plot/Dot/etc.
export { Coordinates, Plot as MPlot, Vector as MVector, Point as MPoint, Line as MLine, Circle as MCircle, Polygon as MPolygon, Polyline as MPolyline, Ellipse as MEllipse, Text as MText, LaTeX as MLaTeX, Transform as MTransform, vec } from "mafs";

export const MathPlane: React.FC<{ w: number; h: number; x: [number, number]; y: [number, number]; children?: React.ReactNode; style?: React.CSSProperties }> = ({ w, h, x, y, children, style }) => {
  const { c, font } = useTheme();
  const vars = {
    "--mafs-bg": "transparent",
    "--mafs-fg": c.text,
    "--mafs-line-color": alpha(c.line, 0.9),
    "--mafs-origin-color": c.dim,
    "--mafs-axis-stroke-width": "2",
    "--mafs-blue": c.s1, "--mafs-orange": c.s2, "--mafs-green": c.ok, "--mafs-red": c.err,
    "--mafs-yellow": c.accent, "--mafs-violet": c.s4, "--mafs-pink": c.s5, "--mafs-indigo": c.s3,
    fontFamily: font.sans,
    width: w, height: h, position: "relative", flexShrink: 0,
    ...style,
  } as React.CSSProperties;
  return (
    <div style={vars} className="lesson-mafs">
      <style>{`.lesson-mafs .MafsView{background:transparent!important}.lesson-mafs text{font-family:${font.sans};font-weight:600}`}</style>
      <Mafs width={w} height={h} viewBox={{ x, y, padding: 0 }} preserveAspectRatio={false} pan={false} zoom={false} ssr>
        {children}
      </Mafs>
    </div>
  );
};
