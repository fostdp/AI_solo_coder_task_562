import React, { useRef, useEffect, useCallback } from 'react';

interface Node {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
}

interface DrugParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
}

interface HydrogelCanvasProps {
  swellingRatio: number;
  drugConcentration: number;
  meshSize: number;
  isAnimating: boolean;
  meshDeformation: number;
  networkStrain: number;
}

const HydrogelCanvas: React.FC<HydrogelCanvasProps> = ({
  swellingRatio,
  drugConcentration,
  meshSize,
  isAnimating,
  meshDeformation,
  networkStrain
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nodesRef = useRef<Node[]>([]);
  const drugParticlesRef = useRef<DrugParticle[]>([]);
  const animationRef = useRef<number>();
  const timeRef = useRef(0);

  const initNetwork = useCallback((canvas: HTMLCanvasElement) => {
    const nodes: Node[] = [];
    const gridSize = 12;
    const spacing = Math.min(canvas.width, canvas.height) / (gridSize + 2);
    
    for (let i = 0; i < gridSize; i++) {
      for (let j = 0; j < gridSize; j++) {
        const x = spacing * (i + 1.5) + (Math.random() - 0.5) * spacing * 0.3;
        const y = spacing * (j + 1.5) + (Math.random() - 0.5) * spacing * 0.3;
        nodes.push({
          x, y,
          baseX: x,
          baseY: y,
          vx: 0,
          vy: 0
        });
      }
    }
    nodesRef.current = nodes;

    const particles: DrugParticle[] = [];
    const particleCount = 80;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * Math.min(canvas.width, canvas.height) * 0.35;
      particles.push({
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,
        size: 3 + Math.random() * 2,
        opacity: 0.8 + Math.random() * 0.2
      });
    }
    drugParticlesRef.current = particles;
  }, []);

  const drawNetwork = useCallback((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    const nodes = nodesRef.current;
    const gridSize = 12;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const scale = Math.pow(swellingRatio, 1/3);
    const strainFactor = 1 + networkStrain * 0.5;
    const deformationJitter = meshDeformation * 0.03;

    const baseColor = networkStrain > 0.5 ? 
      `rgb(${100 + networkStrain * 200}, ${149 - networkStrain * 100}, ${237 - networkStrain * 150})` :
      `rgba(100, 149, 237, ${0.3 + swellingRatio * 0.05})`;
    
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 1.5 + networkStrain * 0.5;

    for (let i = 0; i < gridSize; i++) {
      for (let j = 0; j < gridSize; j++) {
        const idx = i * gridSize + j;
        const node = nodes[idx];
        
        const distanceFromCenter = Math.sqrt(
          Math.pow((node.baseX - centerX) / centerX, 2) +
          Math.pow((node.baseY - centerY) / centerY, 2)
        );
        const radialStretch = 1 + distanceFromCenter * networkStrain * strainFactor;
        
        let scaledX = centerX + (node.baseX - centerX) * scale * radialStretch;
        let scaledY = centerY + (node.baseY - centerY) * scale * radialStretch;
        
        scaledX += Math.sin(timeRef.current * 0.02 + i) * 2 + (Math.random() - 0.5) * deformationJitter;
        scaledY += Math.cos(timeRef.current * 0.02 + j) * 2 + (Math.random() - 0.5) * deformationJitter;
        
        node.x = scaledX;
        node.y = scaledY;

        if (i < gridSize - 1) {
          const rightIdx = (i + 1) * gridSize + j;
          const rightNode = nodes[rightIdx];
          const rightDistance = Math.sqrt(
            Math.pow((rightNode.baseX - centerX) / centerX, 2) +
            Math.pow((rightNode.baseY - centerY) / centerY, 2)
          );
          const rightRadialStretch = 1 + rightDistance * networkStrain * strainFactor;
          const rightScaledX = centerX + (rightNode.baseX - centerX) * scale * rightRadialStretch;
          const rightScaledY = centerY + (rightNode.baseY - centerY) * scale * rightRadialStretch;
          
          const bondLength = Math.sqrt(
            Math.pow(node.x - rightScaledX, 2) + 
            Math.pow(node.y - rightScaledY, 2)
          );
          const stressColor = bondLength > 30 ? 
            `rgba(255, ${Math.max(0, 150 - (bondLength - 30) * 5)}, 100, ${0.5 + Math.min(0.3, (bondLength - 30) * 0.01)})` :
            baseColor;
          ctx.strokeStyle = stressColor;
          
          ctx.beginPath();
          ctx.moveTo(node.x, node.y);
          ctx.lineTo(rightScaledX, rightScaledY);
          ctx.stroke();
          
          ctx.strokeStyle = baseColor;
        }

        if (j < gridSize - 1) {
          const bottomIdx = i * gridSize + (j + 1);
          const bottomNode = nodes[bottomIdx];
          const bottomDistance = Math.sqrt(
            Math.pow((bottomNode.baseX - centerX) / centerX, 2) +
            Math.pow((bottomNode.baseY - centerY) / centerY, 2)
          );
          const bottomRadialStretch = 1 + bottomDistance * networkStrain * strainFactor;
          const bottomScaledX = centerX + (bottomNode.baseX - centerX) * scale * bottomRadialStretch;
          const bottomScaledY = centerY + (bottomNode.baseY - centerY) * scale * bottomRadialStretch;
          
          ctx.beginPath();
          ctx.moveTo(node.x, node.y);
          ctx.lineTo(bottomScaledX, bottomScaledY);
          ctx.stroke();
        }
      }
    }

    nodes.forEach(node => {
      const nodeStress = Math.sqrt(
        Math.pow((node.x - node.baseX) / 20, 2) +
        Math.pow((node.y - node.baseY) / 20, 2)
      );
      const nodeColor = nodeStress > 1 ?
        `rgba(255, ${Math.max(0, 150 - nodeStress * 50)}, 100, 0.9)` :
        'rgba(100, 149, 237, 1)';
      
      const gradient = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, 5 + networkStrain * 2);
      gradient.addColorStop(0, nodeColor);
      gradient.addColorStop(1, 'rgba(100, 149, 237, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(node.x, node.y, 5 + networkStrain * 2, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [swellingRatio, networkStrain, meshDeformation]);

  const drawDrugParticles = useCallback((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    const particles = drugParticlesRef.current;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const scale = Math.pow(swellingRatio, 1/3);
    const maxRadius = Math.min(canvas.width, canvas.height) * 0.4 * scale;
    const concentrationFactor = drugConcentration / 100;

    particles.forEach((particle, index) => {
      if (Math.random() < concentrationFactor * 0.1) {
        particle.vx += (Math.random() - 0.5) * 0.5;
        particle.vy += (Math.random() - 0.5) * 0.5;
      }

      particle.x += particle.vx * (0.5 + swellingRatio * 0.1);
      particle.y += particle.vy * (0.5 + swellingRatio * 0.1);

      const dx = particle.x - centerX;
      const dy = particle.y - centerY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > maxRadius) {
        particle.x = centerX + (dx / dist) * maxRadius * 0.9;
        particle.y = centerY + (dy / dist) * maxRadius * 0.9;
        particle.vx *= -0.5;
        particle.vy *= -0.5;
      }

      particle.vx *= 0.98;
      particle.vy *= 0.98;

      const opacity = particle.opacity * concentrationFactor;
      const hue = 30 + (1 - concentrationFactor) * 20;
      
      ctx.fillStyle = `hsla(${hue}, 80%, 50%, ${opacity})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `hsla(${hue}, 90%, 70%, ${opacity * 0.5})`;
      ctx.beginPath();
      ctx.arc(particle.x - 1, particle.y - 1, particle.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [swellingRatio, drugConcentration]);

  const drawWaterMolecules = useCallback((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    const waterCount = Math.floor(swellingRatio * 15);
    
    for (let i = 0; i < waterCount; i++) {
      const angle = (i / waterCount) * Math.PI * 2 + timeRef.current * 0.01;
      const radius = Math.min(canvas.width, canvas.height) * 0.3 * Math.pow(swellingRatio, 1/3);
      const x = canvas.width / 2 + Math.cos(angle) * radius;
      const y = canvas.height / 2 + Math.sin(angle) * radius;

      ctx.fillStyle = 'rgba(135, 206, 250, 0.6)';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(x - 2, y - 2, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [swellingRatio]);

  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const gradient = ctx.createRadialGradient(
      canvas.width / 2, canvas.height / 2, 0,
      canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.5
    );
    gradient.addColorStop(0, 'rgba(240, 248, 255, 0.9)');
    gradient.addColorStop(0.5, 'rgba(230, 240, 255, 0.7)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawWaterMolecules(ctx, canvas);
    drawNetwork(ctx, canvas);
    drawDrugParticles(ctx, canvas);

    const scale = Math.pow(swellingRatio, 1/3);
    const borderSize = Math.min(canvas.width, canvas.height) * 0.4 * scale;
    ctx.strokeStyle = `rgba(100, 149, 237, ${0.3 + swellingRatio * 0.05})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(canvas.width / 2, canvas.height / 2, borderSize, borderSize, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (isAnimating) {
      timeRef.current++;
    }

    animationRef.current = requestAnimationFrame(animate);
  }, [swellingRatio, isAnimating, drawNetwork, drawDrugParticles, drawWaterMolecules]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      initNetwork(canvas);
    }
  }, [initNetwork]);

  useEffect(() => {
    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [animate]);

  return (
    <canvas
      ref={canvasRef}
      width={500}
      height={500}
      className="border-2 border-blue-200 rounded-xl shadow-lg bg-white"
    />
  );
};

export default HydrogelCanvas;
