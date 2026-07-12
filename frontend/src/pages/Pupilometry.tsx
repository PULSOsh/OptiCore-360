import { useState, useRef, useEffect } from 'react';

// Declare FaceMesh on window for TS
declare global {
  interface Window {
    FaceMesh: any;
  }
}

export function Pupilometry() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [loadingIA, setLoadingIA] = useState(false);
  const [frameWidth, setFrameWidth] = useState<number>(135);
  const [cameraDistance, setCameraDistance] = useState<number>(400); // 400mm default
  const [faceError, setFaceError] = useState<string | null>(null);
  
  const [results, setResults] = useState<{
    od: { dnp: string, altura: string },
    oe: { dnp: string, altura: string },
    total: string
  } | null>(null);

  const imageRef = useRef<HTMLImageElement>(new Image());

  const markersRef = useRef({
    frameLeft: { x: 0.25, y: 0.45, label: "Ponta Esq. Armação", color: "#ffb300" },
    frameRight: { x: 0.75, y: 0.45, label: "Ponta Dir. Armação", color: "#ffb300" },
    bridge: { x: 0.50, y: 0.46, label: "Ponte Nasal", color: "#00e5ff" },
    pupilOD: { x: 0.44, y: 0.45, label: "Pupila OD", color: "#76ff03" },
    pupilOE: { x: 0.56, y: 0.45, label: "Pupila OE", color: "#76ff03" },
    frameBottomOD: { x: 0.44, y: 0.54, label: "Aro Inferior OD", color: "#d500f9" },
    frameBottomOE: { x: 0.56, y: 0.54, label: "Aro Inferior OE", color: "#d500f9" }
  });

  const stateRef = useRef({
    initialized: false,
    draggedKey: null as string | null,
    markerRadius: 8,
    scale: 1
  });

  const calculateValues = (currentFrameWidth: number, distCam: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const markers = markersRef.current;
    const s = stateRef.current;

    const framePx = Math.hypot(markers.frameRight.x - markers.frameLeft.x, markers.frameRight.y - markers.frameLeft.y);
    s.scale = framePx / currentFrameWidth; 
    if (s.scale <= 0) s.scale = 1;

    // Medidas base capturadas da foto (DNP de Convergência aparente)
    let dnpOD_raw = Math.abs(markers.bridge.x - markers.pupilOD.x) / s.scale;
    let dnpOE_raw = Math.abs(markers.bridge.x - markers.pupilOE.x) / s.scale;
    
    // 1. Compensação de Profundidade (Foreshortening / Vertex Distance)
    // A armação está aprox 14mm mais próxima da câmera que a córnea. O que está no fundo parece menor.
    // Multiplicamos para corrigir a escala distorcida pelo plano 2D.
    const depthFactor = (distCam + 14) / distCam;
    let dnpOD = dnpOD_raw * depthFactor;
    let dnpOE = dnpOE_raw * depthFactor;
    
    // Compensação Trigonométrica (Desfazendo a convergência da câmera para achar a DNP anatômica)
    const trigFactor = (distCam + 27.5) / distCam;
    dnpOD = dnpOD * trigFactor;
    dnpOE = dnpOE * trigFactor;

    // Compensação do Ângulo Kappa (Reflexo de Purkinje)
    dnpOD = Math.max(0, dnpOD - 0.5);
    dnpOE = Math.max(0, dnpOE - 0.5);

    const altOD_mm = Math.abs(markers.frameBottomOD.y - markers.pupilOD.y) / s.scale;
    const altOE_mm = Math.abs(markers.frameBottomOE.y - markers.pupilOE.y) / s.scale;

    setResults({
      od: { 
        dnp: dnpOD.toFixed(1), 
        altura: altOD_mm.toFixed(1) 
      },
      oe: { 
        dnp: dnpOE.toFixed(1), 
        altura: altOE_mm.toFixed(1) 
      },
      total: (dnpOD + dnpOE).toFixed(1)
    });
  };

  useEffect(() => {
    if (imageLoaded) {
      calculateValues(frameWidth, cameraDistance);
      draw(); // Força o redesenho se a largura mudar pelo input
    }
  }, [frameWidth, cameraDistance]);

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas || !imageLoaded) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const markers = markersRef.current;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imageRef.current, 0, 0, canvas.width, canvas.height);

    ctx.beginPath();
    ctx.moveTo(markers.frameLeft.x, markers.frameLeft.y);
    ctx.lineTo(markers.frameRight.x, markers.frameRight.y);
    ctx.strokeStyle = "#ffb300";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.moveTo(markers.bridge.x, 0);
    ctx.lineTo(markers.bridge.x, canvas.height);
    ctx.strokeStyle = "rgba(0, 229, 255, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(markers.bridge.x, markers.pupilOD.y);
    ctx.lineTo(markers.pupilOD.x, markers.pupilOD.y);
    ctx.strokeStyle = "#76ff03";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(markers.bridge.x, markers.pupilOE.y);
    ctx.lineTo(markers.pupilOE.x, markers.pupilOE.y);
    ctx.strokeStyle = "#76ff03";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(markers.pupilOD.x, markers.pupilOD.y);
    ctx.lineTo(markers.pupilOD.x, markers.frameBottomOD.y);
    ctx.strokeStyle = "#d500f9";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(markers.pupilOE.x, markers.pupilOE.y);
    ctx.lineTo(markers.pupilOE.x, markers.frameBottomOE.y);
    ctx.strokeStyle = "#d500f9";
    ctx.stroke();

    for (const key of Object.keys(markers)) {
      const k = key as keyof typeof markers;
      const marker = markers[k];
      
      ctx.shadowBlur = 10;
      ctx.shadowColor = marker.color;
      ctx.beginPath();
      ctx.arc(marker.x, marker.y, stateRef.current.markerRadius, 0, Math.PI * 2);
      ctx.fillStyle = marker.color;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(marker.x, marker.y, stateRef.current.markerRadius + 2, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px Inter, sans-serif";
      const textWidth = ctx.measureText(marker.label).width;
      ctx.fillStyle = "rgba(12, 13, 14, 0.85)";
      ctx.fillRect(marker.x - textWidth/2 - 4, marker.y - 18 - 12, textWidth + 8, 16);
      ctx.fillStyle = marker.color;
      ctx.fillText(marker.label, marker.x - textWidth/2, marker.y - 18);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result as string;
      imageRef.current.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        
        const container = canvas.parentElement;
        const maxWidth = container?.clientWidth || 800;
        const aspectRatio = imageRef.current.naturalHeight / imageRef.current.naturalWidth;
        
        canvas.width = maxWidth;
        canvas.height = maxWidth * aspectRatio;

        const markers = markersRef.current;
        for (const k of Object.keys(markers)) {
          const key = k as keyof typeof markers;
          markers[key].x = markers[key].x * (stateRef.current.initialized ? 1 : canvas.width);
          markers[key].y = markers[key].y * (stateRef.current.initialized ? 1 : canvas.height);
        }
        stateRef.current.initialized = true;

        setImageLoaded(true);
        setFaceError(null);
        calculateValues(frameWidth, cameraDistance);
        draw();
      };
      imageRef.current.src = src;
    };
    reader.readAsDataURL(file);
  };

  const runIA = () => {
    if (!window.FaceMesh) {
      alert("Reconhecimento facial não carregado. Verifique sua conexão com a internet.");
      return;
    }
    setLoadingIA(true);
    setFaceError(null);

    const faceMesh = new window.FaceMesh({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
    });

    faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    faceMesh.onResults((results: any) => {
      if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
        const landmarks = results.multiFaceLandmarks[0];
        const getPx = (l: any) => ({ x: l.x * canvasRef.current!.width, y: l.y * canvasRef.current!.height });
        
        const irisLeft = getPx(landmarks[468]); // OE na vida real, lado direito na foto
        const irisRight = getPx(landmarks[473]); // OD na vida real, lado esquerdo na foto
        const noseBridge = getPx(landmarks[8]);
        
        // Validação Ortogonal (Roll e Yaw)
        const faceLeft = getPx(landmarks[234]); // Borda esquerda na foto
        const faceRight = getPx(landmarks[454]); // Borda direita na foto
        
        // 1. Calculando Roll (Inclinação lateral)
        const dy = Math.abs(irisRight.y - irisLeft.y);
        const dx = Math.abs(irisRight.x - irisLeft.x);
        const rollAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
        
        // 2. Calculando Yaw (Rotação sobre eixo vertical)
        const distNoseToLeft = Math.abs(noseBridge.x - faceLeft.x);
        const distNoseToRight = Math.abs(faceRight.x - noseBridge.x);
        const yawRatio = Math.abs(distNoseToLeft - distNoseToRight) / Math.max(distNoseToLeft, distNoseToRight);
        
        let errorMsg = null;
        if (rollAngle > 2.5) {
          errorMsg = "Cabeça inclinada. Alinhe horizontalmente para evitar paralaxe.";
        } else if (yawRatio > 0.18) {
          errorMsg = "Rosto girado. Olhe diretamente para a câmera para não alterar a DNP.";
        }
        
        if (errorMsg) {
          setFaceError(errorMsg);
        }

        const markers = markersRef.current;
        markers.pupilOE.x = irisLeft.x;
        markers.pupilOE.y = irisLeft.y;
        markers.pupilOD.x = irisRight.x;
        markers.pupilOD.y = irisRight.y;
        markers.bridge.x = noseBridge.x;

        markers.frameLeft.x = faceRight.x; 
        markers.frameLeft.y = irisLeft.y;
        markers.frameRight.x = faceLeft.x; 
        markers.frameRight.y = irisRight.y;

        calculateValues(frameWidth, cameraDistance);
        draw();
      } else {
        alert("Rosto não detectado de forma clara.");
      }
      setLoadingIA(false);
    });

    faceMesh.send({ image: imageRef.current }).catch(() => {
      alert("Erro na IA");
      setLoadingIA(false);
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const getMousePos = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    };

    const handleStart = (e: MouseEvent | TouchEvent) => {
      if (!imageLoaded) return;
      const pos = getMousePos(e);
      for (const k of Object.keys(markersRef.current)) {
        const key = k as keyof typeof markersRef.current;
        const m = markersRef.current[key];
        if (Math.hypot(m.x - pos.x, m.y - pos.y) <= stateRef.current.markerRadius + 22) {
          stateRef.current.draggedKey = key;
          if (e.cancelable) e.preventDefault();
          break;
        }
      }
    };

    const handleMove = (e: MouseEvent | TouchEvent) => {
      if (!stateRef.current.draggedKey) return;
      const pos = getMousePos(e);
      const m = markersRef.current[stateRef.current.draggedKey as keyof typeof markersRef.current];
      m.x = Math.max(0, Math.min(pos.x, canvas.width));
      m.y = Math.max(0, Math.min(pos.y, canvas.height));
      calculateValues(frameWidth, cameraDistance);
      draw();
      if (e.cancelable) e.preventDefault();
    };

    const handleEnd = () => {
      stateRef.current.draggedKey = null;
    };

    canvas.addEventListener('mousedown', handleStart);
    canvas.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleEnd);
    canvas.addEventListener('touchstart', handleStart, { passive: false });
    canvas.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleEnd);

    return () => {
      canvas.removeEventListener('mousedown', handleStart);
      canvas.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      canvas.removeEventListener('touchstart', handleStart);
      canvas.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [imageLoaded, frameWidth, cameraDistance]);

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-border flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary tracking-tight">Pupilometria IA</h1>
          <p className="text-sm text-textSecondary mt-1">Validação clínica c/ compensação Kappa e convergência ocular.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col">
            <label className="text-[10px] font-bold text-textSecondary uppercase mb-1">Armação (mm)</label>
            <input 
              type="number" 
              value={frameWidth}
              onChange={(e) => setFrameWidth(Number(e.target.value) || 0)}
              className="bg-background border border-border text-textPrimary text-sm font-bold rounded px-3 py-1.5 focus:border-brandPrimary focus:outline-none w-24"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-[10px] font-bold text-textSecondary uppercase mb-1">Distância da câmera (mm)</label>
            <input
              type="number"
              min={150}
              step={10}
              value={cameraDistance}
              onChange={(e) => setCameraDistance(Number(e.target.value) || 0)}
              className="bg-background border border-border text-textPrimary text-sm font-bold rounded px-3 py-1.5 focus:border-brandPrimary focus:outline-none w-32"
            />
          </div>
          
          <label className="bg-background border border-border text-textPrimary font-bold text-sm px-4 py-2 mt-4 rounded hover:bg-surface-alt transition-colors cursor-pointer">
            Carregar Foto
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </label>
          
          {imageLoaded && (
            <button 
              onClick={runIA}
              disabled={loadingIA}
              className="bg-brandPrimary text-textPrimary font-bold text-sm px-4 py-2 mt-4 rounded hover:bg-brandPrimary-hover transition-colors disabled:opacity-50"
            >
              {loadingIA ? 'Processando...' : 'Detectar c/ IA'}
            </button>
          )}
        </div>
      </div>

      {faceError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-xl flex items-center gap-3">
          <span className="text-xl">⚠️</span>
          <div>
            <strong className="block text-sm">Problema Geométrico Detectado</strong>
            <span className="text-xs">{faceError}</span>
          </div>
        </div>
      )}

      {imageLoaded && (
        <div className="bg-[#ffb300]/10 border border-[#ffb300]/30 text-[#ffb300] p-4 rounded-xl flex items-center gap-3 animate-pulse">
          <span className="text-xl">👉</span>
          <div>
            <strong className="block text-sm">Ação Necessária</strong>
            <span className="text-xs">A IA estimou a armação, mas você PRECISA arrastar as bolinhas amarelas para as pontas reais da armação na foto para cravar a escala.</span>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="flex-1 bg-surface-alt border border-border rounded-xl p-4 flex justify-center items-center overflow-hidden min-h-[400px]">
          {!imageLoaded && (
            <div className="text-textSecondary text-center">
              <div className="text-4xl mb-2">📸</div>
              Carregue uma foto do rosto vestindo a armação.
            </div>
          )}
          <canvas ref={canvasRef} className={`max-w-full cursor-crosshair ${imageLoaded ? 'block' : 'hidden'}`} style={{touchAction: 'none'}} />
        </div>

        {results && (
          <div className="w-full lg:w-80 space-y-4">
            <div className="bg-surface border border-border rounded-xl p-5">
              <h3 className="text-[13px] font-bold text-textSecondary uppercase tracking-wider mb-4 flex items-center justify-between">
                Medidas Corrigidas
                <span className="bg-brandPrimary/20 text-brandPrimary text-[10px] px-2 py-0.5 rounded">ANSI/ISO</span>
              </h3>
              
              <div className="space-y-4">
                {/* OLHO DIREITO */}
                <div>
                  <div className="text-[#76ff03] font-bold text-xs uppercase mb-2">Olho Direito (OD)</div>
                  <div className="bg-surface-alt rounded p-2 border border-border/50">
                    <div className="flex justify-between text-textPrimary text-xs mb-1">
                      <span className="text-textSecondary">DNP:</span>
                      <span className="font-bold">{results.od.dnp} mm</span>
                    </div>
                    <div className="flex justify-between text-textPrimary text-xs">
                      <span className="text-textSecondary">Altura:</span>
                      <span className="font-bold">{results.od.altura} mm</span>
                    </div>
                  </div>
                </div>

                <div className="h-px bg-border"></div>

                {/* OLHO ESQUERDO */}
                <div>
                  <div className="text-[#76ff03] font-bold text-xs uppercase mb-2">Olho Esquerdo (OE)</div>
                  <div className="bg-surface-alt rounded p-2 border border-border/50">
                    <div className="flex justify-between text-textPrimary text-xs mb-1">
                      <span className="text-textSecondary">DNP:</span>
                      <span className="font-bold">{results.oe.dnp} mm</span>
                    </div>
                    <div className="flex justify-between text-textPrimary text-xs">
                      <span className="text-textSecondary">Altura:</span>
                      <span className="font-bold">{results.oe.altura} mm</span>
                    </div>
                  </div>
                </div>

                <div className="h-px bg-border"></div>

                {/* TOTAIS */}
                <div className="pt-2">
                  <div className="bg-surface-alt p-3 rounded text-center border border-border/30">
                    <div className="text-[10px] text-textSecondary uppercase tracking-wider font-bold mb-1">DNP Total</div>
                    <div className="text-2xl font-black text-textPrimary">{results.total} mm</div>
                  </div>
                </div>
                <div className="text-[9px] text-textSecondary mt-2 text-center">
                  *Compensação reflexo corneano (-0.5mm) aplicada.
                </div>
              </div>
            </div>
            
            <div className="bg-background border border-border rounded-xl p-4 text-xs text-textSecondary">
              <strong className="text-textPrimary block mb-1">Passo a Passo:</strong>
              <ul className="list-disc pl-4 space-y-2">
                <li>Informe a <strong>largura da armação</strong> (em mm).</li>
                <li>Clique em "Detectar com IA" para localizar pupilas e aferir paralaxe.</li>
                <li>Arraste os marcadores <strong className="text-[#ffb300]">amarelos</strong> para as extremidades exatas da armação para cravar a escala.</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

