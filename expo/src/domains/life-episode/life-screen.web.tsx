import { LifePlay } from './life-play';
import { MosaicWorld } from './mosaic-world.web';
import './life-web.css';

export function LifeScreen() {
  return <LifePlay World={MosaicWorld} overlay />;
}
