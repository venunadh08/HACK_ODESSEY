import React, { useState, useEffect, useRef } from 'react';
import { Users, Download, LogOut, UserCheck, Hash, AlertCircle, ScanLine, Clock } from 'lucide-react';
import { User as UserType, AttendanceRecord, Session } from '../types';
import AttendanceTable from './AttendanceTable';
import QRScanner from './QRScanner';
import { db } from '../firebase';
import { ref, onValue, set, update, Unsubscribe } from 'firebase/database';

const getAssetPath = (path: string) => {
    let baseUrl = '/';
    try {
        // @ts-ignore
        baseUrl = import.meta.env.BASE_URL || '/';
    } catch (e) {
        // Fallback for non-Vite environments or TS issues
    }
    return `${baseUrl}${path}`.replace(/\/+/, '/');
};

const formatId = (id: string | number) => {
    if (!id) return '';
    const s = String(id).trim();
    // ONLY expand if it looks like actual scientific notation (e.g., 9.9E+10)
    // NEVER convert a regular digit string to a Number, as it causes precision loss
    if (/^-?\d+\.?\d*[eE][-+]?\d+$/.test(s)) {
        try {
            const num = Number(s);
            if (!isNaN(num)) {
                return num.toLocaleString('fullwide', { useGrouping: false });
            }
        } catch (e) {
            return s;
        }
    }
    return s;
};

const parseCSV = (csvText: string): Omit<AttendanceRecord, 'session1' | 'session2' | 'session3' | 'session4' | 'session1_markedBy' | 'session2_markedBy' | 'session3_markedBy' | 'session4_markedBy' | 'lastUpdated' | 'userId'>[] => {
    const cleanText = csvText.replace(/^\uFEFF/, '').trim();
    const lines = cleanText.split('\n');
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    // Common variations for Registration Number
    const regNoVariations = ['regno', 'reg no', 'registration no', 'registration number', 'reg.no', 'roll no', 'id'];
    const regNoIndex = headers.findIndex(h => regNoVariations.includes(h));
    
    const nameIndex = headers.indexOf('name');
    const emailIndex = headers.indexOf('email');
    const teamIndex = headers.indexOf('team');
    
    if (regNoIndex === -1) {
        console.error("CSV Parse Error: Registration Number header not found. Headers:", headers);
        return [];
    }
    return lines.slice(1).map(line => {
        // Use a more robust split to handle potential commas in quoted fields
        const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        return {
            regNo: String(values[regNoIndex] || ''), // Force string
            name: values[nameIndex] || '',
            email: values[emailIndex] || '',
            team: values[teamIndex] || '',
        };
    }).filter(p => p.regNo);
};

interface OrganizerDashboardProps {
    user: UserType;
    onLogout: () => void;
}

