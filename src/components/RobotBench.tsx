import { elbow } from '../services/labs';
import { useId } from 'react';

export default function RobotBench({
  offset = 26,
  feedback = true,
  compact = false,
}: {
  offset?: number;
  feedback?: boolean;
  compact?: boolean;
}) {
  const name = 'grid' + useId().replace(/:/g, '');
  const cup = 208 + offset;
  const x = feedback ? cup : 208;
  const joint = elbow(x - 44);
  const pivot = joint.x + ' ' + joint.y;
  const ok = Math.abs(cup - x) <= 6;
  const label = compact
    ? '桌面示意，机械臂对准杯子，右侧为放置托盘'
    : `桌面俯视图。杯子偏移 ${offset} 毫米，抓取中心与杯子相差 ${Math.abs(cup - x)} 毫米。`;
  return (
    <svg className="robot-bench" viewBox="0 0 416 214" role="img" aria-label={label}>
      <defs>
        <pattern id={name} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M16 0H0V16" stroke="#47637a" strokeOpacity=".32" fill="none" />
        </pattern>
      </defs>
      <rect x="1" y="1" width="414" height="212" rx="12" fill="#112234" stroke="#334e65" />
      <rect x="10" y="9" width="396" height="194" rx="9" fill={`url(#${name})`} />
      <g fill="#b8c7da" fontSize="13">
        <text x="19" y="27">
          桌面俯视
        </text>
        <text x="348" y="27">
          托盘
        </text>
      </g>
      <g fill="#1c4052" stroke="#76d7c5">
        <rect x="318" y="43" width="78" height="128" rx="10" />
        <rect x="325" y="50" width="64" height="114" rx="6" fill="#193549" strokeOpacity=".6" />
        <circle cx="357" cy="107" r="23" fill="none" strokeDasharray="4 5" strokeOpacity=".7" />
        <path d="M349 107h16m-8-8v16" strokeOpacity=".8" />
      </g>
      <g stroke="#94c7ff" fill="none" strokeWidth="1.5" strokeDasharray="5 4">
        <circle cx="208" cy="107" r="18" />
        <path d="M208 77V48M208 140V161" opacity=".65" />
      </g>
      <g fill="none" strokeLinecap="round">
        <path d={'M52 156L' + pivot} stroke="#547d9b" strokeWidth="30" />
        <path d={'M52 156L' + pivot} stroke="#bad4e6" strokeWidth="22" />
        <path d={`M${pivot}L${x - 44} 107`} stroke="#6086a3" strokeWidth="24" />
        <path d={`M${pivot}L${x - 44} 107`} stroke="#d3e2ee" strokeWidth="16" />
        <path d={`M${pivot}L${x - 44} 107`} stroke="#6c8da4" strokeWidth="3" />
      </g>
      <circle cx="52" cy="156" r="29" fill="#182b3d" stroke="#a4c0d4" strokeWidth="5" />
      <circle cx="52" cy="156" r="16" fill="#47748d" stroke="#91b0c7" strokeWidth="2" />
      <circle cx={joint.x} cy={joint.y} r="15" fill="#1a394d" stroke="#d3e2ee" strokeWidth="4" />
      <circle cx={joint.x} cy={joint.y} r="5" fill="#72dcc8" />
      <g transform={`translate(${cup} 107)`}>
        <path d="M9 -9Q32 -13 24 3Q21 10 12 8" fill="none" stroke="#80bfff" strokeWidth="5" />
        <circle r="17" fill="#226baa" stroke="#a4d8ff" strokeWidth="3" />
        <circle r="12" fill="#123f6e" stroke="#479edc" />
      </g>
      <g
        transform={`translate(${x} 107)`}
        fill="none"
        stroke={ok ? '#72dcc8' : '#ffb875'}
        strokeWidth="5.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="M-44 0H-33V-25H6V-20M-33 0V25H6V20" />
        <rect x="-54" y="-8" width="15" height="16" rx="3" fill="#182d40" strokeWidth="3" />
      </g>
      {compact ? (
        <g stroke="#72dcc8" fill="none" strokeWidth="2">
          <path d="M265 108H304" strokeDasharray="5 4" />
          <path d="M297 101L304 108L297 115" />
        </g>
      ) : (
        <g stroke="#8ba4bc" strokeWidth="1.2">
          <path d={`M208 154v10M208 159H${cup}M${cup} 154v10`} />
        </g>
      )}
      <text x="207" y="191" textAnchor="middle" fontSize="14" fill={ok ? '#88e2cb' : '#ffbd83'}>
        {compact ? '观察 → 抓取 → 放置' : `位置偏移 ${offset} mm`}
      </text>
    </svg>
  );
}
