import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'LILA BLACK — Player Behavior Visualizer',
  description: 'Explore player behavior, kill zones, and movement patterns across LILA BLACK maps with interactive heatmaps and timeline playback.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
