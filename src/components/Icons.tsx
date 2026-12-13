import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { color: string; size?: number; width?: number };

export const PlusIcon = ({ color, size = 24, width = 2 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 4v16M4 12h16" stroke={color} strokeWidth={width} strokeLinecap="round" />
  </Svg>
);

export const UpIcon = ({ color, size = 18, width = 1.8 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
    <Path d="M10 16V4M4.5 9.5L10 4l5.5 5.5" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const CalIcon = ({ color, size = 16, width = 1.6 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <Rect x={2} y={3} width={12} height={11} rx={2.5} stroke={color} strokeWidth={width} />
    <Path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" stroke={color} strokeWidth={width} strokeLinecap="round" />
  </Svg>
);

export const SunIcon = ({ color, size = 15, width = 1.6 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <Circle cx={8} cy={8} r={2.8} stroke={color} strokeWidth={width} />
    <Path
      d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
    />
  </Svg>
);

export const XIcon = ({ color, size = 14, width = 1.6 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <Path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke={color} strokeWidth={width} strokeLinecap="round" />
  </Svg>
);

export const MoreIcon = ({ color, size = 20 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 20 20">
    <Circle cx={4.5} cy={10} r={1.6} fill={color} />
    <Circle cx={10} cy={10} r={1.6} fill={color} />
    <Circle cx={15.5} cy={10} r={1.6} fill={color} />
  </Svg>
);

export const TrashIcon = ({ color, size = 22, width = 1.8 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 7h16M9.5 7V4.8c0-.5.4-.8.8-.8h3.4c.4 0 .8.3.8.8V7M6.5 7l.9 12.1c.1 1 .9 1.9 2 1.9h5.2c1.1 0 1.9-.9 2-1.9L17.5 7M10 11v6M14 11v6"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const CheckIcon = ({ color, size = 18, width = 2.2 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
    <Path d="M4.5 10.5l3.5 3.5 7.5-8" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
