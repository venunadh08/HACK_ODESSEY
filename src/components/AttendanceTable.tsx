import React, { useState } from 'react';
import { Search, Clock, Users } from 'lucide-react';
import { AttendanceRecord } from '../types';

interface AttendanceTableProps {
    records: AttendanceRecord[];
}

const AttendanceTable: React.FC<AttendanceTableProps> = React.memo(({ records }) => {
    const [searchTerm, setSearchTerm] = useState('');

    const filteredRecords = React.useMemo(() => {
        if (!searchTerm) return [];
        const term = searchTerm.toLowerCase();
        return records.filter(record =>
            record.name.toLowerCase().includes(term) ||
            record.regNo.toLowerCase().includes(term) ||
            record.team.toLowerCase().includes(term)
        );
    }, [searchTerm, records]);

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
        <div className="bg-white/5 backdrop-blur-2xl rounded-3xl border border-white/10 overflow-hidden shadow-2xl relative group transition-all duration-500 hover:shadow-white/5">
            <div className="p-6 border-b border-white/5 bg-black/20">
                <div className="relative group/search">
                    <Search className="w-5 h-5 absolute left-4 top-1/2 transform -translate-y-1/2 text-white/30 group-focus-within/search:text-gfg-gold transition-colors" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search by Name, Reg No, or Team..."
                        className="w-full pl-12 pr-6 py-4 bg-black/40 border border-white/10 rounded-2xl text-white placeholder-white/20 focus:border-gfg-gold/50 focus:ring-1 focus:ring-gfg-gold/30 outline-none transition-all duration-300 font-body text-lg shadow-inner"
                    />
                </div>
            </div>
            <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="bg-black/40 border-b border-white/5">
                            <th className="text-left py-5 px-6 text-white/40 font-heading text-[10px] font-black uppercase tracking-[0.2em]">Participant Info</th>
                            {['S1', 'S2', 'S3', 'S4'].map((s) => (
                                <th key={s} className="text-center py-5 px-4 text-white/40 font-heading text-[10px] font-black uppercase tracking-[0.2em]">{s} Status</th>
                            ))}
                            <th className="hidden lg:table-cell text-right py-5 px-6 text-white/40 font-heading text-[10px] font-black uppercase tracking-[0.2em]">Synchronization</th>
                        </tr>
                    </thead>
                    {searchTerm && (
                        <tbody className="divide-y divide-white/5 bg-transparent">
                            {filteredRecords.map((record) => (
                                <tr key={record.userId} className="group/row hover:bg-white/[0.02] transition-colors duration-200">
                                    <td className="py-5 px-6 whitespace-nowrap">
                                        <div className="flex flex-col gap-1">
                                            <div className="text-white font-black font-heading text-sm tracking-tight group-hover/row:text-gfg-gold transition-colors">{record.name}</div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-white/40 text-[10px] font-heading font-bold uppercase tracking-widest">{record.regNo}</span>
                                                <span className="w-1 h-1 bg-white/20 rounded-full"></span>
                                                <span className="text-gfg-gold/60 text-[10px] font-heading font-bold uppercase tracking-widest">{record.team}</span>
                                            </div>
                                        </div>
                                    </td>
                                    {[1, 2, 3, 4].map((sessionId) => {
                                        const isPresent = getSessionStatus(record, sessionId);
                                        return (
                                            <td key={sessionId} className="py-5 px-4 text-center">
                                                <div className="flex justify-center">
                                                    <span
                                                        className={`px-3 py-1 rounded-lg text-[9px] font-black font-heading tracking-widest transition-all duration-500 shadow-lg uppercase ${isPresent
                                                            ? 'bg-green-500/10 text-green-400 border border-green-500/20 shadow-green-500/5 ring-4 ring-green-500/0'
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
                                            {new Date(record.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    )}
                </table>
                {!searchTerm && (
                    <div className="py-16 text-center bg-black/10 relative overflow-hidden group/empty">
                        <div className="absolute inset-0 bg-gfg-gold/5 blur-3xl opacity-0 group-hover/empty:opacity-100 transition-opacity pointer-events-none scale-75"></div>
                        <div className="relative z-10 px-4">
                            <Users className="w-10 h-10 mx-auto text-white/5 mb-4 group-hover/empty:text-gfg-gold/20 transition-colors duration-500" />
                            <div className="text-white font-black font-heading text-base uppercase tracking-[0.2em] mb-1">Initialize Search</div>
                            <div className="text-white/30 font-body text-xs max-w-xs mx-auto leading-relaxed">Enter participant credentials above to visualize detailed attendance metrics.</div>
                        </div>
                    </div>
                )}
                {searchTerm && filteredRecords.length === 0 && (
                    <div className="py-24 text-center bg-black/10">
                        <div className="text-gfg-gold font-black font-heading text-lg uppercase tracking-[0.2em] mb-2">No Matches Targeted</div>
                        <div className="text-white/20 font-body text-sm">Target criteria "{searchTerm}" yielded zero database matches.</div>
                    </div>
                )}
            </div>

            <style>{`
                .custom-scrollbar::-webkit-scrollbar {
                    height: 8px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: rgba(255, 255, 255, 0.05);
                    border-radius: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: rgba(240, 178, 10, 0.2);
                }
            `}</style>
        </div>
    );
});

export default AttendanceTable;