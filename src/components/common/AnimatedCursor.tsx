'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

interface LeafParticle {
  x: number;
  y: number;
  size: number;
  alpha: number;
  rotation: number;
  rotationSpeed: number;
  speedX: number;
  speedY: number;
  swayAngle: number;
  swaySpeed: number;
}

export default function AnimatedCursor() {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith('/admin');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  const particles = useRef<LeafParticle[]>([]);
  const animationFrameId = useRef<number | null>(null);

  useEffect(() => {
    if (isAdmin) return;

    // Only enable on desktop with mouse pointer (never touchscreens/mobile)
    const isTouchOrSmall =
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth < 1024 ||
      'ontouchstart' in window;

    if (isTouchOrSmall) return;

    // Preload flower image for smooth canvas rendering
    const leafImg = new Image();
    leafImg.src = '/images/leaf-cursor.png';

    let prevX = -100;
    let prevY = -100;

    const handleMouseMove = (e: MouseEvent) => {
      const { clientX: x, clientY: y } = e;
      setIsVisible(true);

      const dx = x - prevX;
      const dy = y - prevY;
      const speed = Math.hypot(dx, dy);

      // Spawn falling mini flowers trail behind the cursor
      if (speed > 2 && Math.random() < 0.42 && particles.current.length < 32) {
        particles.current.push({
          x: x + (Math.random() - 0.5) * 12,
          y: y + (Math.random() - 0.5) * 12,
          size: Math.random() * 0.45 + 0.55,
          alpha: 0.9,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.08,
          speedX: (Math.random() - 0.5) * 1.2,
          speedY: Math.random() * 1.1 + 0.7,
          swayAngle: Math.random() * Math.PI * 2,
          swaySpeed: Math.random() * 0.05 + 0.03,
        });
      }

      prevX = x;
      prevY = y;
    };

    const handleMouseLeave = () => setIsVisible(false);
    const handleMouseEnter = () => setIsVisible(true);

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('mouseenter', handleMouseEnter);

    // Setup Canvas for falling mini-flowers
    const canvas = canvasRef.current;
    let ctx: CanvasRenderingContext2D | null = null;
    const resizeCanvas = () => {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    if (canvas) {
      ctx = canvas.getContext('2d');
      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);
    }

    const render = () => {
      if (ctx && canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for (let i = particles.current.length - 1; i >= 0; i--) {
          const p = particles.current[i];
          p.swayAngle += p.swaySpeed;
          p.x += p.speedX + Math.sin(p.swayAngle) * 0.8;
          p.y += p.speedY;
          p.rotation += p.rotationSpeed;
          p.alpha -= 0.016;
          p.size *= 0.99;

          if (p.alpha <= 0.01 || p.size <= 0.15) {
            particles.current.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.globalAlpha = p.alpha;

          const baseSize = 20;
          const w = baseSize * p.size;
          const h = baseSize * p.size;

          if (leafImg.complete && leafImg.naturalWidth > 0) {
            ctx.drawImage(leafImg, -w / 2, -h / 2, w, h);
          } else {
            ctx.beginPath();
            ctx.moveTo(0, -w * 0.45);
            ctx.bezierCurveTo(w * 0.35, -w * 0.25, w * 0.4, w * 0.2, 0, w * 0.45);
            ctx.bezierCurveTo(-w * 0.4, w * 0.2, -w * 0.35, -w * 0.25, 0, -w * 0.45);
            ctx.fillStyle = '#5e2d6a';
            ctx.fill();
          }

          ctx.restore();
        }
      }

      animationFrameId.current = requestAnimationFrame(render);
    };

    animationFrameId.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', resizeCanvas);
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('mouseenter', handleMouseEnter);
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    };
  }, [isAdmin]);

  if (isAdmin) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[99998] hidden lg:block"
      style={{ opacity: isVisible ? 1 : 0, transition: 'opacity 0.3s ease' }}
    />
  );
}
