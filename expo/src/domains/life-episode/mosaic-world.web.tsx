import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { characterVenueAtTime, lightingForMinutes, timeSlotForMinutes } from '@backend/domains/life_episode/clock';
import { distance, findVenueApproachPoint, flowingTrail, LIFE_VENUE_REACH } from '@backend/domains/life_episode/navigation';
import type { LifeCharacter, LifePoint, LifeRect } from '@backend/domains/life_episode/world_pack';
import type { LifeWorldProps } from './life-play';
import { missionAt, regionLabel, type LifeDestination } from './life-world-model';
import { loadStoneArt, paintPerson, type Facing } from './stone-art.web';

type Actor = { character: LifeCharacter; point: LifePoint; home: LifePoint; venueId: string; facing: Facing; path: LifePoint[]; nextWalk: number };
type Camera = LifePoint & { scale: number };
const lights: Record<string, LifePoint> = {
  cypress_bench: { x: .77, y: .38 },
  pizzeria: { x: .67, y: .75 },
  bar: { x: .65, y: .75 },
  cafe_table: { x: .49, y: .47 },
};
const movement = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's']);

const facing = (dx: number, dy: number): Facing => Math.abs(dx) > Math.abs(dy)
  ? dx > 0 ? 'east' : 'west'
  : dy > 0 ? 'south' : 'north';
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function intersects(a: LifeRect, b: LifeRect) {
  return a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y;
}

function nameplate(c: CanvasRenderingContext2D, point: LifePoint, name: string, mission: boolean, selected = false) {
  c.font = '600 15px Inter, system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const width = c.measureText(name).width + 20;
  c.beginPath();
  c.roundRect(point.x - width / 2, point.y - 13, width, 26, 7);
  c.fillStyle = selected ? '#edf6ff' : '#f9f2e5ed';
  c.fill();
  c.strokeStyle = selected ? '#6e99bc' : '#8f785c73';
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = '#36342e';
  c.fillText(name, point.x, point.y + .5);
  if (mission) {
    c.beginPath();
    c.moveTo(point.x, point.y - 38);
    c.lineTo(point.x + 6, point.y - 29);
    c.lineTo(point.x, point.y - 20);
    c.lineTo(point.x - 6, point.y - 29);
    c.closePath();
    c.shadowColor = '#f8bc4e';
    c.shadowBlur = 12;
    c.fillStyle = '#ffd88a';
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = '#ae7827';
    c.stroke();
  }
}

function drawTrail(c: CanvasRenderingContext2D, points: readonly LifePoint[]) {
  let remaining = 12;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], length = distance(a, b);
    if (length < 1) continue;
    for (; remaining < length; remaining += 19) {
      c.save();
      c.translate(a.x + (b.x - a.x) * remaining / length, a.y + (b.y - a.y) * remaining / length);
      c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      c.fillStyle = '#144a7d63';
      c.fillRect(-6, -3, 12, 8);
      c.fillStyle = '#357daf';
      c.fillRect(-6, -5, 11, 8);
      c.fillStyle = '#9cc9de';
      c.fillRect(-5, -4, 8, 2);
      c.restore();
    }
    remaining -= length;
  }
}

