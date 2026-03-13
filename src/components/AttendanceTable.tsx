import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, Clock, Users, Trophy } from 'lucide-react';
import { AttendanceRecord } from '../types';

interface AttendanceTableProps {
    records: AttendanceRecord[];
}

// Strictly precision-safe ID formatter
const formatId = (id: string | number) => {
    if (!id) return '';
    const s = String(id).trim();
    // Expand scientific notation but warn if precision is clearly lost (handled in dashboard)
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

const AttendanceTable: React.FC<AttendanceTableProps> = ({ records }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [selectedParticipantId, setSelectedParticipantId] = useState<string | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // Highly strict matching logic to prevent unrelated names (like Darshan showing for Reddy)
    const calculateMatches = (term: string, allRecords: AttendanceRecord[]) => {
        const t = term.toLowerCase().trim();
        if (!t || t.length < 2) return []; // Don't show anything for very short or empty terms

        const normalizedTerm = formatId(t).toLowerCase();

        return allRecords
            .map(record => {
                const name = (record.name || '').toLowerCase();
                const reg = formatId(record.regNo || '').toLowerCase();
                const rawReg = String(record.regNo || '').toLowerCase();
                const team = (record.team || '').toLowerCase();
                
                let score = 0;
                
                // 1. Absolute Perfect Matches (Hyper Priority)
                if (reg === normalizedTerm || rawReg === normalizedTerm || reg === t) score += 10000000;
                else if (name === t) score += 5000000;
                
                // 2. Starts With Matches (High Priority)
                else if (reg.startsWith(normalizedTerm) || reg.startsWith(t)) score += 2000000;
                else if (name.startsWith(t)) score += 1000000;
                
                // 3. Simple Inclusion (Strict: must match the full term provided)
                else if (name.includes(t) || reg.includes(t) || team.includes(t)) score += 500000;
                
                return { ...record, score };
            })
            .filter(r => r.score > 0)
            .sort((a, b) => b.score - a.score); // Highest relevance first
    };

    const filteredSuggestions = useMemo(() => {
        if (!showSuggestions) return [];
        return calculateMatches(searchTerm, records).slice(0, 5);
    }, [records, searchTerm, showSuggestions]);

    const tableRecords = useMemo(() => {
        if (selectedParticipantId) {
            // Isolation mode: only show the person actually clicked
            const found = records.find(r => r.userId === selectedParticipantId);
            return found ? [found] : [];
        }
        
        // Return results found by the strict matching logic
        return calculateMatches(searchTerm, records);
    }, [records, searchTerm, selectedParticipantId]);

    // Handle clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const getSessionStatus = (record: AttendanceRecord, sessionId: number): boolean => {
        switch (sessionId) {
            case 1: return record.session1;
            case 2: return record.session2;
            case 3: return record.session3;
            case 4: return record.session4;
            default: return false;
        }
    };

    return (
        <div className="bg-white/5 backdrop-blur-2xl rounded-3xl border border-white/10 overflow-hidden shadow-2xl relative group transition-all duration-500 hover:shadow-white/5" ref={containerRef}>
            <div className="p-6 border-b border-white/5 bg-black/20">
                <div className="relative group/search max-w-2xl mx-auto">
                    <Search className="w-5 h-5 absolute left-4 top-1/2 transform -translate-y-1/2 text-white/30 group-focus-within/search:text-gfg-gold transition-colors" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setShowSuggestions(true);
                            setSelectedParticipantId(null);
                        }}
                        onFocus={() => setShowSuggestions(true)}
                        placeholder="Search Name or Registration Number..."
                        className="w-full pl-12 pr-6 py-4 bg-black/40 border border-white/10 rounded-2xl text-white placeholder-white/20 focus:border-gfg-gold/50 focus:ring-1 focus:ring-gfg-gold/30 outline-none transition-all duration-300 font-body text-lg shadow-inner"
                        autoComplete="off"
                    />

                    {/* SUGGESTION DROPDOWN */}
                    {showSuggestions && filteredSuggestions.length > 0 && (
                        <div className="absolute z-[100] w-full mt-2 bg-black/95 border border-white/10 rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden backdrop-blur-3xl ring-1 ring-white/10">
                            {filteredSuggestions.map((suggestion) => (
                                <button
                                    key={suggestion.userId}
                                    onClick={() => {
                                        setSearchTerm(suggestion.name);
                                        setSelectedParticipantId(suggestion.userId);
                                        setShowSuggestions(false);
                                    }}
                                    className="w-full px-4 py-4 text-left hover:bg-gfg-gold/10 flex items-center justify-between border-b border-white/5 last:border-0 transition-all group/suggestion"
                                >
                                    <div className="flex flex-col">
                                        <span className="text-white font-black text-sm tracking-tight group-hover/suggestion:text-gfg-gold transition-colors">{suggestion.name}</span>
                                        <span className="text-white/40 text-[10px] font-heading font-black tracking-widest uppercase">{formatId(suggestion.regNo)}</span>
                                    </div>
                                    <div className="flex items-center gap-1 opacity-0 group-hover/suggestion:opacity-100 transition-opacity">
                                        <span className="text-[8px] font-black text-gfg-gold uppercase tracking-tighter">View Record</span>
                                        <Trophy className="w-3 h-3 text-gfg-gold" />
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            
            <div className="overflow-x-auto custom-scrollbar min-h-[400px]">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="bg-black/40 border-b border-white/5">
                            <th className="text-left py-5 px-6 text-white/40 font-heading text-[10px] font-black uppercase tracking-[0.2em]">Participant Info</th>
                            {['S1', 'S2', 'S3', 'S4'].map((s) => (
                                <th key={s} className="text-center py-5 px-4 text-white/40 font-heading text-[10px] font-black uppercase tracking-[0.2em]">{s} Status</th>
                            ))}
                            <th className="hidden lg:table-cell text-right py-5 px-6 text-white/40 font-heading text-[10px] font-black uppercase tracking-[0.2em]">Last Updated</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 bg-transparent">
                        {tableRecords.map((record) => (
                            <tr key={record.userId} className="group/row hover:bg-white/[0.02] transition-colors duration-200">
                                <td className="py-5 px-6 whitespace-nowrap">
                                    <div className="flex flex-col gap-1">
                                        <div className="text-white font-black font-heading text-sm tracking-tight group-hover/row:text-gfg-gold transition-colors">{record.name}</div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-white/40 text-[10px] font-heading font-bold uppercase tracking-widest leading-none tracking-tighter">{formatId(record.regNo)}</span>
                                            <span className="w-1 h-1 bg-white/20 rounded-full"></span>
                                            <span className="text-gfg-gold/60 text-[10px] font-heading font-bold uppercase tracking-widest leading-none">{record.team}</span>
                                        </div>
                                    </div>
                                </td>
                                {[1, 2, 3, 4].map((sessionId) => {
                                    const isPresent = getSessionStatus(record, sessionId);
                                    return (
                                        <td key={sessionId} className="py-5 px-4 text-center">
                                            <div className="flex justify-center text-center">
                                                <span
                                                    className={`px-3 py-1 rounded-lg text-[9px] font-black font-heading tracking-widest transition-all duration-300 shadow-lg uppercase ${isPresent
                                                        ? 'bg-green-500/10 text-green-400 border border-green-500/20 shadow-green-500/5'
                                                        : 'bg-red-500/10 text-red-500/70 border border-red-500/10'
                                                        }`}
                                                >
                                                    {isPresent ? 'Present' : 'Absent'}
                                                </span>
                                            </div>
                                        </td>
                                    );
                                })}
                                <td className="hidden lg:table-cell py-5 px-6 text-right">
                                    <div className="flex items-center justify-end text-white/20 text-[10px] font-heading font-bold group-hover/row:text-white/40 transition-colors">
                                        <Clock className="w-3.5 h-3.5 mr-2 opacity-50" />
                                        {record.lastUpdated && record.lastUpdated !== 'N/A' ? new Date(record.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A'}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {/* Initial/Empty State */}
                {tableRecords.length === 0 && (
                    <div className="py-32 text-center bg-black/10">
                        <Users className="w-12 h-12 mx-auto text-white/5 mb-4" />
                        <div className="text-gfg-gold font-black font-heading text-xl uppercase tracking-[0.3em] mb-2">
                            {searchTerm ? 'No Records Found' : 'Search Participant'}
                        </div>
                        <div className="text-white/20 font-body text-sm max-w-sm mx-auto">
                            {searchTerm 
                                ? "No exact matches found. Please check the name or registration number."
                                : "Type a name or registration number to view the specific attendance record."}
                        </div>
                    </div>
                )}
            </div>

            <style>{`
                .custom-scrollbar::-webkit-scrollbar { height: 8px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.05); border-radius: 4px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(240, 178, 10, 0.2); }
            `}</style>
        </div>
    );
};

export default AttendanceTable;