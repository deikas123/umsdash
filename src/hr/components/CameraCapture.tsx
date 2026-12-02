/**
 * CameraCapture — live front-camera selfie component.
 * Uses getUserMedia (front-facing), canvas capture at 640×640 JPEG 70%.
 * No file/gallery uploads. Camera stops after capture.
 */
import { useEffect, useRef, useState, useCallback } from 'react';
import { Camera, RefreshCw, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';

interface CameraCaptureProps {
  onCapture: (blob: Blob, dataUrl: string) => void;
  onClear: () => void;
  capturedDataUrl: string | null;
  disabled?: boolean;
}

export function CameraCapture({ onCapture, onClear, capturedDataUrl, disabled }: CameraCaptureProps) {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [state, setState]       = useState<'idle' | 'requesting' | 'live' | 'captured' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [capturing, setCapturing] = useState(false);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(async () => {
    setErrorMsg('');
    setState('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setState('live');
    } catch (err: any) {
      stopStream();
      const msg = err?.name === 'NotAllowedError'
        ? 'Camera permission denied. Please allow camera access in your browser settings.'
        : err?.name === 'NotFoundError'
        ? 'No camera found on this device.'
        : `Camera error: ${err?.message ?? 'Unknown error'}`;
      setErrorMsg(msg);
      setState('error');
    }
  }, [stopStream]);

  // Start camera when component mounts (if not disabled and no captured image)
  useEffect(() => {
    if (!disabled && !capturedDataUrl) startCamera();
    return () => stopStream();
  }, [disabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCapture = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || state !== 'live') return;
    setCapturing(true);
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    const size   = 640;
    canvas.width  = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    // Mirror + crop to square
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const sq = Math.min(vw, vh);
    const sx = (vw - sq) / 2;
    const sy = (vh - sq) / 2;
    ctx.save();
    ctx.translate(size, 0);
    ctx.scale(-1, 1); // mirror
    ctx.drawImage(video, sx, sy, sq, sq, 0, 0, size, size);
    ctx.restore();

    canvas.toBlob(blob => {
      if (!blob) { setCapturing(false); return; }
      const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
      stopStream();
      setState('captured');
      setCapturing(false);
      onCapture(blob, dataUrl);
    }, 'image/jpeg', 0.7);
  }, [state, stopStream, onCapture]);

  const handleRetake = useCallback(() => {
    setState('idle');
    onClear();
    startCamera();
  }, [startCamera, onClear]);

  if (capturedDataUrl && state === 'captured') {
    return (
      <div className="space-y-3">
        <div className="relative rounded-xl overflow-hidden border-2 border-success aspect-square max-w-[280px] mx-auto">
          <img src={capturedDataUrl} alt="Captured" className="w-full h-full object-cover" />
          <div className="absolute bottom-2 left-2 bg-success/90 text-white text-xs px-2 py-0.5 rounded-full font-medium">
            ✓ Photo captured
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={handleRetake} className="w-full gap-2">
          <RefreshCw className="h-3.5 w-3.5" /> Retake Photo
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Camera viewport */}
      <div className="relative rounded-xl overflow-hidden bg-black aspect-square max-w-[280px] mx-auto border border-border">
        <video
          ref={videoRef}
          playsInline
          muted
          className="w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }} // mirror preview
        />

        {/* Circular face guide overlay */}
        {state === 'live' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-48 h-48 rounded-full border-2 border-white/60" />
            <p className="absolute bottom-3 text-white/80 text-xs">Centre your face</p>
          </div>
        )}

        {/* States */}
        <AnimatePresence>
          {state === 'requesting' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-white gap-2">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p className="text-sm">Starting camera…</p>
            </motion.div>
          )}
          {state === 'idle' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 text-white gap-2">
              <Camera className="h-8 w-8 opacity-50" />
              <p className="text-sm">Camera not started</p>
            </motion.div>
          )}
          {state === 'error' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 text-white gap-3 p-4 text-center">
              <AlertCircle className="h-8 w-8 text-destructive" />
              <p className="text-xs">{errorMsg}</p>
              <Button size="sm" variant="secondary" onClick={startCamera}>Retry</Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Hidden canvas for capture */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Capture button */}
      {state === 'live' && (
        <Button
          onClick={handleCapture}
          disabled={capturing || disabled}
          className="w-full gap-2"
          size="lg"
        >
          {capturing ? <><Loader2 className="h-4 w-4 animate-spin" />Processing…</> : <><Camera className="h-4 w-4" />Capture Photo</>}
        </Button>
      )}

      {state === 'error' && (
        <p className="text-xs text-muted-foreground text-center">
          Unable to access camera. Use "Request Exception" if you cannot take a photo.
        </p>
      )}
    </div>
  );
}
