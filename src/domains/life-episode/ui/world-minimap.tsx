"use client";

import { memo, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { LocateFixed, Maximize2, Minus, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { EpisodePack } from "../episode-pack";
import type { Place } from "../model";
import { districtAt, distance, walkingPath, type WorldPoint } from "../world";
import styles from "./life-game.module.css";
import mapStyles from "./world-minimap.module.css";

function MapDrawing({ pack, position, target, destination, center, radius, detailed = false, onPan }: {
  pack: EpisodePack; position: WorldPoint; target: Place | null; destination: WorldPoint | null; center: WorldPoint; radius: number; detailed?: boolean; onPan?: (delta: WorldPoint) => void;
}) {
  const world = pack.world, dragRef = useRef<WorldPoint | null>(null);
  const goal = destination ?? pack.places.find(p => p.id === target)?.entrance;
  const path = useMemo(() => goal ? [position, ...walkingPath(world, position, goal)] : [], [world, position, goal]);
  // One rectangle per contiguous row run, rather than one DOM node per terrain cell.
  const terrain = useMemo(() => world.tiles.flatMap((row, y) => {
    const runs: { x: number; y: number; width: number; tile: string }[] = [];
    for (let x = 0; x < row.length;) {
      const start = x, tile = row[x];
      while (x < row.length && row[x] === tile) x++;
      if (tile !== ".") runs.push({ x: start, y, width: x - start, tile });
    }
    return runs;
  }), [world]);
  return <svg viewBox={`${center.x - radius} ${center.y - radius} ${radius * 2} ${radius * 2}`} role="img" aria-label="City map" className={mapStyles.drawing}
    onPointerDown={onPan ? event => { event.currentTarget.setPointerCapture(event.pointerId); dragRef.current = { x: event.clientX, y: event.clientY }; } : undefined}
    onPointerMove={onPan ? event => {
      if (!dragRef.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const bounds = event.currentTarget.getBoundingClientRect(), scale = radius * 2 / Math.min(bounds.width, bounds.height);
      onPan({ x: (dragRef.current.x - event.clientX) * scale, y: (dragRef.current.y - event.clientY) * scale });
      dragRef.current = { x: event.clientX, y: event.clientY };
    } : undefined}
    onPointerUp={() => { dragRef.current = null; }} onPointerCancel={() => { dragRef.current = null; }} onLostPointerCapture={() => { dragRef.current = null; }}>
    <rect x="-0.5" y="-0.5" width={world.tiles[0].length} height={world.tiles.length} fill={world.city.colors.grass} />
    {terrain.map(run => <rect key={`${run.x}:${run.y}`} x={run.x - 0.5} y={run.y - 0.5} width={run.width + 0.01} height="1.01" fill={run.tile === "~" ? world.city.colors.water : run.tile === ":" ? world.city.colors.warmPaving : world.city.colors.paving} />)}
    {world.buildings.map(b => <rect key={b.id} x={b.x - 0.5} y={b.y - 0.5} width={b.width} height={b.depth} rx="0.25" fill={b.roof} />)}
    {world.landmarks.filter(l => ["verticalGarden", "ruinHologram", "transitStation"].includes(l.kind)).map(l => <rect key={l.id} x={l.x - 0.5} y={l.y - 0.5} width={l.width} height={l.depth} fill={l.kind === "verticalGarden" ? world.city.colors.foliageDark : world.city.colors.solar} opacity="0.7" rx="0.4" />)}
    {world.transitRoutes.filter(r => r.kind === "maglev" || r.kind === "pod").map(r => <polyline key={r.id} points={r.points.map(p => `${p.x},${p.y}`).join(" ")} fill="none" stroke={world.city.colors.iron} strokeWidth="0.4" strokeDasharray={r.kind === "pod" ? "0.8 0.8" : undefined} />)}
    {path.length > 1 && <polyline points={path.map(p => `${p.x},${p.y}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth={detailed ? 0.6 : 0.45} strokeLinejoin="round" />}
    {detailed && world.districts.map(d => <text key={d.id} x={d.bounds.x + d.bounds.width / 2} y={d.bounds.y + d.bounds.depth - 2} textAnchor="middle" fontSize="2.2" fontWeight="600" fill={world.city.colors.iron} stroke={world.city.colors.cream} strokeWidth="0.7" paintOrder="stroke" lang={pack.language}>{d.name}</text>)}
    {pack.places.map(place => <circle key={place.id} cx={place.entrance.x} cy={place.entrance.y} r={place.id === target ? 1.45 : 0.65} fill={place.id === target ? "var(--primary)" : world.city.colors.cream} stroke={place.id === target ? "var(--background)" : world.city.colors.wood} strokeWidth="0.3"><title>{place.name}</title></circle>)}
    <circle cx={position.x} cy={position.y} r="1.1" fill="var(--primary)" stroke="var(--background)" strokeWidth="0.45"><title>You are here</title></circle>
  </svg>;
}

export const MapControl = memo(function MapControl({ pack, position, target: objective, controlsRef, onTravel, disabled }: { pack: EpisodePack; position: WorldPoint; target: Place | null; controlsRef: RefObject<{ destination: WorldPoint | null }>; onTravel: (place: Place) => void; disabled: boolean }) {
  const [open, setOpen] = useState(false), [zoom, setZoom] = useState(1), [pan, setPan] = useState<WorldPoint | null>(null);
  const [destination, setDestination] = useState<WorldPoint | null>(null);
  useEffect(() => {
    const timer = setInterval(() => {
      const next = controlsRef.current.destination;
      setDestination(current => current?.x === next?.x && current?.y === next?.y ? current : next);
    }, 150);
    return () => clearInterval(timer);
  }, [controlsRef]);
  const width = pack.world.tiles[0].length, depth = pack.world.tiles.length;
  const overview = { x: (width - 1) / 2, y: (depth - 1) / 2 };
  const district = districtAt(pack.world, position);
  const target = destination ? pack.places.find(p => distance(p.entrance, destination) < 0.1)?.id ?? null : objective;
  const radius = Math.max(width, depth) * 0.56 / zoom;
  return <>
    {district && <div key={district.id} className={mapStyles.arrival} role="status" lang={pack.language}>{district.name}</div>}
    <Dialog open={open} onOpenChange={setOpen} sound={false}>
      <DialogTrigger asChild><button type="button" className={styles.minimap} aria-label="Open the map"><MapDrawing pack={pack} position={position} target={target} destination={destination} center={position} radius={17} /></button></DialogTrigger>
      <DialogContent sheet className={mapStyles.sheet}>
        <DialogTitle lang={pack.language}>{pack.world.city.name}</DialogTitle>
        <DialogDescription className={mapStyles.description}>Drag to pan. Choose a place to walk there.</DialogDescription>
        <div className={mapStyles.map}>
          <MapDrawing pack={pack} position={position} target={target} destination={destination} center={pan ?? overview} radius={radius} detailed onPan={delta => setPan(current => ({ x: Math.max(-5, Math.min(width + 5, (current ?? overview).x + delta.x)), y: Math.max(-5, Math.min(depth + 5, (current ?? overview).y + delta.y)) }))} />
          <div className={mapStyles.tools}>
            <button type="button" aria-label="Zoom in on map" disabled={zoom >= 4} onClick={() => setZoom(value => Math.min(4, value * 1.5))}><Plus size={17} /></button>
            <button type="button" aria-label="Zoom out on map" disabled={zoom <= 1} onClick={() => setZoom(value => Math.max(1, value / 1.5))}><Minus size={17} /></button>
            <button type="button" aria-label="Show whole city" onClick={() => { setPan(null); setZoom(1); }}><Maximize2 size={16} /></button>
            <button type="button" aria-label="Center map on you" onClick={() => { setPan(position); setZoom(2.5); }}><LocateFixed size={17} /></button>
          </div>
        </div>
        <div className={mapStyles.places}>{pack.places.map(place => <button key={place.id} type="button" disabled={disabled} data-target={place.id === target} lang={pack.language} onClick={() => { onTravel(place.id); setOpen(false); }}>{place.name}</button>)}</div>
      </DialogContent>
    </Dialog>
  </>;
});
