'use client';

import '@google/model-viewer';

// Rotating 3D model for a team/player GLB. Loaded client-side only
// (via next/dynamic ssr:false) so pages without models carry no 3D JS.
export default function Model3DViewer({ src, alt }) {
  return (
    <model-viewer
      src={src}
      alt={alt}
      auto-rotate
      camera-controls
      loading="eager"
      reveal="auto"
      style={{
        width: '100%',
        height: '100%',
        background: 'transparent',
        borderRadius: '10px',
      }}
    />
  );
}