export function MosaicWorld(props: LifeWorldProps) {
  const latest = useRef(props);
  const elementRef = useRef<HTMLCanvasElement>(null);
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const { pack, navigation: nav } = props;
  useLayoutEffect(() => { latest.current = props; }, [props]);

  useEffect(() => {
    const element = elementRef.current;
    const c = element?.getContext('2d');
    if (!element || !c) { setLoad('error'); return; }
    const canvas = element;
    const ctx = c;
    const initial = latest.current.state;
    let player = initial.playerPos;
    let committed = player;
    let committedAt = 0;
    let avatarFacing: Facing = 'south';
    let steps = 0;
    let path: LifePoint[] = [];
    let trail: LifePoint[] = [];
    let arrival: LifeDestination | null = null;
    let day = initial.day;
    let command: LifeWorldProps['destination'] = null;
    let art: Awaited<ReturnType<typeof loadStoneArt>> | null = null;
    let width = 1, height = 1, dpr = 1, zoom = 1;
    let frame = 0, previous = 0, clock = 0, stopped = false, dirty = true, hidden = document.hidden;
    let focused = document.hasFocus();
    let hover: LifePoint | null = null;
    let nearbyId: string | null = null;
    let scheduledSlot: ReturnType<typeof timeSlotForMinutes> | undefined;
    const camera: Camera = { ...player, y: player.y - 135, scale: .82 };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const actors = new Map<string, Actor>();
    const keys = new Set<string>();
    const pointers = new Map<number, LifePoint>();
    let steer: { id: number; start: LifePoint; current: LifePoint; drag: boolean } | null = null;
    let pinching: { distance: number; zoom: number } | null = null;

    function wake() {
      dirty = true;
      if (!frame && !hidden && !stopped) frame = requestAnimationFrame(render);
    }

    function resize() {
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      wake();
    }

    setLoad('loading');
    void loadStoneArt(pack).then(loaded => {
      if (stopped) return;
      art = loaded;
      canvas.dataset.ready = 'true';
      setLoad('ready');
      wake();
    }).catch(() => { if (!stopped) setLoad('error'); });

    function commit(at = player) {
      if (distance(at, committed) < .01) return;
      const accepted = latest.current.onMove(at);
      if (accepted) committed = accepted;
      if (!accepted || distance(accepted, at) > .1) {
        player = accepted ?? committed;
        path = [];
        trail = [];
        arrival = null;
      }
      committedAt = clock;
    }

    function cancelRoute() {
      arrival = null;
      path = [];
      trail = [];
    }

    function plan(end: LifePoint | null, target: LifeDestination | null = null) {
      if (!end) { latest.current.onBlocked('There’s no passable street there.'); return; }
      if (distance(player, end) < 4) {
        commit();
        if (target) latest.current.onArrive(target);
        return;
      }
      const route = nav.route(player, end);
      if (!route.length) { latest.current.onBlocked('That path is blocked. Try another street.'); return; }
      path = route;
      trail = flowingTrail([player, ...route], nav.segmentClear).slice(1);
      arrival = target;
      latest.current.onBlocked('');
      wake();
    }

    function approach(target: LifeDestination) {
      const venue = pack.venues.find(entry => entry.id === target.venueId);
      if (!venue) return;
      const actor = target.characterId ? actors.get(target.characterId) : undefined;
      const nearActor = actor && actor.venueId === venue.id
        ? nav.nearest({ x: actor.point.x, y: actor.point.y + 42 }, 60) : null;
      const stop = nearActor && distance(nearActor, venue.entrance) < LIFE_VENUE_REACH &&
        nav.segmentClear(nearActor, venue.entrance) ? nearActor : findVenueApproachPoint(nav, venue);
      plan(stop, target);
    }

    function updateActors(minutes: number) {
      const slot = timeSlotForMinutes(minutes);
      if (slot === scheduledSlot) return;
      scheduledSlot = slot;
      const counts = new Map<string, number>();
      pack.characters.forEach((character, index) => {
        const venueId = characterVenueAtTime(character, slot);
        const venue = pack.venues.find(entry => entry.id === venueId);
        if (!venue) return;
        const position = counts.get(venueId) ?? 0;
        counts.set(venueId, position + 1);
        const home = nav.nearest({ x: venue.entrance.x + (position % 2 ? -1 : 1) * (45 + Math.floor(position / 2) * 32),
          y: venue.entrance.y + 18 + position * 15 }, 100) ?? venue.entrance;
        const previousActor = actors.get(character.id);
        if (previousActor?.venueId === venueId) return;
        actors.set(character.id, { character, point: home, home, venueId, facing: 'south', path: [],
          nextWalk: clock + 1800 + index * 710 });
      });
    }

    function screenToWorld(point: LifePoint) {
      return { x: camera.x + (point.x - width / 2) / camera.scale, y: camera.y + (point.y - height / 2) / camera.scale };
    }

    function local(event: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    function canWalk() {
      return !latest.current.paused && latest.current.state.phase === 'exploring';
    }

    function pointerDown(event: PointerEvent) {
      if (!canWalk() || event.button !== 0) return;
      const point = local(event);
      pointers.set(event.pointerId, point);
      canvas.setPointerCapture(event.pointerId);
      canvas.focus({ preventScroll: true });
      if (pointers.size === 2) {
        const [first, second] = [...pointers.values()];
        pinching = { distance: Math.max(1, distance(first, second)), zoom };
        steer = null;
        cancelRoute();
      } else if (pointers.size === 1) {
        steer = { id: event.pointerId, start: point, current: point, drag: false };
      }
      wake();
    }

    function pointerMove(event: PointerEvent) {
      const point = local(event);
      if (event.pointerType === 'mouse') hover = screenToWorld(point);
      if (pointers.has(event.pointerId)) pointers.set(event.pointerId, point);
      if (pinching && pointers.size >= 2) {
        const [first, second] = [...pointers.values()];
        zoom = clamp(pinching.zoom * distance(first, second) / pinching.distance, .66, 1.48);
      } else if (steer?.id === event.pointerId) {
        steer.current = point;
        if (!steer.drag && distance(steer.start, point) > 10) {
          steer.drag = true;
          cancelRoute();
        }
      }
      wake();
    }

    function pointerUp(event: PointerEvent) {
      const tap = steer?.id === event.pointerId && !steer.drag;
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinching = null;
      steer = null;
      if (!tap || !canWalk()) { commit(); wake(); return; }
      const point = screenToWorld(local(event));
      const resident = [...actors.values()].sort((a, b) => b.point.y - a.point.y).find(actor =>
        Math.abs(point.x - actor.point.x) < 32 && point.y > actor.point.y - 143 && point.y < actor.point.y + 12);
      if (resident) { approach({ venueId: resident.venueId, characterId: resident.character.id }); return; }
      const building = pack.buildings.find(({ venueId, bounds: b }) => venueId && intersects(b, { ...point, width: 0, height: 0 }));
      const venue = building?.venueId ?? pack.venues.find(place => distance(point, place.entrance) < 55)?.id;
      if (venue) { approach({ venueId: venue, interact: true }); return; }
      plan(nav.nearest(point, 120));
    }

    function pointerCancel(event: PointerEvent) {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinching = null;
      if (steer?.id === event.pointerId) steer = null;
      commit();
      wake();
    }

    function wheel(event: WheelEvent) {
      if (!canWalk()) return;
      event.preventDefault();
      zoom = clamp(zoom - event.deltaY * .001, .66, 1.48);
      wake();
    }

    function keyDown(event: KeyboardEvent) {
      const target = event.target instanceof Element ? event.target : null;
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || target?.closest('input,textarea,[contenteditable]')) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (key === 'm' && !event.repeat && (canWalk() || latest.current.mapOpen)) {
        event.preventDefault();
        latest.current.onMap();
        return;
      }
      if (!canWalk() || target?.closest('button,a,[role=dialog]')) return;
      if (movement.has(key)) {
        event.preventDefault();
        keys.add(key);
        cancelRoute();
        wake();
      }
      if ((key === 'e' || key === 'Enter') && !event.repeat && nearbyId) {
        const actor = actors.get(nearbyId);
        if (actor) {
          event.preventDefault();
          approach({ venueId: actor.venueId, characterId: actor.character.id });
        }
      }
    }

    function keyUp(event: KeyboardEvent) {
      const changed = keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
      if (changed && !keys.size) { commit(); wake(); }
    }

    function blur() {
      focused = false;
      keys.clear();
      pointers.clear();
      steer = null;
      pinching = null;
      commit();
    }

    function focus() { focused = true; previous = 0; wake(); }
    function visibility() {
      hidden = document.hidden;
      if (hidden) { blur(); cancelAnimationFrame(frame); frame = 0; }
      else { focused = document.hasFocus(); previous = 0; wake(); }
    }

    function stepPlayer(dt: number) {
      let dx = Number(keys.has('d') || keys.has('ArrowRight')) - Number(keys.has('a') || keys.has('ArrowLeft'));
      let dy = Number(keys.has('s') || keys.has('ArrowDown')) - Number(keys.has('w') || keys.has('ArrowUp'));
      if (steer?.drag) {
        dx = (steer.current.x - steer.start.x) / 52;
        dy = (steer.current.y - steer.start.y) / 52;
      }
      const force = Math.hypot(dx, dy);
      const waypoint = path[0];
      if (force > .04) {
        const step = 255 * dt / Math.max(1, force);
        return nav.move(player, { x: dx * step, y: dy * step });
      }
      if (!waypoint) return player;
      const d = distance(player, waypoint);
      const step = 315 * dt;
      if (d <= step) {
        path.shift();
        return waypoint;
      }
      return { x: player.x + (waypoint.x - player.x) * step / d, y: player.y + (waypoint.y - player.y) * step / d };
    }

    function roam(actor: Actor, dt: number) {
      if (reduced.matches || actor.character.id === nearbyId || actor.character.id === arrival?.characterId) return;
      if (!actor.path.length && clock >= actor.nextWalk) {
        const angle = Math.random() * Math.PI * 2;
        const target = nav.nearest({ x: actor.home.x + Math.cos(angle) * 46, y: actor.home.y + Math.sin(angle) * 33 }, 34);
        if (target) actor.path = nav.route(actor.point, target);
        actor.nextWalk = clock + 4500 + Math.random() * 4500;
      }
      const target = actor.path[0];
      if (!target) return;
      const d = distance(actor.point, target);
      const step = 35 * dt;
      if (d <= step) {
        actor.path.shift();
        actor.point = target;
        return;
      }
      const dx = target.x - actor.point.x, dy = target.y - actor.point.y;
      const next = { x: actor.point.x + dx * step / d, y: actor.point.y + dy * step / d };
      if (distance(next, player) > 38) {
        actor.point = next;
        actor.facing = facing(dx, dy);
      }
    }

    function render(now: number) {
      frame = 0;
      if (stopped || hidden) return;
      const walking = canWalk() && focused && (path.length > 0 || keys.size > 0 || Boolean(steer?.drag));
      const animated = focused && !reduced.matches && !latest.current.paused;
      const frameInterval = walking || animated && [...actors.values()].some(actor => actor.path.length) ? 1000 / 30 : 1000 / 12;
      if (previous && now - previous < frameInterval - .5) { frame = requestAnimationFrame(render); return; }
      const dt = Math.min(.09, previous ? (now - previous) / 1000 : .033);
      previous = now;
      if (focused) clock += dt * 1000;
      const live = latest.current;
      const state = live.state;
      let moved = 0;
      if (state.day !== day || (!walking && path.length === 0 && distance(state.playerPos, committed) > .5)) {
        day = state.day;
        player = state.playerPos;
        committed = player;
        cancelRoute();
      }
      updateActors(state.dayMinutes);
      if (command !== live.destination) {
        command = live.destination;
        if (command && canWalk()) approach(command.target);
      }
      if (walking) {
        const previousPoint = player;
        const next = stepPlayer(dt);
        if (!nav.segmentClear(committed, next)) commit(previousPoint);
        if (nav.segmentClear(committed, next)) player = next;
        moved = distance(previousPoint, player);
        if (moved > .01) {
          avatarFacing = facing(player.x - previousPoint.x, player.y - previousPoint.y);
          steps += moved / 19;
        }
        const manual = Boolean(keys.size || steer?.drag);
        if (clock - committedAt > 800 || (!path.length && !manual)) commit();
        if (!path.length && arrival) {
          const target = arrival;
          arrival = null;
          if (canWalk()) live.onArrive(target);
        }
        const ahead = trail.findIndex(point => distance(point, player) < 17);
        if (ahead >= 0) trail = trail.slice(ahead + 1);
        if (!path.length) trail = [];
      } else if (!canWalk()) {
        keys.clear();
        steer = null;
        if (state.phase !== 'exploring') cancelRoute();
      } else if (clock - committedAt > 800) commit();

      const baseScale = width < 640 ? .7 : clamp(Math.max(width / 1540, height / 1080), .78, 1.12);
      const scale = baseScale * zoom;
      const speaker = state.dialogue?.channel === 'in_person' && state.dialogue ? actors.get(state.dialogue.characterId) : undefined;
      const centerX = speaker ? (speaker.point.x + player.x) / 2 : player.x;
      const centerY = speaker ? player.y - (height * .29 / scale) : player.y - 122;
      const minX = width / (2 * scale), minY = height / (2 * scale);
      const targetX = clamp(centerX, minX, Math.max(minX, pack.width - minX));
      const targetY = clamp(centerY, minY, Math.max(minY, pack.height - minY));
      const lerp = reduced.matches ? 1 : 1 - Math.exp(-dt * 10);
      camera.x += (targetX - camera.x) * lerp;
      camera.y += (targetY - camera.y) * lerp;
      camera.scale += (scale - camera.scale) * lerp;
      const cameraMoving = Math.abs(camera.x - targetX) > .4 || Math.abs(camera.y - targetY) > .4 || Math.abs(camera.scale - scale) > .001;
      const view = { x: camera.x - width / camera.scale / 2, y: camera.y - height / camera.scale / 2,
        width: width / camera.scale, height: height / camera.scale };
      const visible = (point: LifePoint) => intersects(view, { x: point.x - 72, y: point.y - 150, width: 144, height: 166 });
      const visibleActors = [...actors.values()].filter(actor => visible(actor.point));
      if (animated && canWalk()) visibleActors.forEach(actor => roam(actor, dt));
      const nearby = canWalk() ? visibleActors.filter(actor => distance(actor.point, player) <= 115)
        .sort((a, b) => distance(a.point, player) - distance(b.point, player))[0] : undefined;
      if ((nearby?.character.id ?? null) !== nearbyId) {
        nearbyId = nearby?.character.id ?? null;
        live.onNearby(nearby?.character);
      }

      if (dirty || walking || cameraMoving || animated) {
        dirty = false;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#c9b690';
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.scale(camera.scale, camera.scale);
        ctx.translate(-camera.x, -camera.y);
        art?.ground(ctx, view);
        if (trail.length) drawTrail(ctx, [player, ...trail]);
        const scenery = art?.scenery.filter(item => intersects(item.bounds, view)) ?? [];
        for (const item of scenery) {
          if (item.sprite === 'laundry') continue;
          const { x, width } = item.bounds;
          ctx.fillStyle = '#433c2d25';
          ctx.beginPath();
          ctx.ellipse(x + width * .57, item.depth - 12, width * .45, width * .1, .09, 0, Math.PI * 2);
          ctx.fill();
        }
        const layer = scenery.map(item => ({ depth: item.depth, paint: () => {
          const bounds = item.bounds;
          const covers = item.depth > player.y && player.x > bounds.x + 8 && player.x < bounds.x + bounds.width - 8 &&
            player.y > bounds.y && player.y - 107 < bounds.y + bounds.height;
          ctx.globalAlpha = covers ? .36 : 1;
          item.paint(ctx);
          ctx.globalAlpha = 1;
        } }));
        for (const actor of visibleActors) layer.push({ depth: actor.point.y, paint: () => {
          const direction = actor === speaker || actor === nearby
            ? facing(player.x - actor.point.x, player.y - actor.point.y) : actor.facing;
          paintPerson(ctx, art?.residents[actor.character.id]?.[direction], actor.point,
            animated && actor.path.length ? Math.abs(Math.sin(clock / 95)) * 2 : 0);
        } });
        layer.push({ depth: player.y, paint: () => {
          const direction = speaker ? facing(speaker.point.x - player.x, speaker.point.y - player.y) : avatarFacing;
          paintPerson(ctx, art?.players[state.avatar][direction][moved && animated ? Math.floor(steps) % 4 : 0], player);
        } });
        layer.sort((a, b) => a.depth - b.depth).forEach(item => item.paint());

        const light = lightingForMinutes(state.dayMinutes);
        ctx.fillStyle = light.tintRgba;
        ctx.fillRect(view.x, view.y, view.width, view.height);
        if (light.lampGlow > .05) {
          ctx.globalCompositeOperation = 'screen';
          for (const item of scenery) {
            const lightSource = lights[item.sprite];
            if (!lightSource) continue;
            const x = item.bounds.x + item.bounds.width * lightSource.x;
            const y = item.bounds.y + item.bounds.height * lightSource.y;
            const halo = ctx.createRadialGradient(x, y, 6, x, y, 132);
            halo.addColorStop(0, `rgba(255, 181, 69, ${light.lampGlow * .52})`);
            halo.addColorStop(.4, `rgba(255, 154, 43, ${light.lampGlow * .24})`);
            halo.addColorStop(1, 'rgba(255, 164, 54, 0)');
            ctx.fillStyle = halo;
            ctx.fillRect(x - 132, y - 132, 264, 264);
          }
          ctx.globalCompositeOperation = 'source-over';
        }
        if (art) {
          for (const venue of pack.venues) {
            const building = pack.buildings.find(entry => entry.venueId === venue.id);
            const label = { x: venue.entrance.x, y: building ? building.bounds.y + building.bounds.height * .49 : venue.entrance.y - 44 };
            if (!visible(label)) continue;
            const mission = missionAt(pack, state, venue);
            nameplate(ctx, label, venue.name, Boolean(mission), Boolean(mission && mission.id === state.selectedMissionId));
          }
          for (const actor of visibleActors) {
            const point = actor.point;
            const hovered = hover && Math.abs(hover.x - point.x) < 34 && hover.y >= point.y - 135 && hover.y <= point.y + 6;
            if (hovered || actor === nearby || actor === speaker) {
              nameplate(ctx, { x: point.x, y: point.y - 132 }, `${actor.character.name} · ${regionLabel(actor.character).split(' · ')[0]}`, false);
            }
          }
        }
        ctx.restore();
        if (steer?.drag) {
          const dx = steer.current.x - steer.start.x, dy = steer.current.y - steer.start.y;
          const pull = Math.max(1, Math.hypot(dx, dy) / 32);
          ctx.beginPath();
          ctx.arc(steer.start.x, steer.start.y, 35, 0, Math.PI * 2);
          ctx.strokeStyle = '#fff7e4c4';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(steer.start.x + dx / pull, steer.start.y + dy / pull, 12, 0, Math.PI * 2);
          ctx.fillStyle = '#286490b8';
          ctx.fill();
        }
      }
      if (!frame && (walking || cameraMoving || animated || dirty)) frame = requestAnimationFrame(render);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const clearHover = () => { hover = null; wake(); };
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerCancel);
    canvas.addEventListener('pointerleave', clearHover);
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('life-wake', wake);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', visibility);
    reduced.addEventListener('change', wake);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', pointerDown);
      canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', pointerUp);
      canvas.removeEventListener('pointercancel', pointerCancel);
      canvas.removeEventListener('pointerleave', clearHover);
      canvas.removeEventListener('wheel', wheel);
      canvas.removeEventListener('life-wake', wake);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
      reduced.removeEventListener('change', wake);
    };
  }, [attempt, nav, pack]);

  useEffect(() => {
    elementRef.current?.dispatchEvent(new Event('life-wake'));
  }, [props.state, props.destination, props.paused]);

  return <div className="life-mosaic">
    <canvas ref={elementRef} tabIndex={0}
      aria-label="Explore the Borgo. Tap the street to walk, drag to steer, or use the arrow keys. Press E to talk and M to open the map." />
    {load !== 'ready' && <div className="life-art-status" role="status">
      {load === 'loading' ? 'Opening the Borgo…' : <>The mosaic didn’t load. <button type="button" onClick={() => setAttempt(value => value + 1)}>Retry artwork</button></>}
    </div>}
  </div>;
}