const OrganizerDashboard: React.FC<OrganizerDashboardProps> = ({ user, onLogout }) => {
    const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
    const [manualRegNo, setManualRegNo] = useState('');
    const [selectedSession, setSelectedSession] = useState(1);
    const [manualEntryMessage, setManualEntryMessage] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);
    const [scanResult, setScanResult] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);
    const [isProcessingScan, setIsProcessingScan] = useState(false);
    const [exportSession, setExportSession] = useState(1);
    const [activeTab, setActiveTab] = useState<'scan' | 'manual' | 'table'>('scan');
    const [showSuggestions, setShowSuggestions] = useState(false);

    const manualResultRef = useRef<HTMLDivElement>(null);
    const scannerStartRef = useRef<() => void>(() => { });
    const scannerStopRef = useRef<() => void>(() => { });

    useEffect(() => {
        const attendanceRef = ref(db, 'attendance');
        const unsubscribe: Unsubscribe = onValue(attendanceRef, (snapshot) => {
            const dbData = snapshot.val();
            if (dbData) {
                const records = Object.values(dbData) as AttendanceRecord[];
                if (records.length > 0) {
                    console.log(`Synchronization complete: ${records.length} records loaded.`);
                    setAttendanceRecords(records);
                } else {
                    console.warn("Database node exists but is empty. Seeding...");
                    loadFromCSVAndSeedDatabase();
                }
            } else {
                console.log("Database node missing. Seeding from CSV...");
                loadFromCSVAndSeedDatabase();
            }
        });

        const loadFromCSVAndSeedDatabase = async () => {
            console.log("Database empty. Attempting to seed from CSV...");
            try {
                let baseUrl = '/';
                try {
                    // @ts-ignore
                    baseUrl = import.meta.env.BASE_URL || '/';
                } catch (e) {
                    console.warn("Could not access import.meta.env.BASE_URL", e);
                }

                const paths = [
                    `${baseUrl}Participants (2).csv`.replace(/\/+/, '/'),
                    `${baseUrl}Participants.csv`.replace(/\/+/, '/'),
                    '/Participants (2).csv',
                    '/Participants.csv',
                    './Participants (2).csv',
                    './Participants.csv',
                    'Participants (2).csv',
                    'Participants.csv'
                ];

                let response;
                let success = false;

                for (const path of paths) {
                    try {
                        console.log(`Trying to fetch from: ${path}`);
                        response = await fetch(path);
                        if (response.ok) {
                            success = true;
                            console.log(`Successfully fetched from ${path}`);
                            break;
                        }
                    } catch (e) {
                        console.warn(`Failed fetch from ${path}`);
                    }
                }

                if (!success || !response) {
                    console.error('Could not load Participants.csv from any known path.');
                    return;
                }

                const csvText = await response.text();
                const parsedData = parseCSV(csvText);
                if (parsedData.length > 0) {
                    console.log(`Parsing complete. Seeding ${parsedData.length} participants...`);
                    const participants = parsedData.map((p, index) => {
                        const rawId = String(p.regNo).trim();
                        if (rawId.toLowerCase().includes('e+')) {
                            console.warn(`WARNING: Potential scientific notation found for ${p.name}: ${rawId}. Precision may be lost.`);
                        }
                        const formattedId = formatId(rawId);
                        const userId = `${formattedId}-${index}`; 
                        return {
                            ...p, 
                            regNo: formattedId,
                            userId: userId, 
                            session1: false, session2: false, session3: false, session4: false,
                            lastUpdated: new Date().toISOString()
                        };
                    });
                    
                    // Convert to map for high-performance atomic updates
                    const participantMap = participants.reduce((acc, p) => {
                        acc[p.userId] = p;
                        return acc;
                    }, {} as Record<string, AttendanceRecord>);

                    await set(attendanceRef, participantMap);
                    console.log("Database seeded successfully as a Map.");
                } else {
                    console.warn("CSV parsed but no data found.");
                }
            } catch (error) {
                console.error('Error loading from CSV:', error);
            }
        };
        return () => unsubscribe();
    }, []);

    useEffect(() => {
        if (manualEntryMessage) {
            setTimeout(() => {
                manualResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 100);
        }
    }, [manualEntryMessage]);

    const handleAttendanceUpdate = async (userId: string, session: number, present: boolean) => {
        try {
            const sessionKey = `session${session}`;
            const markedByKey = `session${session}_markedBy`;

            // ATOMIC UPDATE: Only touch the specific fields for this session
            // This prevents organizers from overwriting each other's data for different sessions
            const updates: any = {
                [`${userId}/${sessionKey}`]: present,
                [`${userId}/lastUpdated`]: new Date().toISOString()
            };

            if (present) {
                updates[`${userId}/${markedByKey}`] = user.email;
            } else {
                updates[`${userId}/${markedByKey}`] = null; // null deletes the key in Firebase update()
            }

            const attendanceRef = ref(db, 'attendance');
            await update(attendanceRef, updates);
            
            console.log(`Atomic update successful for User ${userId}, Session ${session}`);
        } catch (error) {
            console.error('Error in atomic attendance update:', error);
        }
    };

    const handleScan = (scannedText: string) => {
        if (isProcessingScan) return;

        const cleanScannedText = scannedText.trim().toLowerCase();
        const participant = attendanceRecords.find(p => p.regNo.trim().toLowerCase() === cleanScannedText);

        if (participant) {
            setIsProcessingScan(true);
            scannerStopRef.current?.();

            const sessionKey = `session${selectedSession}` as keyof AttendanceRecord;
            if (participant[sessionKey] === true) {
                setScanResult({ type: 'warning', text: `${participant.name} is already marked as PRESENT for Session ${selectedSession}.` });
            } else {
                handleAttendanceUpdate(participant.userId, selectedSession, true);
                setScanResult({ type: 'success', text: `Success! ${participant.name} marked PRESENT.` });
            }

            setTimeout(() => {
                setScanResult(null);
                setIsProcessingScan(false);
                if (activeTab === 'scan') {
                    scannerStartRef.current?.();
                }
            }, 1500);
        } else {
            setIsProcessingScan(true);
            setScanResult({ type: 'error', text: `Participant with ID "${scannedText}" not found.` });
            setTimeout(() => {
                setScanResult(null);
                setIsProcessingScan(false);
            }, 2000);
        }
    };

    const handleManualEntry = () => {
        setManualEntryMessage(null);
        if (!manualRegNo.trim()) {
            setManualEntryMessage({ type: 'error', text: 'Registration No. or Name cannot be empty.' });
            return;
        }
        const cleanManualRegNo = manualRegNo.trim().toLowerCase();
        const normalizedTerm = formatId(cleanManualRegNo).toLowerCase();
        // Robust matching for manual entry
        const participant = attendanceRecords.find(record => {
            const rName = (record.name || '').toLowerCase();
            const rReg = formatId(record.regNo || '').toLowerCase();
            const rRawReg = String(record.regNo || '').toLowerCase();
            return rReg === normalizedTerm || rRawReg === normalizedTerm || rReg === cleanManualRegNo || rName === cleanManualRegNo;
        });
        if (participant) {
            const sessionKey = `session${selectedSession}` as keyof AttendanceRecord;
            if (participant[sessionKey] === true) {
                setManualEntryMessage({ type: 'warning', text: `${participant.name} is already marked as PRESENT for Session ${selectedSession}.` });
                return;
            }
            handleAttendanceUpdate(participant.userId, selectedSession, true);
            setManualEntryMessage({ type: 'success', text: `Success! ${participant.name} marked PRESENT.` });
            setManualRegNo('');
            setShowSuggestions(false);
        } else {
            setManualEntryMessage({ type: 'error', text: `Participant with ID or Name "${manualRegNo}" not found.` });
        }
    };

    const filteredSuggestions = manualRegNo.trim() 
        ? attendanceRecords
            .filter(record => {
                const term = manualRegNo.toLowerCase().trim();
                const name = (record.name || '').toLowerCase();
                const reg = formatId(record.regNo || '').toLowerCase();
                const rawReg = String(record.regNo || '').toLowerCase();
                
                return name.includes(term) || reg.includes(term) || rawReg.includes(term);
            })
            .sort((a, b) => {
                const term = manualRegNo.toLowerCase().trim();
                const normalizedTerm = formatId(term).toLowerCase();
                
                const aName = (a.name || '').toLowerCase();
                const bName = (b.name || '').toLowerCase();
                const aReg = formatId(a.regNo || '').toLowerCase();
                const bReg = formatId(b.regNo || '').toLowerCase();
                const aRawReg = String(a.regNo || '').toLowerCase();
                const bRawReg = String(b.regNo || '').toLowerCase();

                const calculateScore = (name: string, reg: string, rawReg: string) => {
                    let score = 0;
                    if (reg === normalizedTerm || rawReg === normalizedTerm || reg === term) score += 5000000;
                    else if (name === term) score += 4000000;
                    else if (reg.startsWith(normalizedTerm) || reg.startsWith(term)) score += 2000000;
                    else if (name.startsWith(term)) score += 1000000;
                    return score;
                };

                const scoreA = calculateScore(aName, aReg, aRawReg);
                const scoreB = calculateScore(bName, bReg, bRawReg);

                // STRICTLY score-based, no alphabetical fallback
                return scoreB - scoreA;
            })
            .slice(0, 5) 
        : [];

    const exportToCSV = () => {
        if (exportSession === 0) {
            const headers = ['Registration_No', 'Name', 'Email', 'Team', 'Session_1', 'Session_2', 'Session_3', 'Session_4', 'Last_Updated'];
            const csvContent = [
                headers.join(','),
                ...attendanceRecords.map(record => [
                    record.regNo, `"${record.name}"`, record.email, `"${record.team}"`,
                    record.session1 ? 'Present' : 'Absent',
                    record.session2 ? 'Present' : 'Absent',
                    record.session3 ? 'Present' : 'Absent',
                    record.session4 ? 'Present' : 'Absent',
                    new Date(record.lastUpdated).toLocaleString()
                ].join(','))
            ].join('\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = `Hack-Odessey-3.0-all-sessions-${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(a); a.click();
            window.URL.revokeObjectURL(url); document.body.removeChild(a);
            return;
        }

        const sessionStatusKey = `session${exportSession}` as keyof AttendanceRecord;
        const markedByKey = `session${exportSession}_markedBy` as keyof AttendanceRecord;
        const headers = ['Registration_No', 'Name', 'Email', 'Team', `session${exportSession}_Status`, 'Marked_By', 'Last_Updated'];
        const sessionAttendees = attendanceRecords.filter(record => record[sessionStatusKey] === true);
        if (sessionAttendees.length === 0) {
            alert(`No participants have been marked PRESENT for Session ${exportSession} yet.`);
            return;
        }
        const csvContent = [
            headers.join(','),
            ...sessionAttendees.map(record => [
                record.regNo, `"${record.name}"`, record.email, `"${record.team}"`, 'Present',
                (record[markedByKey] as string | undefined) || 'N/A',
                new Date(record.lastUpdated).toLocaleString()
            ].join(','))
        ].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `Hack-Odessey-3.0-session${exportSession}-attendance-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a); a.click();
        window.URL.revokeObjectURL(url); document.body.removeChild(a);
    };

    return (
        <div className="relative z-10 w-full">

            <div className="backdrop-blur-md bg-white/5 border-b border-white/10 sticky top-0 z-30">
                <div className="max-w-6xl mx-auto px-4 py-4">
                    <div className="flex justify-between items-center">
                        <div className="flex items-center space-x-4">
                            <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10 shadow-inner group overflow-hidden">
                                <img
                                    src={getAssetPath('ACM_LOGO.png')}
                                    alt="Organizer Logo"
                                    className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                                />
                            </div>
                            <div>
                                <h1 className="text-xl sm:text-2xl font-black text-gfg-text-light font-heading tracking-tighter flex items-center gap-2">
                                    HACK <span className="text-gfg-gold drop-shadow-[0_0_8px_rgba(240,178,10,0.5)]">ODESSEY</span> 3.0
                                </h1>
                                <p className="text-gfg-text-light/40 text-[10px] uppercase tracking-[0.3em] font-heading font-bold">ORGANIZER CONTROL</p>
                            </div>
                        </div>
                        <div className="flex items-center space-x-6">
                            <div className="hidden sm:block text-right">
                                <p className="text-[10px] text-white/30 uppercase tracking-widest font-heading mb-0.5">Logged in as</p>
                                <p className="text-sm font-bold text-gfg-gold font-body">{user.name || user.email.split('@')[0]}</p>
                            </div>
                            <button onClick={onLogout} className="flex items-center space-x-2 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white px-4 py-2 rounded-xl border border-white/10 transition-all uppercase text-xs font-heading font-black tracking-widest group">
                                <LogOut className="w-4 h-4 group-hover:rotate-12 transition-transform" /> <span>Logout</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-4 py-8 relative z-10">
                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl mb-8 overflow-hidden shadow-2xl">
                    <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-white/10">
                        <div className="flex-grow overflow-x-auto custom-scrollbar">
                            <nav className="flex space-x-2 p-3 font-heading min-w-max sm:min-w-0" aria-label="Tabs">
                                {[
                                    { id: 'scan', label: 'Identity Scan', icon: ScanLine },
                                    { id: 'manual', label: 'Manual Entry', icon: Hash },
                                    { id: 'table', label: 'Attendance Table', icon: Users }
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id as any)}
                                        className={`flex-grow sm:flex-initial flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-300 ${activeTab === tab.id
                                            ? 'bg-gfg-gold text-black shadow-[0_0_20px_rgba(240,178,10,0.3)] scale-[1.02]'
                                            : 'text-white/40 hover:text-white/70 hover:bg-white/5'
                                            }`}
                                    >
                                        <tab.icon className="w-4 h-4" />
                                        <span className="hidden sm:inline">{tab.label}</span>
                                    </button>
                                ))}
                            </nav>
                        </div>

                        <div className="px-6 py-4 lg:py-0 flex items-center justify-between lg:justify-start gap-4 bg-black/20">
                            <div className="flex items-center gap-3">
                                <Clock className="w-5 h-5 text-gfg-gold animate-pulse" />
                                <span className="text-white/40 font-heading text-[10px] font-bold uppercase tracking-[0.2em] whitespace-nowrap">Session</span>
                            </div>
                            <select
                                id="session" value={selectedSession}
                                onChange={(e) => setSelectedSession(Number(e.target.value))}
                                className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-gfg-gold outline-none focus:ring-2 focus:ring-gfg-gold/30 transition-all cursor-pointer hover:bg-white/10 min-w-[120px]"
                            >
                                <option value={1} className="bg-[#050505]">Session 1</option>
                                <option value={2} className="bg-[#050505]">Session 2</option>
                                <option value={3} className="bg-[#050505]">Session 3</option>
                                <option value={4} className="bg-[#050505]">Session 4</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="transition-all duration-500 transform animate-in fade-in slide-in-from-bottom-4">
                    {activeTab === 'scan' && (
                        <div className="relative">
                            <div className="absolute inset-0 bg-gfg-gold/5 blur-3xl rounded-full scale-75 opacity-20 animate-pulse pointer-events-none"></div>
                            <QRScanner
                                key={selectedSession}
                                onScan={handleScan}
                                scanResult={scanResult}
                                onRegisterStart={(fn) => scannerStartRef.current = fn}
                                onRegisterStop={(fn) => scannerStopRef.current = fn}
                            />
                        </div>
                    )}

                    {activeTab === 'manual' && (
                        <div className="max-w-xl mx-auto">
                            <div className="bg-white/5 backdrop-blur-2xl rounded-3xl border border-white/10 p-8 shadow-2xl relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-8 opacity-[0.03] pointer-events-none">
                                    <Hash className="w-32 h-32 text-white" />
                                </div>
                                <h3 className="text-white font-black text-xl mb-8 flex items-center font-heading uppercase tracking-[0.2em]">
                                    <Hash className="w-6 h-6 mr-3 text-gfg-gold" />
                                    Manual Record
                                </h3>
                                <div className="space-y-6">
                                    <div className="space-y-2 relative">
                                        <label htmlFor="regNo" className="block text-xs font-heading font-black text-white/40 uppercase tracking-widest pl-1">Student Register Number or Name</label>
                                        <input
                                            type="text" id="regNo" value={manualRegNo}
                                            onChange={(e) => {
                                                setManualRegNo(e.target.value);
                                                setShowSuggestions(true);
                                            }}
                                            onFocus={() => setShowSuggestions(true)}
                                            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                                            onKeyPress={(e) => e.key === 'Enter' && handleManualEntry()}
                                            className="w-full px-5 py-4 bg-black/40 border border-white/10 rounded-2xl text-white placeholder-white/10 focus:border-gfg-gold/50 focus:ring-1 focus:ring-gfg-gold/30 outline-none transition-all text-lg font-bold"
                                            placeholder="Enter Registration Number or Name"
                                            autoComplete="off"
                                        />
                                        {showSuggestions && filteredSuggestions.length > 0 && (
                                            <div className="absolute z-50 w-full mt-1 bg-[#1a1a1a] border border-white/10 rounded-xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
                                                {filteredSuggestions.map((suggestion) => (
                                                    <div 
                                                        key={suggestion.userId}
                                                        className="px-4 py-3 hover:bg-white/10 cursor-pointer border-b border-white/5 last:border-b-0 transition-colors"
                                                        onClick={() => {
                                                            setManualRegNo(suggestion.regNo);
                                                            setShowSuggestions(false);
                                                        }}
                                                    >
                                                        <div className="text-white font-bold">{suggestion.name}</div>
                                                        <div className="text-xs text-white/50">{suggestion.regNo} • {suggestion.team}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        onClick={handleManualEntry}
                                        className="w-full bg-gfg-gold hover:bg-[#f0b20a] text-black py-5 px-6 rounded-2xl font-black font-heading flex items-center justify-center uppercase tracking-widest shadow-lg hover:shadow-gfg-gold/20 active:scale-[0.98] transition-all group"
                                    >
                                        <UserCheck className="w-6 h-6 mr-3 group-hover:scale-110 transition-transform" />
                                        Commit Attendance
                                    </button>
                                    {manualEntryMessage && (
                                        <div ref={manualResultRef} className={`flex items-start space-x-3 p-4 rounded-2xl border animate-shake ${manualEntryMessage.type === 'success'
                                            ? 'text-green-400 bg-green-500/10 border-green-500/20'
                                            : manualEntryMessage.type === 'warning'
                                                ? 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20'
                                                : 'text-red-400 bg-red-500/10 border-red-500/20'}`}
                                        >
                                            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                                            <span className="text-sm font-body font-medium leading-relaxed">{manualEntryMessage.text}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'table' && (
                        <div className="space-y-6">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                                <div className="text-left py-2">
                                    <h2 className="text-2xl sm:text-3xl font-black text-white font-heading tracking-tighter uppercase mb-1">
                                        Records <span className="text-gfg-gold">Hub</span>
                                    </h2>
                                    <p className="text-white/40 text-[10px] font-heading font-bold uppercase tracking-[0.3em]">Live Participant Database</p>
                                </div>
                                <div className="flex items-center gap-3 w-full md:w-auto">
                                    <div className="relative flex-grow md:flex-initial">
                                        <select
                                            value={exportSession}
                                            onChange={(e) => setExportSession(Number(e.target.value))}
                                            className="w-full px-5 py-3 bg-white/5 border border-white/10 rounded-xl text-white/80 focus:border-gfg-gold/50 outline-none font-heading text-xs font-bold uppercase tracking-widest appearance-none pr-12 cursor-pointer"
                                        >
                                            <option value={0} className="bg-[#050505]">Export All Sessions</option>
                                            <option value={1} className="bg-[#050505]">Export Session 1</option>
                                            <option value={2} className="bg-[#050505]">Export Session 2</option>
                                            <option value={3} className="bg-[#050505]">Export Session 3</option>
                                            <option value={4} className="bg-[#050505]">Export Session 4</option>
                                        </select>
                                        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
                                            <Download className="w-4 h-4" />
                                        </div>
                                    </div>
                                    <button
                                        onClick={exportToCSV}
                                        className="bg-white text-black hover:bg-gfg-gold px-6 py-3 rounded-xl transition-all uppercase font-heading text-xs font-black tracking-widest flex items-center gap-2 group shadow-xl"
                                    >
                                        <Download className="w-4 h-4 group-hover:-translate-y-1 transition-transform" />
                                        <span>Export</span>
                                    </button>
                                </div>
                            </div>
                            <div className="relative group">
                                <div className="absolute inset-0 bg-white/5 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
                                {attendanceRecords.length === 0 ? (
                                    <div className="p-20 text-center bg-white/5 backdrop-blur-xl rounded-3xl border border-white/10 border-dashed">
                                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6">
                                            <div className="w-8 h-8 border-4 border-gfg-gold/20 border-t-gfg-gold rounded-full animate-spin"></div>
                                        </div>
                                        <p className="text-white/40 font-heading font-bold uppercase tracking-widest">Synchronizing Encrypted Data...</p>
                                    </div>
                                ) : (
                                    <AttendanceTable records={attendanceRecords} />
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <style>{`
                @keyframes pulse {
                    0%, 100% { opacity: 0.3; transform: scale(1); }
                    50% { opacity: 0.5; transform: scale(1.1); }
                }
                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    25% { transform: translateX(-4px); }
                    75% { transform: translateX(4px); }
                }
                .animate-shake { animation: shake 0.4s ease-in-out; }
            `}</style>
        </div>
    );
};

export default OrganizerDashboard;