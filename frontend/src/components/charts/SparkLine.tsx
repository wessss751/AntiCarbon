import { Line, LineChart, ResponsiveContainer } from 'recharts';

interface SparkLinePoint {
  label: string;
  value: number;
}

interface SparkLineProps {
  data: SparkLinePoint[];
  color?: string;
  className?: string;
}

export function SparkLine({ className, color = '#4ade80', data }: SparkLineProps) {
  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 4 }}>
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
