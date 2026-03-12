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

    const getCameras = () => {
        Html5Qrcode.getCameras().then(devices => {
            if (devices && devices.length) {
                setCameras(devices);
                const backCamera = devices.find(device => device.label.toLowerCase().includes('back'));
                setSelectedCameraId(backCamera ? backCamera.id : devices[0].id);
            }
        }).catch((err: any) => {
            console.error("Error getting cameras:", err);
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
        if (!selectedCameraId) {
            alert("No camera selected.");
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

            {!isScanning && cameras.length > 0 && (
                <div className="mb-4">
                    <label htmlFor="camera-select" className="block text-sm font-body font-medium text-gfg-blue mb-2">Select Camera</label>
                    <div className="flex gap-2">
                        <select
                            id="camera-select"
                            value={selectedCameraId}
                            onChange={(e) => setSelectedCameraId(e.target.value)}
                            className="w-full px-3 py-2 bg-gfg-dark-bg border border-gfg-border rounded-lg text-gfg-text-light focus:border-gfg-gold focus:ring-1 focus:ring-gfg-gold outline-none"
                        >
                            {cameras.map((camera: CameraDevice) => (
                                <option key={camera.id} value={camera.id}>
                                    {camera.label}
                                </option>
                            ))}
                        </select>
                        <button onClick={getCameras} title="Refresh Camera List" className="p-2 bg-gfg-dark-bg border border-gfg-border rounded-lg text-gfg-gold hover:bg-gfg-border">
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