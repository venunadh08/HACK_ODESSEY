import React, { useState, useRef, useEffect } from 'react';
import { Html5Qrcode, CameraDevice } from 'html5-qrcode';
import { AlertCircle, Camera, ScanLine, XCircle, RefreshCw } from 'lucide-react';

interface QRScannerProps {
    onScan: (decodedText: string) => void;
    scanResult: { type: 'success' | 'error' | 'warning'; text: string } | null;
    onRegisterStart: (startFn: () => void) => void;
    onRegisterStop: (stopFn: () => void) => void;
}

const scannerId = "qr-reader-container";

const QRScanner: React.FC<QRScannerProps> = ({ onScan, scanResult, onRegisterStart, onRegisterStop }) => {
    const [isScanning, setIsScanning] = useState(false);
    const [cameras, setCameras] = useState<CameraDevice[]>([]);
    const [selectedCameraId, setSelectedCameraId] = useState<string | undefined>(undefined);
    const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
    const [cameraError, setCameraError] = useState<string | null>(null);

    const getCameras = () => {
        setCameraError(null);
        Html5Qrcode.getCameras().then(devices => {
            if (devices && devices.length) {
                setCameras(devices);
                const backCamera = devices.find(device => device.label.toLowerCase().includes('back'));
                setSelectedCameraId(backCamera ? backCamera.id : devices[0].id);
            } else {
                setCameraError("No cameras found. Please ensure you have granted camera permissions.");
            }
        }).catch((err: any) => {
            console.error("Error getting cameras:", err);
            setCameraError("Failed to access cameras. Please check permissions.");
        });
    };

    useEffect(() => {
        getCameras();
    }, []);

    const onScanRef = useRef(onScan);
    const resultRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        onScanRef.current = onScan;
    }, [onScan]);

    useEffect(() => {
        if (scanResult) {
            setTimeout(() => {
                resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 100);
        }
    }, [scanResult]);

    const startScanner = async () => {
        setCameraError(null);
        if (!selectedCameraId) {
            setCameraError("No camera selected.");
            return;
        }

        if (!html5QrCodeRef.current) {
            html5QrCodeRef.current = new Html5Qrcode(scannerId, { verbose: false });
        }

        // Prevent starting if already scanning
        if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
            return;
        }

        const config = {
            fps: 10,
            qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
                const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
                return { width: minEdge * 0.7, height: minEdge * 0.7 };
            },
        };

        try {
            await html5QrCodeRef.current.start(
                selectedCameraId,
                config,
                (decodedText: string) => onScanRef.current(decodedText),
                (errorMessage: string) => { /* Ignore errors */ }
            );
            setIsScanning(true);
        } catch (err: any) {
            console.error("Failed to start QR scanner", err);
            setCameraError(`Failed to start camera: ${err.message || 'Unknown error'}`);
        }
    };

    const stopScanner = async () => {
        if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
            try {
                await html5QrCodeRef.current.stop();
                setIsScanning(false);
            } catch (err: any) {
                console.error("Failed to stop QR scanner", err);
            }
        }
    };

    // Expose control functions to parent
    useEffect(() => {
        onRegisterStart(startScanner);
        onRegisterStop(stopScanner);
    }, [selectedCameraId]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
                html5QrCodeRef.current.stop().catch(err => console.error("Cleanup failed", err));
            }
        };
    }, []);

    return (
        <div className="bg-white/5 backdrop-blur-2xl rounded-3xl border border-white/10 p-6 sm:p-8 shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-[0.03] pointer-events-none">
                <ScanLine className="w-32 h-32 text-white" />
            </div>
            <h3 className="text-white font-black text-xl mb-8 flex items-center font-heading uppercase tracking-[0.2em]">
                <ScanLine className="w-6 h-6 mr-3 text-gfg-gold" />
                Identity Scan
            </h3>

            {cameraError && (
                <div className="mb-6 flex items-start space-x-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 animate-shake">
                    <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <span className="text-sm font-body font-medium">{cameraError}</span>
                </div>
            )}

            {!isScanning && cameras.length > 0 && (
                <div className="mb-4">
                    <label htmlFor="camera-select" className="block text-[10px] font-heading font-black text-white/40 uppercase tracking-widest pl-1 mb-2">Target Optical Sensor</label>
                    <div className="flex gap-2">
                        <select
                            id="camera-select"
                            value={selectedCameraId}
                            onChange={(e) => setSelectedCameraId(e.target.value)}
                            className="w-full px-4 py-3 bg-black/40 border border-white/10 rounded-xl text-white font-bold outline-none focus:border-gfg-gold/50 transition-all text-sm appearance-none"
                        >
                            {cameras.map((camera: CameraDevice) => (
                                <option key={camera.id} value={camera.id} className="bg-[#1a1a1a]">
                                    {camera.label || `Camera ${camera.id}`}
                                </option>
                            ))}
                        </select>
                        <button onClick={getCameras} title="Refresh Cameras" className="p-3 bg-white/5 border border-white/10 rounded-xl text-gfg-gold hover:bg-white/10 transition-colors">
                            <RefreshCw className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            )}

            <div className="w-full max-w-sm mx-auto p-2 bg-white/5 border border-white/10 rounded-2xl shadow-inner relative group/scanner">
                <div className="w-full aspect-square rounded-xl overflow-hidden relative flex items-center justify-center bg-black/40">
                    <div id={scannerId} className="w-full h-full object-cover"></div>
                    {!isScanning && (
                        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center p-6 transition-all group-hover/scanner:bg-black/40">
                            <Camera className="w-16 h-16 text-gfg-gold mb-6 animate-pulse" />
                            <p className="text-white/60 text-center font-heading text-xs font-bold uppercase tracking-widest leading-relaxed">
                                Select a camera below and<br/>ignite the sensor
                            </p>
                        </div>
                    )}
                </div>
            </div>

            <div className="mt-8 flex flex-col gap-4">
                {!isScanning ? (
                    <button
                        onClick={startScanner}
                        className="w-full flex items-center justify-center gap-3 bg-gfg-gold hover:bg-[#f0b20a] text-black py-5 px-6 rounded-2xl font-black font-heading uppercase tracking-widest shadow-lg hover:shadow-gfg-gold/20 active:scale-[0.98] transition-all group"
                        disabled={!selectedCameraId}
                    >
                        <Camera className="w-6 h-6 group-hover:scale-110 transition-transform" />
                        Engage Scanner
                    </button>
                ) : (
                    <button
                        onClick={stopScanner}
                        className="w-full flex items-center justify-center gap-3 bg-white/10 hover:bg-white/20 text-white py-5 px-6 rounded-2xl font-black font-heading uppercase tracking-widest border border-white/10 active:scale-[0.98] transition-all group"
                    >
                        <XCircle className="w-6 h-6 group-hover:rotate-90 transition-transform" />
                        Disengage Sensor
                    </button>
                )}
            </div>

            {scanResult && (
                <div ref={resultRef} className={`mt-6 flex items-start space-x-4 p-5 rounded-2xl border animate-shake ${scanResult.type === 'success' ? 'text-green-400 bg-green-500/10 border-green-500/20'
                    : scanResult.type === 'warning' ? 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20'
                        : 'text-red-400 bg-red-500/10 border-red-500/20'
                    }`}>
                    <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <span className="text-sm font-body font-medium leading-relaxed">{scanResult.text}</span>
                </div>
            )}
        </div>
    );
};

export default QRScanner;