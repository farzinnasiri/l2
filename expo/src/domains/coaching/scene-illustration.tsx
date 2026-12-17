import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { useColors } from '@/components/ui';

export function SceneIllustration({ topic, compact }: { topic: string; compact: boolean }) {
  const colors = useColors();
  const width = compact ? 162 : 224;
  const height = width * 200 / 340;
  if (!/caf[eé]|coffee|barista|bookshop|espresso|lunch counter/i.test(topic)) {
    const ink = colors.dark ? '#b6d5f8' : '#173762';
    return <Svg width={width} height={height} viewBox="0 0 340 200" fill="none" stroke={ink} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
      <Path d="M56 157L214 125L296 151L140 183Z" stroke="none" fill={colors.accentSoft} />
      <G transform="rotate(-13 146 99)">
        <Path d="M57 42H201V158H57Z" fill="#fff5df" />
        <Path d="M68 52H190V130H68Z" fill="#f3b26e" />
        <Path d="M68 92L119 79L135 130H68Z" strokeWidth="2" fill="#ed8651" />
      </G>
      <G transform="rotate(7 191 96)" stroke="#173762">
        <Path d="M115 34H273V164H115Z" fill="#fffaf1" />
        <Path d="M126 45H262V135H126Z" fill="#cbe5fb" />
        <Ellipse cx="221" cy="72" rx="14" ry="14" fill="#ffb553" stroke="none" />
        <Path d="M126 97L168 70L222 114L262 95V135H126Z" fill="#76afd7" />
        <Path d="M126 124Q190 100 262 122V135H126Z" fill="#4588c4" />
        <Path d="M182 108V84L194 76L206 84V106Z" fill="#fff5df" />
        <Path d="M177 85L194 71L211 85Z" fill="#ed8651" />
        <Path d="M126 111Q163 94 204 107L262 129V135H126Z" fill="#7db28a" />
        <Path d="M140 96V115M152 83V110M229 97V116" />
        <Path d="M136 149H171" stroke="#6996bb" />
      </G>
      <Path d="M284 31L294 19M289 44L309 38M271 22L274 10" stroke="#d67b37" strokeWidth="4" />
    </Svg>;
  }
  return (
    <Svg width={width} height={height} viewBox="0 0 340 200" fill="none">
      <G transform="rotate(-7 158 126)">
        <Path d="M37 145L177 83l128 29-134 65z" fill="#d2e3f1" />
        <Path d="m43 129 127-47 107 39-129 43z" fill="#285491" stroke="#122e53" strokeWidth="3" />
        <Path d="m48 116 122-47 101 38 1 11-126 42-98-33Z" fill="#fff5df" stroke="#122e53" strokeWidth="2.5" />
        <Path d="M145 145v15m17-85 104 35" stroke="#173762" strokeWidth="2" />
        <Path d="M43 115q50-36 106-39 49-18 113 20l-115 51q-43-32-104-32Z" fill="#fffaf1" stroke="#14345a" strokeWidth="2.6" strokeLinejoin="round" />
        <Path d="m149 76-2 71q-46-32-104-32" fill="#f3e5cd" />
        <Path d="M43 115q63 2 104 32l2-71M68 109q36 0 64 16m-51-23q35 1 54 13m-44-19q27-1 45 9" stroke="#14345a" strokeWidth="2.3" strokeLinecap="round" />
        <Path d="M92 129 66 142l10 1 2 7 28-15" fill="#ed8651" stroke="#14345a" strokeWidth="2" />
      </G>
      <Ellipse cx="216" cy="126" rx="83" ry="25" fill="#183a6b" transform="rotate(6 216 126)" />
      <Ellipse cx="215" cy="119" rx="83" ry="26" fill="#fffdf3" stroke="#122f57" strokeWidth="3" transform="rotate(6 215 119)" />
      <Ellipse cx="213" cy="119" rx="55" ry="17" fill="#aacdee" transform="rotate(6 213 119)" />
      <G transform="rotate(7 215 95)" stroke="#11325d" strokeWidth="3.3">
        <Path d="M255 73c53-25 43 34-1 38l4-11c29-6 28-31 0-16Z" fill="#fff9ed" />
        <Path d="M164 65q3 48 30 57 20 7 43-1 25-11 27-56" fill="#fffdf5" />
        <Path d="M165 72c28 17 73 15 98 0l-3 15q-41 19-91 0Z" fill="#146fda" stroke="none" />
        <Ellipse cx="214" cy="65" rx="50" ry="14.8" fill="#fffdf3" />
        <Ellipse cx="214" cy="68.5" rx="42" ry="9.5" fill="#56301e" stroke="#d98a47" strokeWidth="3.8" />
        <Path d="M202 65q11-3 23 0" stroke="#ffc575" strokeLinecap="round" />
      </G>
      <G strokeLinecap="round" strokeWidth="3.4">
        <Path d="M202 39c-12-13 12-15 0-29m18 32c-8-10 9-14 3-23" stroke="#6996bb" />
        <Path d="m121 51-9-13m21 10 1-16m-22 26-15-5" stroke="#d67b37" />
      </G>
    </Svg>
  );
}
