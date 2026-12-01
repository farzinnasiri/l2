import { Image } from 'expo-image';
import { View } from 'react-native';
import type { LifeAvatar } from '@l2/domains/life-episode/game-model';
import type { LifeRect, LifeVenue, LifeWorldPack } from '@l2/domains/life-episode/world-pack';
import { atlasCrop } from './life-world-model';

export const travertine = require('../../../../public/life/tessere/travertine.webp') as number;
const players = {
  male: require('../../../../public/life/tessere/player-walk.webp') as number,
  female: require('../../../../public/life/tessere/player-female.webp') as number,
};

const scenery = {
  base: { source: require('../../../../public/life/tessere/city-atlas.webp') as number, width: 1536, height: 1024 },
  venues: { source: require('../../../../public/life/tessere/city-atlas-venues.webp') as number, width: 1264, height: 848 },
};

function AtlasTile({ source, atlasWidth, atlasHeight, crop, size }: {
  source: number; atlasWidth: number; atlasHeight: number; crop: LifeRect; size: number;
}) {
  const scale = size / Math.max(crop.width, crop.height);
  return <View accessible={false} pointerEvents="none" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: crop.width * scale, height: crop.height * scale, overflow: 'hidden' }}>
      <Image alt="" source={source} contentFit="fill" style={{
        position: 'absolute', left: -crop.x * scale, top: -crop.y * scale, width: atlasWidth * scale, height: atlasHeight * scale,
      }} />
    </View>
  </View>;
}

export function AvatarArt({ avatar, size }: { avatar: LifeAvatar; size: number }) {
  return <AtlasTile source={players[avatar]} atlasWidth={1448} atlasHeight={1086}
    crop={{ x: 0, y: 724, width: 362, height: 362 }} size={size} />;
}

export function VenueArt({ pack, venue, size }: { pack: LifeWorldPack; venue: LifeVenue; size: number }) {
  const building = pack.buildings.find(entry => entry.venueId === venue.id) ??
    (venue.id === 'lungofiume' ? pack.props.find(entry => entry.id === 'riverside_bench_west') : undefined);
  if (!building || !('atlasId' in building) || !(building.atlasId === 'base' || building.atlasId === 'venues')) return null;
  const atlas = scenery[building.atlasId];
  const config = pack.atlases.scenery[building.atlasId];
  return <AtlasTile source={atlas.source} atlasWidth={atlas.width} atlasHeight={atlas.height}
    crop={atlasCrop(config.sprites[building.sprite], atlas.width, atlas.height, config.grid)} size={size} />;
}
